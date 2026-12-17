import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { analyticsKeys } from "@/features/analytics/query-keys";
import { crowdEntryKeys } from "@/features/crowd-entries/query-keys";
import {
  createReconciliationQueue,
  getAlertReconciliationResources,
} from "@/features/realtime/hooks";
import {
  parseEntryExitAlertEvent,
  parseLiveOccupancyEvent,
} from "@/features/realtime/schemas";
import { createRealtimeSocket } from "@/features/realtime/socket";
import {
  applyEntryExitAlertEvent,
  applyLiveOccupancyEvent,
  createInitialRealtimeState,
  isOccupancySnapshotStale,
  isTerminalSocketAuthError,
  markOccupancyPendingSync,
  MAX_ALERTS_PER_SITE,
} from "@/features/realtime/types";

test("realtime schemas accept valid payloads including zero occupancy and reject malformed ones", () => {
  const zeroOcc = parseLiveOccupancyEvent({
    ts: 1_797_492_459_509,
    siteId: "site-1",
    siteOccupancy: 0,
    zoneId: "zone-1",
    zoneOccupancy: 0,
    genderCount: { male: 0, female: 0 },
  });
  expect(zeroOcc.success).toBe(true);

  const badOcc = parseLiveOccupancyEvent({
    ts: 1_797_492_459_509,
    siteId: "",
    siteOccupancy: -3,
  });
  expect(badOcc.success).toBe(false);

  const validAlert = parseEntryExitAlertEvent({
    ts: 1_797_492_458_506,
    eventId: "evt-1",
    direction: "entry",
    severity: "high",
    zoneName: "Main Gate",
    zoneId: "zone-1",
    siteId: "site-1",
  });
  expect(validAlert.success).toBe(true);

  const zoneExitAlert = parseEntryExitAlertEvent({
    ts: 1_797_492_458_507,
    eventId: "evt-2",
    direction: "zone-exit",
    severity: "high",
    zoneName: "Main Gate",
    zoneId: "zone-1",
    siteId: "site-1",
  });
  expect(zoneExitAlert.success).toBe(true);

  const malformedAlert = parseEntryExitAlertEvent({
    ts: 1_797_492_458_506,
    eventId: "",
    direction: "",
    severity: "low",
    zoneName: "Main Gate",
    zoneId: "zone-1",
    siteId: "site-1",
  });
  expect(malformedAlert.success).toBe(false);
});

test("applyLiveOccupancyEvent enforces monotonic timestamps, handles zero, and isolates sites", () => {
  let state = createInitialRealtimeState(1, "connected");

  state = applyLiveOccupancyEvent(
    state,
    {
      ts: 2000,
      siteId: "site-a",
      siteOccupancy: 45,
      zoneId: "z-1",
      zoneOccupancy: 12,
    },
    2010,
  );
  expect(state.occupancyBySite["site-a"]?.siteOccupancy).toBe(45);
  expect(state.occupancyBySite["site-a"]?.zones["z-1"]?.occupancy).toBe(12);

  // Older out-of-order snapshot must be ignored
  state = applyLiveOccupancyEvent(
    state,
    {
      ts: 1500,
      siteId: "site-a",
      siteOccupancy: 99,
      zoneId: "z-1",
      zoneOccupancy: 99,
    },
    2020,
  );
  expect(state.occupancyBySite["site-a"]?.siteOccupancy).toBe(45);
  expect(state.occupancyBySite["site-a"]?.zones["z-1"]?.occupancy).toBe(12);

  // Zero occupancy snapshot is valid and updates state
  state = applyLiveOccupancyEvent(
    state,
    {
      ts: 3000,
      siteId: "site-a",
      siteOccupancy: 0,
      zoneId: "z-1",
      zoneOccupancy: 0,
    },
    3010,
  );
  expect(state.occupancyBySite["site-a"]?.siteOccupancy).toBe(0);
  expect(state.occupancyBySite["site-b"]).toBeUndefined();
});

