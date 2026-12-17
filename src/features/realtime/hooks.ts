"use client";

import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  analyticsKeys,
  type AnalyticsResource,
} from "@/features/analytics/query-keys";
import { getAuthToken, getSessionId } from "@/features/auth/session";
import { crowdEntryKeys } from "@/features/crowd-entries/query-keys";
import type { DashboardRange } from "@/features/dashboard/date-range";
import { parseEntryExitAlertEvent, parseLiveOccupancyEvent } from "./schemas";
import { createRealtimeSocket } from "./socket";
import {
  applyEntryExitAlertEvent,
  applyLiveOccupancyEvent,
  createInitialRealtimeState,
  isOccupancySnapshotStale,
  isTerminalSocketAuthError,
  markOccupancyPendingSync,
  type RealtimeState,
} from "./types";

const RECONCILE_DELAY_MS = 30_000;
const STALE_CHECK_INTERVAL_MS = 5_000;

export function getAlertReconciliationResources(
  direction: string,
): AnalyticsResource[] {
  if (direction === "entry") {
    return ["footfall", "occupancy", "demographics"];
  }
  if (direction === "exit" || direction === "zone-exit") {
    return ["dwell", "occupancy", "demographics"];
  }
  // Do not assume zone-entry or unknown directions represent a venue visit.
  return ["occupancy", "demographics"];
}

function isCurrentPeriodQuery(queryKey: readonly unknown[]) {
  const keyRange = queryKey[5] as DashboardRange | null | undefined;
  return keyRange?.period !== "previous";
}

export interface ReconciliationQueueOptions {
  queryClient: QueryClient;
  sessionId: number | null;
  delayMs?: number;
  onBeforeReconcile?: () => { refreshPrevious?: boolean } | void;
}

export function createReconciliationQueue({
  queryClient,
  sessionId,
  delayMs = RECONCILE_DELAY_MS,
  onBeforeReconcile,
}: ReconciliationQueueOptions) {
  let flushTimer: ReturnType<typeof setTimeout> | undefined;
  const pendingBySite = new Map<
    string,
    { analytics: Set<AnalyticsResource>; entries: boolean }
  >();

  function invalidateSite(
    siteId: string,
    resources: Iterable<AnalyticsResource>,
    entries: boolean,
    includePrevious: boolean,
  ) {
    for (const resource of resources) {
      void queryClient.invalidateQueries({
        queryKey: analyticsKeys.resource(sessionId, resource, siteId),
        refetchType: "active",
        predicate: includePrevious
          ? undefined
          : (query) => isCurrentPeriodQuery(query.queryKey),
      });
    }
    if (entries) {
      void queryClient.invalidateQueries({
        queryKey: crowdEntryKeys.site(sessionId, siteId),
        refetchType: "active",
      });
    }
  }

  function flushAll() {
    if (flushTimer !== undefined) {
      clearTimeout(flushTimer);
      flushTimer = undefined;
    }
    if (pendingBySite.size === 0) return;

    const hookResult = onBeforeReconcile?.();
    const includePrevious = Boolean(hookResult?.refreshPrevious);

    for (const [siteId, item] of pendingBySite) {
      invalidateSite(siteId, item.analytics, item.entries, includePrevious);
    }
    pendingBySite.clear();
  }

  function schedule(siteId: string, direction: string) {
    if (!siteId) return;
    let entry = pendingBySite.get(siteId);
    if (!entry) {
      entry = { analytics: new Set<AnalyticsResource>(), entries: false };
      pendingBySite.set(siteId, entry);
    }
    for (const resource of getAlertReconciliationResources(direction)) {
      entry.analytics.add(resource);
    }
    entry.entries = true;

    // A burst shares one deadline; timers are not restarted continuously.
    flushTimer ??= setTimeout(flushAll, delayMs);
  }

  function flushSite(siteId: string) {
    if (!siteId) return;
    const item = pendingBySite.get(siteId);
    if (!item) return;

    pendingBySite.delete(siteId);
    const hookResult = onBeforeReconcile?.();
    invalidateSite(
      siteId,
      item.analytics,
      item.entries,
      Boolean(hookResult?.refreshPrevious),
    );

    if (pendingBySite.size === 0 && flushTimer !== undefined) {
      clearTimeout(flushTimer);
      flushTimer = undefined;
    }
  }

  function reconcileReconnect(activeSiteId: string) {
    if (activeSiteId) {
      let entry = pendingBySite.get(activeSiteId);
      if (!entry) {
        entry = { analytics: new Set<AnalyticsResource>(), entries: false };
        pendingBySite.set(activeSiteId, entry);
      }
      entry.analytics.add("footfall");
      entry.analytics.add("dwell");
      entry.analytics.add("occupancy");
      entry.analytics.add("demographics");
      entry.entries = true;
    }
    flushAll();
  }

  function dispose() {
    if (flushTimer !== undefined) {
      clearTimeout(flushTimer);
      flushTimer = undefined;
    }
    pendingBySite.clear();
  }

  return {
    schedule,
    flushAll,
    flushSite,
    reconcileReconnect,
    dispose,
    pendingSiteCount: () => pendingBySite.size,
  };
}

export interface UseRealtimeSyncOptions {
  sessionId: number | null;
  activeSiteId: string;
  onBeforeReconcile?: () => { refreshPrevious?: boolean } | void;
}

