# Kloudspot staging API

Checked the [Swagger UI](https://hiring-dev.internal.kloudspot.com/api-docs/) and its embedded OpenAPI 3.0.0 document (API 1.1.0), and verified REST and Socket.IO endpoints against the authorized staging server on 2026-12-17. Fields marked **observed** supplement incomplete Swagger schemas.

## Authentication and transport

- Set `NEXT_PUBLIC_API_URL` from `.env.example` before building. All requests use JSON over HTTPS.
- `POST /api/auth/login` takes `{ email: string, password: string }` without authorization. **Observed** success body `{ token: string }` contains a JWT. No session cookie was set.
- Send `Authorization: Bearer <JWT>` for protected REST endpoints. `useLogin` keeps the token in browser memory. Reloading requires login. A new login, `logout()`, or a 401 for the active token clears protected queries. No refresh endpoint is documented.
- **Observed** error bodies include `{ errorMessage: string }` for rejected login (401), `{ message: string }` for missing authorization (401), and `{ error: string }` for missing site (400). Inspect the Axios status and response body without logging requests, credentials, or visitor records.
- **Observed** OPTIONS requests for login and entry-exit from `http://localhost:3000` and a representative HTTPS origin returned 204, wildcard origin, POST and the requested headers (`Content-Type` and, for analytics, `Authorization`). Direct requests need no cookie credentials.

## Site and time range

Authorized `GET /api/sites` returns an array of sites with `siteId`, `name`, `city`, `country`, `timezone`, and `zones`. Use a returned site ID. Every analytics endpoint rejects missing or invalid `siteId` values.

The client sends this range for all analytics requests. UTC timestamps are epoch milliseconds (`fromUtc < toUtc`):

```json
{ "siteId": "<site-id>", "fromUtc": 1767225600000, "toUtc": 1767229200000 }
```

### Timezone and comparison semantics

- **Today**: Site-local midnight (`00:00:00`) in `site.timezone` up to the current anchored time. Comparison period fetches yesterday from site-local midnight to the equivalent local wall-clock time (accounting for DST offset differences).
- **Last 24 hours**: Preceding 24 elapsed hours (`[toUtc - 24h, toUtc]`), compared against `[toUtc - 48h, toUtc - 24h]`.
- **Last 7 days**: Preceding 7 elapsed days (`[toUtc - 7d, toUtc]`), compared against `[toUtc - 14d, toUtc - 7d]`.
- Invalid IANA timezones are flagged explicitly (`UTC (fallback)`) instead of silently claiming site-local results.
- Percentage comparisons use `((current - previous) / previous) * 100`. When `previous === 0`, the UI reports absolute delta (`+N vs 0 prior`) or `0%` when both are zero, never `Infinity` or `NaN`.

## Analytics POST requests

All paths below start with `/api/analytics/`. Responses echo `siteId`, `fromUtc`, and `toUtc` alongside these fields:

| Path           | Additional request fields                                              | Response fields and semantics                                                                                                                                                                                                                                   |
| -------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dwell`        | None                                                                   | `avgDwellMinutes` (minutes, rounded to two decimals) and `dwellRecords` (count of dwell events considered).                                                                                                                                                     |
| `footfall`     | None                                                                   | `footfall` (total count of entry events during the period, **not** unique visitors).                                                                                                                                                                            |
| `occupancy`    | None                                                                   | `timezone` and hourly `buckets: { utc: number, local: string, avg: number }[]`. Historical hourly average presence per hour, **not** live occupancy.                                                                                                            |
| `demographics` | None                                                                   | `timezone` and hourly `buckets: { utc: number, local: string, male: number, female: number }[]`. **Observed** values are fractional averages where `male + female ≈ occupancy.avg`, representing hourly average presence split by gender (not unique visitors). |
| `entry-exit`   | Optional `pageNumber` (1-based, default 1) and `pageSize` (default 50) | `pageNumber`, `pageSize`, `totalRecords`, `totalPages`, and `records` array. **Observed** newest-first (`entryUtc` descending). Out-of-range pages return `records: []` with accurate `totalPages`.                                                             |

Each `entry-exit` record includes `personId`, `personName`, `zoneId`, `zoneName`, `severity`, `entryLocal`, `entryUtc`, optional `gender`, and nullable `exitUtc`, `exitLocal`, and `dwellMinutes`. Open visits have `exitUtc: null`; zero `dwellMinutes` (`0`) is a valid completed measurement. Server-side search, severity filtering, and sorting parameters are not supported by Swagger or the staging endpoint; filtering applies only to the currently loaded page.

## Socket.IO real-time contract

Verified against `https://hiring-dev.internal.kloudspot.com` (`/socket.io`, Engine.IO v4, WebSocket + polling):

- **Authentication**: Pass the JWT via Socket.IO `auth: { token }`. Unauthenticated connections fail with `connect_error: Authentication error`.
- **Subscription**: No room-subscription emit is required. Once authenticated, the server broadcasts events across monitored sites; the client filters events to the active `siteId` and discards other sites or expired sessions.
- **Events**:
  - `live_occupancy`: `{ ts: number, siteId: string, siteOccupancy: number, zoneId?: string, zoneOccupancy?: number, genderCount?: { male: number, female: number } }`. Provides **absolute** site and zone occupancy snapshots (zero is valid). Out-of-order events (`ts < latestTs`) are ignored.
  - `alert` (and mirrored `sim:event` sharing the same `eventId`): `{ ts: number, eventId: string, direction: "entry" | "exit" | "zone-entry" | "zone-exit" | string, personName?: string, personId?: string, severity: string, zoneName: string, zoneId: string, siteName?: string, siteId: string }`. Client listens to `alert`, handles unknown directions safely, and deduplicates by `eventId`.
- **Reconnection & recovery**: Socket.IO built-in exponential backoff (`1s`–`10s`) reconnects automatically without logging the user out; terminal auth errors (`Authentication error`, `401`/`403`) disconnect without retrying. On disconnect and reconnect, cached occupancy snapshots are retained as stale until a fresh per-site `live_occupancy` arrives, while active REST analytics and entries reconcile via site-scoped coalesced invalidation.

## Browser session lifecycle

The React session snapshot is `undefined` during hydration, `null` when signed out, a non-secret session number when signed in, or `"expired"` after expiry. Protected content is keyed by `sessionId` inside `SessionGate`. Reloading the page or opening a new tab requires signing in again because the bearer token lives only in memory.