test("applyEntryExitAlertEvent deduplicates eventId, orders chronologically, caps length, and isolates sites", () => {
  let state = createInitialRealtimeState(1, "connected");

  const first = applyEntryExitAlertEvent(state, {
    ts: 2000,
    eventId: "e-2",
    direction: "entry",
    severity: "high",
    zoneName: "Gate A",
    zoneId: "z-a",
    siteId: "site-a",
  });
  expect(first.accepted).toBe(true);
  state = first.state;

  // Duplicate eventId ignored
  const dup = applyEntryExitAlertEvent(state, {
    ts: 2000,
    eventId: "e-2",
    direction: "entry",
    severity: "high",
    zoneName: "Gate A",
    zoneId: "z-a",
    siteId: "site-a",
  });
  expect(dup.accepted).toBe(false);

  // Older out-of-order alert inserts after newer alert
  state = applyEntryExitAlertEvent(state, {
    ts: 1000,
    eventId: "e-1",
    direction: "exit",
    severity: "low",
    zoneName: "Gate B",
    zoneId: "z-b",
    siteId: "site-a",
  }).state;

  expect(state.alertsBySite["site-a"]?.map((a) => a.eventId)).toEqual([
    "e-2",
    "e-1",
  ]);
  expect(state.alertsBySite["site-b"]).toBeUndefined();

  // Bounded list length
  for (let i = 0; i < MAX_ALERTS_PER_SITE + 10; i++) {
    state = applyEntryExitAlertEvent(state, {
      ts: 3000 + i,
      eventId: `bulk-${i}`,
      direction: "entry",
      severity: "low",
      zoneName: "Gate A",
      zoneId: "z-a",
      siteId: "site-a",
    }).state;
  }
  expect(state.alertsBySite["site-a"]?.length).toBe(MAX_ALERTS_PER_SITE);
  expect(state.alertsBySite["site-a"]?.[0]?.eventId).toBe(
    `bulk-${MAX_ALERTS_PER_SITE + 9}`,
  );
});

test("createRealtimeSocket refuses connection without window, baseUrl, or token", () => {
  expect(
    createRealtimeSocket({ baseUrl: "https://example.invalid", token: "" }),
  ).toBeNull();
  expect(createRealtimeSocket({ baseUrl: "", token: "jwt" })).toBeNull();
});

test("reconnection retains stale occupancy per site and requires a site-specific snapshot to become live", () => {
  let state = createInitialRealtimeState(1, "connected");
  state = applyLiveOccupancyEvent(
    state,
    { ts: 2000, siteId: "site-a", siteOccupancy: 40 },
    2000,
  );
  state = applyLiveOccupancyEvent(
    state,
    { ts: 2000, siteId: "site-b", siteOccupancy: 12 },
    2000,
  );

  expect(
    isOccupancySnapshotStale(
      state.occupancyBySite["site-a"] ?? null,
      "connected",
      3000,
    ),
  ).toBe(false);

  // Disconnect then reconnect WITHOUT a fresh snapshot
  state = { ...markOccupancyPendingSync(state), status: "disconnected" };
  expect(
    isOccupancySnapshotStale(
      state.occupancyBySite["site-a"] ?? null,
      state.status,
      4000,
    ),
  ).toBe(true);

  state = { ...state, status: "connected" };
  expect(
    isOccupancySnapshotStale(
      state.occupancyBySite["site-a"] ?? null,
      state.status,
      4000,
    ),
  ).toBe(true);
  expect(state.occupancyBySite["site-a"]?.siteOccupancy).toBe(40);

  // Older out-of-order snapshot for site-b must NOT mark site-b synced
  state = applyLiveOccupancyEvent(
    state,
    { ts: 1500, siteId: "site-b", siteOccupancy: 99 },
    4100,
  );
  expect(
    isOccupancySnapshotStale(
      state.occupancyBySite["site-b"] ?? null,
      state.status,
      4100,
    ),
  ).toBe(true);

  // Fresh snapshot for site-a makes site-a live while keeping site-b stale
  state = applyLiveOccupancyEvent(
    state,
    { ts: 4200, siteId: "site-a", siteOccupancy: 44 },
    4200,
  );
  expect(
    isOccupancySnapshotStale(
      state.occupancyBySite["site-a"] ?? null,
      state.status,
      4300,
    ),
  ).toBe(false);
  expect(
    isOccupancySnapshotStale(
      state.occupancyBySite["site-b"] ?? null,
      state.status,
      4300,
    ),
  ).toBe(true);

  // Fresh snapshot for site-b synchronizes site-b
  state = applyLiveOccupancyEvent(
    state,
    { ts: 4400, siteId: "site-b", siteOccupancy: 15 },
    4400,
  );
  expect(
    isOccupancySnapshotStale(
      state.occupancyBySite["site-b"] ?? null,
      state.status,
      4450,
    ),
  ).toBe(false);
});

