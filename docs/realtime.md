# Real-Time Data Flow and Lifecycle

## Connection Lifecycle

1. **Before authentication (`sessionId === null`)**: No Socket.IO connection is created. Status is `disconnected`.
2. **After login (`sessionId` becomes a positive number)**: `DashboardProvider` mounts `useRealtimeSync`, which creates one Socket.IO client (`src/features/realtime/socket.ts`) with `autoConnect: false` and `auth: { token }`, registers all listeners before calling `socket.connect()`, and tracks synchronization freshness per site.
3. **Server-rendered pages & React Strict Mode**: `createRealtimeSocket` guards on `typeof window !== "undefined"` and `useRealtimeSync` cleans up all listeners, timers, and pending reconciliation queues and disconnects the socket on unmount/re-mount.
4. **Logout or session expiry**: `sessionId` changes or resets to `null`, disconnecting the socket immediately and clearing session-scoped snapshots, alerts, and pending reconciliation timers.
5. **Reconnection and error handling**: Disconnects and reconnect attempts retain cached snapshots while marking per-site occupancy `isSynced: false` (`Stale`) until a fresh `live_occupancy` event arrives for that site. Terminal auth errors (`Authentication error`, `Unauthorized`, `401`/`403`, expired/invalid JWT) transition status to `unavailable` and disconnect cleanly instead of retrying infinitely.

## Payload Validation & State Isolation

- Incoming `live_occupancy` and `alert` payloads are validated at runtime with Zod (`src/features/realtime/schemas.ts`). Malformed or unknown payloads are discarded without throwing.
- Live snapshots and alert buffers are stored per `siteId`. Only events matching `activeSiteId` are displayed in the UI, and a snapshot for Site A never marks Site B as synchronized.
- `live_occupancy` uses monotonic `ts` checks separately for `siteOccupancy` and each `zoneId` to prevent out-of-order overwrites.
- `alert` uses `eventId` deduplication, sorts descending by `ts`, and caps buffered alerts at 50 per site.

## TanStack Query Synchronization

- REST responses remain the sole source of truth for footfall, average dwell, hourly occupancy, demographics, and paginated crowd entries (no speculative client-side overlays).
- `live_occupancy` updates in-memory live occupancy snapshots directly without invalidating historical REST queries.
- `alert` events queue site-scoped targeted resource invalidations (`entry` -> `footfall`, `occupancy`, `demographics`, `entries`; `exit` / `zone-exit` -> `dwell`, `occupancy`, `demographics`, `entries`; `zone-entry` / unknown -> `occupancy`, `demographics`, `entries`) in `PendingBySite` through a coalesced 30s reconciliation deadline.
- Invalidations use `refetchType: "active"` and skip `period: "previous"` comparison queries on normal alert bursts, while marking inactive sites stale in cache and flushing pending invalidations when switching back to a site.
- On socket reconnection, cached occupancy remains marked stale until a new per-site `live_occupancy` arrives, and active site analytics and entries queries reconcile cleanly.
