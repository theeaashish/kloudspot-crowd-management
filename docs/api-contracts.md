# Kloudspot staging API

Checked the [Swagger UI](https://hiring-dev.internal.kloudspot.com/api-docs/) and its embedded OpenAPI 3.0.0 document (API 1.1.0) on 2026-12-15. Both staging accounts successfully called all six endpoints. Fields marked **observed** supplement incomplete Swagger schemas.

## Authentication and transport

- Set `NEXT_PUBLIC_API_URL` from `.env.example` before building. All six requests use JSON over HTTPS.
- `POST /api/auth/login` takes `{ email: string, password: string }` without authorization. **Observed** success body `{ token: string }` contains a JWT. No session cookie was set.
- Send `Authorization: Bearer <JWT>` for analytics. `useLogin` keeps the token in browser memory. Reloading requires login. A new login, `logout()`, or a 401 for the active token clears protected queries. No refresh endpoint is documented.
- **Observed** error bodies include `{ errorMessage: string }` for rejected login (401), `{ message: string }` for missing authorization (401), and `{ error: string }` for missing site (400). Inspect the Axios status and response body without logging requests or records.
- **Observed** OPTIONS requests for login and entry-exit from `http://localhost:3000` and a representative HTTPS origin returned 204, wildcard origin, POST and the requested headers (Content-Type and, for analytics, Authorization). Actual staging responses also allowed wildcard origin. Direct requests need no cookie credentials. The eventual deployment origin was unavailable for testing.

## Site and time range

Authorized `GET /api/sites` returns an array of sites with `siteId`, `name`, `city`, `country`, `timezone`, and `zones`. Use a returned site ID. No tenant, floor, or zone input was needed. Every analytics endpoint rejected a missing site ID.

The client sends this range for all analytics requests. UTC timestamps are epoch milliseconds.

```json
{ "siteId": "<site-id>", "fromUtc": 1767225600000, "toUtc": 1767229200000 }
```

Swagger requires both bounds for dwell and footfall. **Observed** occupancy, demographics and entry-exit accepted an omitted `toUtc` but omitted it from responses and returned inconsistent results across endpoints. The client always sends both bounds. Boundary inclusivity is unspecified. Use site-local calendar boundaries for “today”. Local display strings followed `DD/MM/YYYY HH:mm:ss` on the sampled site.

## Analytics POST requests

All paths below start with `/api/analytics/`. For the full range above, responses echo `siteId`, `fromUtc` and `toUtc` alongside these fields.

| Path           | Additional request fields                                     | Response fields and units                                                                                                                                |
| -------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dwell`        | None                                                          | `avgDwellMinutes` (minutes, rounded to two decimals), `dwellRecords` (count)                                                                             |
| `footfall`     | None                                                          | `footfall` (number of entry events, including repeat visits)                                                                                             |
| `occupancy`    | None                                                          | **Observed** `timezone` and hourly `buckets: { utc: number, local: string, avg: number }[]`. Average people present per hour.                            |
| `demographics` | None                                                          | **Observed** `timezone` and hourly `buckets: { utc: number, local: string, male: number, female: number }[]`. Counts by hour.                            |
| `entry-exit`   | Optional `pageNumber` (default 1) and `pageSize` (default 50) | Numeric `pageNumber`, `pageSize`, `totalRecords`, `totalPages` and `records` array. Page 2 with a custom size worked. An empty result reported one page. |

Each record includes strings `personId`, `personName`, `zoneId`, `zoneName`, `severity`, `entryLocal` and numeric `entryUtc`. **Observed** `gender` was a string absent from the Swagger schema, so callers should allow it to be missing. `exitUtc` (milliseconds), `exitLocal` (string) and `dwellMinutes` (minutes) can all be null for an open visit.

No comparison fields were returned. Request another range for comparisons. Occupancy is historical. Demographics returned only hourly counts. A separate distribution endpoint and whether bucket counts can be summed for unique visitors remain unverified.

## Socket.IO discovery

**Verified transport only.** A standard Engine.IO v4 polling handshake at `/socket.io/` on the staging API origin returned HTTP 200, allowed wildcard origin, advertised a WebSocket upgrade, and reported a 25 s ping interval and 20 s timeout.

Swagger provides no Socket.IO namespace, authentication method, room subscription, event names, payload schemas or reconnect/resubscribe rules. The handshake alone cannot establish these. Entry/exit alerts and live occupancy are assignment requirements. Socket client setup and the socket environment variable are deferred pending the application contract.

## Browser session lifecycle

The React session snapshot is undefined during hydration, null when signed out, a non-secret session number when signed in, or `"expired"` after expiry. The shared route guard waits for initialization, replaces authentication routes, and keys protected content by session. It controls presentation only. The API authorizes requests.

**Reloading the page or opening a new tab requires signing in again.** The bearer token lives only in this tab's memory. This limits persistence on shared devices, though malicious script running in the page could still use an active session. An HttpOnly cookie would require a same-origin proxy for protected API calls and a separate solution for the future cross-origin socket handshake. Keep Axios direct until those contracts are known. A future socket client can subscribe via `subscribeToSession` and disconnect on a session change.

The client uses JWT expiry only to end a session early. Protected 401 responses end the matching session, including when a token has no readable expiry. Logout and expiry remove protected queries and cancel their in-flight requests. No refresh or server logout endpoint is assumed.

`GET /api/sites` uses the same bearer interceptor and session-scoped cache as analytics. Swagger defines each zone with string `zoneId` and `name`, plus `securityLevel` of `high`, `medium`, or `low`.