test("isTerminalSocketAuthError separates auth rejections from retryable transport failures", () => {
  expect(isTerminalSocketAuthError(new Error("Authentication error"))).toBe(
    true,
  );
  expect(isTerminalSocketAuthError(new Error("Unauthorized"))).toBe(true);
  expect(isTerminalSocketAuthError({ data: { status: 401 } })).toBe(true);
  expect(isTerminalSocketAuthError(new Error("xhr poll error"))).toBe(false);
  expect(isTerminalSocketAuthError(new Error("timeout"))).toBe(false);
  expect(isTerminalSocketAuthError(new Error("websocket error"))).toBe(false);
});

test("reconciliation queue preserves per-site invalidations across site switches, skips previous period, and respects direction", () => {
  expect(getAlertReconciliationResources("zone-entry")).not.toContain(
    "footfall",
  );
  expect(getAlertReconciliationResources("entry")).toContain("footfall");
  expect(getAlertReconciliationResources("exit")).toContain("dwell");

  const client = new QueryClient();
  const rangeA = {
    siteId: "site-a",
    timeZone: "UTC",
    preset: "today",
    period: "current",
  };
  const prevRangeA = { ...rangeA, period: "previous" };
  const rangeB = { ...rangeA, siteId: "site-b" };

  client.setQueryData(analyticsKeys.footfall(1, rangeA), { footfall: 10 });
  client.setQueryData(analyticsKeys.footfall(1, prevRangeA), { footfall: 8 });
  client.setQueryData(analyticsKeys.occupancy(1, rangeB), { buckets: [] });
  client.setQueryData(
    crowdEntryKeys.page(1, { ...rangeA, pageNumber: 1, pageSize: 20 }),
    { records: [] },
  );

  const queue = createReconciliationQueue({
    queryClient: client,
    sessionId: 1,
    delayMs: 60_000,
  });

  // Schedule site-a entry, then switch to site-b and schedule zone-entry
  queue.schedule("site-a", "entry");
  queue.schedule("site-b", "zone-entry");
  expect(queue.pendingSiteCount()).toBe(2);

  // Returning to site-a flushes only site-a and leaves site-b queued
  queue.flushSite("site-a");
  expect(queue.pendingSiteCount()).toBe(1);
  expect(
    client.getQueryState(analyticsKeys.footfall(1, rangeA))?.isInvalidated,
  ).toBe(true);
  // Previous-period baseline must NOT be invalidated by live events
  expect(
    client.getQueryState(analyticsKeys.footfall(1, prevRangeA))?.isInvalidated,
  ).toBe(false);
  expect(
    client.getQueryState(
      crowdEntryKeys.page(1, { ...rangeA, pageNumber: 1, pageSize: 20 }),
    )?.isInvalidated,
  ).toBe(true);

  queue.flushAll();
  expect(
    client.getQueryState(analyticsKeys.occupancy(1, rangeB))?.isInvalidated,
  ).toBe(true);

  queue.schedule("site-a", "exit");
  queue.dispose();
  expect(queue.pendingSiteCount()).toBe(0);
  client.clear();
});
