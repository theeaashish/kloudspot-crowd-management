import type { EntryExitAlertPayload, LiveOccupancyPayload } from "./schemas";

export type SocketConnectionStatus =
  "connecting" | "connected" | "reconnecting" | "disconnected" | "unavailable";

export interface ZoneOccupancySnapshot {
  occupancy: number;
  ts: number;
}

export interface SiteOccupancySnapshot {
  siteId: string;
  siteOccupancy: number;
  ts: number;
  receivedAt: number;
  isSynced: boolean;
  zones: Record<string, ZoneOccupancySnapshot>;
  genderCount?: {
    male: number;
    female: number;
  };
}

export type EntryExitAlert = EntryExitAlertPayload;

export interface RealtimeState {
  sessionId: number | null;
  status: SocketConnectionStatus;
  hasReceivedData: boolean;
  occupancyBySite: Record<string, SiteOccupancySnapshot>;
  alertsBySite: Record<string, EntryExitAlert[]>;
}

export const MAX_ALERTS_PER_SITE = 50;
export const LIVE_STALE_AFTER_MS = 30_000;

export function createInitialRealtimeState(
  sessionId: number | null = null,
  status: SocketConnectionStatus = sessionId === null
    ? "disconnected"
    : "connecting",
): RealtimeState {
  return {
    sessionId,
    status,
    hasReceivedData: false,
    occupancyBySite: {},
    alertsBySite: {},
  };
}

export function markOccupancyPendingSync(state: RealtimeState): RealtimeState {
  const entries = Object.entries(state.occupancyBySite);
  if (entries.length === 0 && !state.hasReceivedData) {
    return state;
  }

  const nextOccupancy: Record<string, SiteOccupancySnapshot> = {};
  for (const [siteId, snapshot] of entries) {
    nextOccupancy[siteId] = snapshot.isSynced
      ? { ...snapshot, isSynced: false }
      : snapshot;
  }

  return {
    ...state,
    hasReceivedData: false,
    occupancyBySite: nextOccupancy,
  };
}

export function isOccupancySnapshotStale(
  snapshot: SiteOccupancySnapshot | null,
  status: SocketConnectionStatus,
  nowMs: number,
): boolean {
  if (snapshot === null) return false;
  if (status !== "connected") return true;
  if (!snapshot.isSynced) return true;
  return nowMs - snapshot.receivedAt > LIVE_STALE_AFTER_MS;
}

export function isTerminalSocketAuthError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as {
    message?: unknown;
    data?: { status?: unknown; code?: unknown; message?: unknown };
  };
  const status = record.data?.status ?? record.data?.code;
  if (
    status === 401 ||
    status === 403 ||
    status === "UNAUTHORIZED" ||
    status === "FORBIDDEN"
  ) {
    return true;
  }
  const message = [record.message, record.data?.message]
    .filter((value): value is string => typeof value === "string")
    .join(" ");
  return /\b(auth(entication)?\s*(error|failed|required)|unauthorized|forbidden|invalid\s+token|jwt(\s+(expired|invalid|malformed))?|token\s+expired)\b/i.test(
    message,
  );
}

export function applyLiveOccupancyEvent(
  state: RealtimeState,
  event: LiveOccupancyPayload,
  receivedAt: number,
): RealtimeState {
  const existing = state.occupancyBySite[event.siteId];
  const nextZones: Record<string, ZoneOccupancySnapshot> = existing
    ? { ...existing.zones }
    : {};

  let zoneUpdated = false;
  if (
    event.zoneId !== undefined &&
    event.zoneOccupancy !== undefined &&
    Number.isFinite(event.zoneOccupancy)
  ) {
    const prevZone = nextZones[event.zoneId];
    if (!prevZone || event.ts >= prevZone.ts) {
      nextZones[event.zoneId] = {
        occupancy: event.zoneOccupancy,
        ts: event.ts,
      };
      zoneUpdated = true;
    }
  }

  // Reject out-of-order site-level snapshots while still allowing newer zone updates.
  if (existing && event.ts < existing.ts) {
    if (!zoneUpdated) return state;
    return {
      ...state,
      occupancyBySite: {
        ...state.occupancyBySite,
        [event.siteId]: {
          ...existing,
          zones: nextZones,
        },
      },
    };
  }

  return {
    ...state,
    hasReceivedData: true,
    occupancyBySite: {
      ...state.occupancyBySite,
      [event.siteId]: {
        siteId: event.siteId,
        siteOccupancy: event.siteOccupancy,
        ts: event.ts,
        receivedAt,
        isSynced: true,
        zones: nextZones,
        genderCount: event.genderCount ?? existing?.genderCount,
      },
    },
  };
}

export function applyEntryExitAlertEvent(
  state: RealtimeState,
  event: EntryExitAlertPayload,
): { state: RealtimeState; accepted: boolean } {
  const existing = state.alertsBySite[event.siteId] ?? [];
  if (existing.some((item) => item.eventId === event.eventId)) {
    return { state, accepted: false };
  }

  const next = [...existing, event]
    .sort((a, b) => b.ts - a.ts)
    .slice(0, MAX_ALERTS_PER_SITE);

  return {
    accepted: true,
    state: {
      ...state,
      hasReceivedData: true,
      alertsBySite: {
        ...state.alertsBySite,
        [event.siteId]: next,
      },
    },
  };
}