export function useRealtimeSync({
  sessionId,
  activeSiteId,
  onBeforeReconcile,
}: UseRealtimeSyncOptions) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<RealtimeState>(() =>
    createInitialRealtimeState(sessionId),
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeSiteRef = useRef(activeSiteId);
  const onBeforeReconcileRef = useRef(onBeforeReconcile);
  const queueRef = useRef<ReturnType<typeof createReconciliationQueue> | null>(
    null,
  );

  useEffect(() => {
    onBeforeReconcileRef.current = onBeforeReconcile;
  }, [onBeforeReconcile]);

  useEffect(() => {
    activeSiteRef.current = activeSiteId;
    if (activeSiteId) {
      queueRef.current?.flushSite(activeSiteId);
    }
  }, [activeSiteId]);

  useEffect(() => {
    if (sessionId === null) return;

    const token = getAuthToken();
    const socket = token ? createRealtimeSocket({ token }) : null;
    if (!socket) {
      queueMicrotask(() => {
        if (getSessionId() === sessionId) {
          setState((prev) =>
            markOccupancyPendingSync({
              ...(prev.sessionId === sessionId
                ? prev
                : createInitialRealtimeState(sessionId)),
              status: "unavailable",
            }),
          );
        }
      });
      return;
    }

    let disposed = false;
    let hasConnectedOnce = false;
    const queue = createReconciliationQueue({
      queryClient,
      sessionId,
      delayMs: RECONCILE_DELAY_MS,
      onBeforeReconcile: () => {
        if (disposed || getSessionId() !== sessionId) return;
        return onBeforeReconcileRef.current?.();
      },
    });
    queueRef.current = queue;

    function handleConnect() {
      if (disposed || getSessionId() !== sessionId) return;
      const isReconnect = hasConnectedOnce;
      hasConnectedOnce = true;

      setState((prev) => {
        const base =
          prev.sessionId === sessionId
            ? prev
            : createInitialRealtimeState(sessionId);
        // Never mark cached occupancy snapshots live solely because transport connected.
        const pendingBase = isReconnect ? markOccupancyPendingSync(base) : base;
        return {
          ...pendingBase,
          status: "connected",
        };
      });

      if (isReconnect) {
        queue.reconcileReconnect(activeSiteRef.current);
      }
    }

    function handleDisconnect() {
      if (disposed || getSessionId() !== sessionId) return;
      setState((prev) => {
        const base =
          prev.sessionId === sessionId
            ? prev
            : createInitialRealtimeState(sessionId);
        return {
          ...markOccupancyPendingSync(base),
          status: "disconnected",
        };
      });
    }

    function handleReconnectAttempt() {
      if (disposed || getSessionId() !== sessionId) return;
      setState((prev) => {
        const base =
          prev.sessionId === sessionId
            ? prev
            : createInitialRealtimeState(sessionId);
        return {
          ...markOccupancyPendingSync(base),
          status: "reconnecting",
        };
      });
    }

    function handleConnectError(error: Error) {
      if (disposed || getSessionId() !== sessionId) return;
      const authFailed = isTerminalSocketAuthError(error);
      if (authFailed) {
        socket?.disconnect();
      }
      setState((prev) => {
        const base =
          prev.sessionId === sessionId
            ? prev
            : createInitialRealtimeState(sessionId);
        return {
          ...markOccupancyPendingSync(base),
          status: authFailed ? "unavailable" : "reconnecting",
        };
      });
    }

    function handleLiveOccupancy(payload: unknown) {
      if (disposed || getSessionId() !== sessionId) return;
      const parsed = parseLiveOccupancyEvent(payload);
      if (!parsed.success) return;
      const receivedAt = Date.now();
      setNowMs(receivedAt);
      setState((prev) => {
        const base =
          prev.sessionId === sessionId
            ? prev
            : createInitialRealtimeState(sessionId);
        return applyLiveOccupancyEvent(base, parsed.data, receivedAt);
      });
    }

    function handleAlert(payload: unknown) {
      if (disposed || getSessionId() !== sessionId) return;
      const parsed = parseEntryExitAlertEvent(payload);
      if (!parsed.success) return;

      const event = parsed.data;
      setState((prev) => {
        const base =
          prev.sessionId === sessionId
            ? prev
            : createInitialRealtimeState(sessionId);
        return applyEntryExitAlertEvent(base, event).state;
      });

      queue.schedule(event.siteId, event.direction);
    }

    // Register all listeners before opening the socket connection.
    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.io.on("reconnect_attempt", handleReconnectAttempt);
    socket.on("live_occupancy", handleLiveOccupancy);
    socket.on("alert", handleAlert);
    socket.connect();

    const staleTimer = window.setInterval(() => {
      if (!disposed) setNowMs(Date.now());
    }, STALE_CHECK_INTERVAL_MS);

    return () => {
      disposed = true;
      window.clearInterval(staleTimer);
      queue.dispose();
      queueRef.current = null;
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.io.off("reconnect_attempt", handleReconnectAttempt);
      socket.off("live_occupancy", handleLiveOccupancy);
      socket.off("alert", handleAlert);
      socket.disconnect();
    };
  }, [sessionId, queryClient]);

  const effectiveState =
    state.sessionId === sessionId
      ? state
      : createInitialRealtimeState(sessionId);

  const activeOccupancy = activeSiteId
    ? (effectiveState.occupancyBySite[activeSiteId] ?? null)
    : null;
  const activeAlerts = activeSiteId
    ? (effectiveState.alertsBySite[activeSiteId] ?? [])
    : [];

  const isStale = isOccupancySnapshotStale(
    activeOccupancy,
    effectiveState.status,
    nowMs,
  );

  return {
    connectionStatus: effectiveState.status,
    hasReceivedData: activeOccupancy !== null && !isStale,
    liveOccupancy: activeOccupancy,
    isLiveStale: isStale,
    liveAlerts: activeAlerts,
  };
}
