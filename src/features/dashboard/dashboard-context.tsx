"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useSessionId } from "@/features/auth/hooks";
import { useRealtimeSync } from "@/features/realtime/hooks";
import type {
  EntryExitAlert,
  SiteOccupancySnapshot,
  SocketConnectionStatus,
} from "@/features/realtime/types";
import { useSites } from "@/features/sites/hooks";
import type { Site } from "@/features/sites/types";
import {
  getStartOfSiteDayUtc,
  isValidTimeZone,
  type DashboardRange,
  type DateRangePreset,
} from "./date-range";

const PREVIOUS_PERIOD_REFRESH_MS = 4 * 60_000;

interface DashboardContextValue {
  sites: Site[];
  sitesLoading: boolean;
  sitesError: boolean;
  retrySites: () => void;
  activeSite: Site | null;
  selectedSiteId: string;
  setSelectedSiteId: (siteId: string) => void;
  preset: DateRangePreset;
  setPreset: (preset: DateRangePreset) => void;
  range: DashboardRange | null;
  comparisonRange: DashboardRange | null;
  getAnchorMs: () => number;
  timeZoneValid: boolean;
  effectiveTimeZone: string;
  refreshAll: () => void;
  isRefreshing: boolean;
  connectionStatus: SocketConnectionStatus;
  liveOccupancy: SiteOccupancySnapshot | null;
  isLiveStale: boolean;
  liveAlerts: EntryExitAlert[];
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const sessionId = useSessionId();
  const pathname = usePathname();
  const sitesQuery = useSites();
  const queryClient = useQueryClient();
  const [userSiteId, setUserSiteId] = useState<string>("");
  const [preset, setPreset] = useState<DateRangePreset>("today");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const sites = useMemo(() => sitesQuery.data ?? [], [sitesQuery.data]);
  const activeSite = useMemo(() => {
    if (sites.length === 0) return null;
    return sites.find((s) => s.siteId === userSiteId) ?? sites[0];
  }, [sites, userSiteId]);

  const selectedSiteId = activeSite?.siteId ?? "";

  const timeZoneValid = !activeSite || isValidTimeZone(activeSite.timezone);
  const effectiveTimeZone =
    activeSite && timeZoneValid ? activeSite.timezone : "UTC";
  const range: DashboardRange | null = selectedSiteId
    ? {
        siteId: selectedSiteId,
        timeZone: effectiveTimeZone,
        preset,
        period: "current",
      }
    : null;

  const scopeKey = `${sessionId ?? "anon"}:${selectedSiteId}:${preset}:${effectiveTimeZone}`;
  const scopeKeyRef = useRef(scopeKey);
  const anchorMsRef = useRef(0);
  const prevSyncAnchorRef = useRef(0);

  useEffect(() => {
    const now = Date.now();
    scopeKeyRef.current = scopeKey;
    anchorMsRef.current = now;
    prevSyncAnchorRef.current = now;
  }, [scopeKey, pathname]);

  const getAnchorMs = useCallback(() => {
    if (scopeKeyRef.current !== scopeKey || anchorMsRef.current === 0) {
      const now = Date.now();
      scopeKeyRef.current = scopeKey;
      anchorMsRef.current = now;
      prevSyncAnchorRef.current = now;
    }
    return anchorMsRef.current;
  }, [scopeKey]);

  const onBeforeReconcile = useCallback(() => {
    const now = Date.now();
    const prevAnchor = prevSyncAnchorRef.current;
    const crossedDay =
      prevAnchor > 0 &&
      getStartOfSiteDayUtc(now, effectiveTimeZone) !==
        getStartOfSiteDayUtc(prevAnchor, effectiveTimeZone);
    const refreshPrevious =
      prevAnchor === 0 ||
      crossedDay ||
      now - prevAnchor >= PREVIOUS_PERIOD_REFRESH_MS;

    scopeKeyRef.current = scopeKey;
    anchorMsRef.current = now;
    if (refreshPrevious) {
      prevSyncAnchorRef.current = now;
    }
    return { refreshPrevious };
  }, [scopeKey, effectiveTimeZone]);

  const realtime = useRealtimeSync({
    sessionId,
    activeSiteId: selectedSiteId,
    onBeforeReconcile,
  });

  async function refreshAll() {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const now = Date.now();
      scopeKeyRef.current = scopeKey;
      anchorMsRef.current = now;
      prevSyncAnchorRef.current = now;
      await queryClient.invalidateQueries({
        queryKey: ["protected", sessionId],
      });
    } finally {
      setIsRefreshing(false);
    }
  }

  const value: DashboardContextValue = {
    sites,
    sitesLoading: sitesQuery.isLoading,
    sitesError: sitesQuery.isLoadingError,
    retrySites: () => {
      void sitesQuery.refetch();
    },
    activeSite,
    selectedSiteId,
    setSelectedSiteId: setUserSiteId,
    preset,
    setPreset,
    range,
    comparisonRange: range ? { ...range, period: "previous" } : null,
    getAnchorMs,
    timeZoneValid,
    effectiveTimeZone,
    refreshAll,
    isRefreshing,
    connectionStatus: realtime.connectionStatus,
    liveOccupancy: realtime.liveOccupancy,
    isLiveStale: realtime.isLiveStale,
    liveAlerts: realtime.liveAlerts,
  };

  return (
    <DashboardContext.Provider value={value}>
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error("useDashboard must be used within DashboardProvider.");
  }
  return ctx;
}
