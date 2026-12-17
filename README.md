# Kloudspot Crowd Management Dashboard

A frontend analytics and real-time crowd monitoring dashboard built for the Kloudspot Frontend Software Engineer assessment. The application integrates with Kloudspot's staging backend over HTTPS REST APIs and Socket.IO to monitor site occupancy, footfall, average dwell time, demographic trends, and visitor entry/exit logs across multiple sites and timezones.

- **Live Deployment:** _Pending deployment (URL placeholder)_
- **Screenshots:** _Overview and Crowd Entries screenshots placeholder_

## Features

- **JWT Authentication and Protected Routes:** Email/password login (`POST /api/auth/login`) with client-side `SessionGate` route protection (`/login`, `/overview`, `/crowd-entries`), request-matched `401` session expiration handling, and a custom 404 route (`not-found.tsx`).
- **Multi-Site Selection and Site-Local Timezones:** Fetches authorized sites via `GET /api/sites`, computes `Today`, `24h`, and `7d` ranges in each site's IANA timezone with DST-aware wall-clock resolution, and flags invalid timezones explicitly (`UTC (fallback)`).
- **Real-Time Occupancy Monitoring:** Subscribes to Socket.IO `live_occupancy` events to display live site headcounts and zone breakdowns, enforcing monotonic timestamps, zero-occupancy support, and per-site live vs. stale tracking.
- **Live Entry and Exit Alerts:** Validates incoming Socket.IO `alert` payloads with Zod, deduplicates by `eventId`, retains a bounded per-site feed (up to 50 alerts), and keeps live alert activity separate from historical REST records.
- **Footfall and Average Dwell Analytics:** Displays period footfall (`POST /api/analytics/footfall`) and average dwell time (`POST /api/analytics/dwell`), distinguishing genuine zeros from unavailable baselines (`—`).
- **Historical Occupancy Trends:** Plots chronological hourly average occupancy (`POST /api/analytics/occupancy`) in a custom SVG area/line chart that preserves missing-hour gaps instead of zero-filling them.
- **Demographic Breakdown and Time Series:** Combines a synchronized donut chart and full-range hourly male/female stacked bar chart (`POST /api/analytics/demographics`) with zero-total safety.
- **Equivalent-Period Historical Comparisons:** Fetches prior-period baselines in parallel (yesterday up to the matching local wall-clock time for `Today`, or the preceding `24h`/`7d` window), verifying window compatibility before rendering directional deltas and handling zero baselines without `Infinity` or `NaN`.
- **Crowd Entries Log:** Server-side 1-based pagination (`20`, `50`, `100` rows per page) backed by `POST /api/analytics/entry-exit`, showing active open visits (`exitUtc: null`), valid zero-minute dwells, and current-page search and severity filtering.
- **Responsive Shell and Connection Recovery States:** Sticky desktop sidebar and mobile drawer navigation (`AppShell` + `Sidebar`), alongside distinct states for initial loading, background revalidation, empty datasets, endpoint failures, socket reconnection, and terminal auth unavailability.

## Tech Stack

| Technology                                                         | Role in This Project                                                                                                                                                                                                           |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Next.js 16.5.1 (App Router), React 19.3.1, TypeScript 5**        | File-system routing with `(auth)` and `(dashboard)` route groups, React Compiler integration (`babel-plugin-react-compiler`), and strict compile-time typing.                                                                  |
| **Tailwind CSS v4 & shadcn/ui (`@base-ui/react`, `lucide-react`)** | Utility styling and accessible UI primitives (`Button`, `Card`, `Empty`, `Input`, `Select`, `Skeleton`, `Tabs`) without heavy component library lock-in.                                                                       |
| **Custom SVG Charts**                                              | `OccupancyChart` and `DemographicsPanel` render directly with SVG and React state for exact timestamp positioning, missing-hour gap segmentation, and synchronized hover inspection without external charting bundle overhead. |
| **TanStack Query v5 (`@tanstack/react-query`)**                    | Session- and site-scoped REST caching (`staleTime: 30_000`), `AbortSignal` cancellation, `placeholderData` pagination stability, and targeted background invalidation.                                                         |
| **Axios (`1.22.0`)**                                               | Centralized HTTP client enforcing `NEXT_PUBLIC_API_URL`, conditional `Authorization` header injection for protected endpoints, and `WeakMap`-verified `401` expiry handling.                                                   |
| **Socket.IO Client (`4.8.4`)**                                     | Engine.IO v4 WebSocket/polling connection with built-in exponential backoff (`1s`–`10s`), deferred manual connect (`autoConnect: false`), and clean lifecycle teardown.                                                        |
| **React Hook Form & Zod (`4.6.7`)**                                | Declarative login validation (`@hookform/resolvers`) and runtime schema enforcement on untrusted Socket.IO payloads (`schemas.ts`).                                                                                            |
| **Bun (`1.4.0`)**                                                  | Package management, script runner, and built-in test runner (`bun test`).                                                                                                                                                      |

## Getting Started

### Prerequisites

- **Bun** (project targets `bun@1.4.0`)
- **Node.js** `>= 20` (for Next.js / ESLint tooling compatibility)
- Network access to the Kloudspot staging backend (`https://hiring-dev.internal.kloudspot.com`)

### Local Setup

1. Clone the repository and enter the project directory:

   ```bash
   git clone https://github.com/theeaashish/kloudspot-crowd-management.git
   cd kloudspot-crowd-management
   ```

2. Install dependencies:

   ```bash
   bun install
   ```

3. Configure environment variables from `.env.example`:

   ```bash
   cp .env.example .env.local
   ```

   Required environment variables:

   | Variable              | Description                                               | Example                                     |
   | --------------------- | --------------------------------------------------------- | ------------------------------------------- |
   | `NEXT_PUBLIC_API_URL` | Base HTTPS URL for Kloudspot REST and Socket.IO endpoints | `https://hiring-dev.internal.kloudspot.com` |

4. Start the development server:

   ```bash
   bun run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000). Unauthenticated requests redirect to `/login`, where reviewers can sign in using the staging credentials provided in the assessment.

## Architecture

The codebase separates App Router routes (`src/app`), shared transport/cache singletons (`src/lib`), and domain modules (`src/features`).

```text
├── components/ingot/loopo/
│   └── Sidebar.tsx                  # Desktop & mobile navigation sidebar + live stream indicator
├── docs/
│   ├── api-contracts.md             # Verified REST & Socket.IO schemas and semantics
│   └── realtime.md                  # Socket lifecycle and TanStack Query reconciliation rules
├── src/
│   ├── app/
│   │   ├── (auth)/login/page.tsx    # Public login route
│   │   ├── (dashboard)/             # Protected layout, /overview, and /crowd-entries routes
│   │   ├── not-found.tsx            # Consistent 404 fallback
│   │   └── providers.tsx            # QueryClientProvider wrapper
│   ├── components/ui/               # shadcn/ui primitives
│   ├── features/
│   │   ├── analytics/               # REST analytics API, query keys, and hooks
│   │   ├── auth/                    # In-memory JWT session store, SessionGate, LoginForm
│   │   ├── crowd-entries/           # Paginated entry-exit API, query keys, and hooks
│   │   ├── dashboard/               # DashboardProvider, AppShell, views, charts, date-range & transforms
│   │   ├── realtime/                # Socket factory, Zod schemas, pure state reducers, useRealtimeSync
│   │   └── sites/                   # Sites API, query keys, and hooks
│   └── lib/
│       ├── axios.ts                 # Axios instance and session-safe 401 interceptor
│       ├── query.ts                 # TanStack QueryClient defaults
│       └── utils.ts
└── tests/                           # Bun unit & integration tests (analytics, realtime, live cache, session)
```

- **Authentication & Session Management (`src/features/auth`):** Manages an in-memory session snapshot (`sessionId | "expired" | null`), `exp`-based expiry scheduling, login abort controllers, and `SessionGate` route redirects keyed by `sessionId`.
- **REST Integration (`src/lib/axios.ts`, `src/features/*/api.ts`):** Attaches `Authorization: Bearer <token>` only to `/api/sites` and `/api/analytics/*` calls, tracks request-to-session ownership via a `WeakMap`, and strips sensitive headers/data on error.
- **Server-State Management (`src/lib/query.ts`, `src/features/*/query-keys.ts`, `hooks.ts`):** Keys every protected query by `sessionId`, site, preset, and period (`current` / `previous`), passing `AbortSignal` to Axios and disabling retries on client cancellations or `4xx` responses.
- **Dashboard Components (`src/features/dashboard`, `components/ingot/loopo/Sidebar.tsx`):** `DashboardProvider` owns active site selection, range presets, shared batch time anchors (`getAnchorMs`), and `useRealtimeSync`; presentation components (`OverviewView`, `CrowdEntriesView`, `OccupancyChart`, `DemographicsPanel`) consume query hooks and live state independently so one failing endpoint does not block the rest of the page.
- **Real-Time Processing (`src/features/realtime`):** Isolates Socket.IO setup, Zod validation, pure monotonic occupancy/alert reducers, and coalesced site-scoped invalidation (`createReconciliationQueue`) outside UI views.
- **Analytics Transformations (`src/features/dashboard/date-range.ts`, `analytics-transforms.ts`):** Pure helpers handle IANA wall-clock conversions, comparison validation, bucket sorting/deduplication, gap segmentation, and demographic percentages.

```mermaid
flowchart LR
    Backend["Kloudspot Staging Backend\nREST + Socket.IO (/socket.io)"]
    Axios["Axios Client\nBearer Auth + 401 Guard"]
    TQ["TanStack Query\nSession-Scoped Cache"]
    Socket["useRealtimeSync\nSocket.IO + Zod Validation"]
    Ctx["DashboardProvider\nSite, Preset, Anchor & Live State"]
    UI["Dashboard Views & Charts\nOverviewView · CrowdEntriesView · AppShell"]

    UI --> Ctx
    UI --> TQ
    Ctx --> TQ
    Ctx --> Socket
    TQ --> Axios
    Axios <-->|"HTTPS /api/*"| Backend
    Socket <-->|"WSS / Polling"| Backend
    Socket -->|"Targeted active invalidation"| TQ
```

## Key Engineering Decisions

- **TanStack Query as Single Source of Truth for REST Data:** Rather than duplicating API responses into Redux or Zustand, TanStack Query manages loading, background fetching, `AbortSignal` cancellation, retry backoff for `5xx`/network errors, and `placeholderData` across paginated tables.
- **Authoritative Backend Analytics Over Speculative Socket Overlays:** Socket alerts (such as `zone-entry` vs. site `entry`) are not guaranteed to match backend deduplication, footfall rules, or dwell calculations. The dashboard therefore avoids incrementing REST counters or inserting synthetic visitor rows from socket events; `live_occupancy` owns live headcount snapshots, `alert` feeds the live alert panel, and authoritative metrics update from REST endpoints.
- **Event-Driven Batched Reconciliation Instead of Polling:** Incoming `alert` events schedule site-scoped invalidations through `createReconciliationQueue` with a 30-second coalescing window, mapping event directions to affected resources (`entry` -> footfall/occupancy/demographics/entries; `exit` / `zone-exit` -> dwell/occupancy/demographics/entries; `zone-entry` or unknown -> occupancy/demographics/entries). Switching sites preserves pending invalidations per site (`pendingBySite`) and flushes them when returning to that site, using `refetchType: "active"` and skipping `previous` baseline refetches unless the site-local day rolls over or anchor drift exceeds 4 minutes.
- **Socket.IO Lifecycle, Reconnection, and Stale Tracking:** `createRealtimeSocket` sets `autoConnect: false` and registers all listeners in `useRealtimeSync` before calling `socket.connect()`, preventing missed initial events and cleanly tearing down listeners and timers under React Strict Mode. Disconnects and reconnect attempts retain the last known occupancy snapshot per site while setting `isSynced: false` (`Stale`) until a fresh `live_occupancy` frame arrives for that site—ensuring reconnect alone or traffic from Site A never marks Site B as live. Terminal auth errors (`Authentication error`, `Unauthorized`, `401`/`403`) disconnect cleanly to `Live unavailable`, while transport failures use Socket.IO's built-in backoff without logging the user out.
- **Runtime Validation of Socket Payloads:** All `live_occupancy` and `alert` payloads pass through Zod schemas (`src/features/realtime/schemas.ts`) before entering state reducers, safely discarding malformed payloads or unknown shapes.
- **Session-Scoped Cache Isolation:** Query keys include the numeric `sessionId` (never the raw JWT). `setSession` removes `["protected"]` queries on login, logout, and expiry, and `axios.ts` verifies both request session ID and active authorization header before expiring a session on a `401`, preventing late responses from an old session from signing out a newer session.
- **Site-Local Timezone Math and Compatible Comparisons:** `zonedWallClockToUtc` probes surrounding UTC offsets to resolve DST spring-forward gaps without rolling backward across midnight and deterministically pick the earlier occurrence during fall-back overlaps. Rolling query keys omit volatile millisecond timestamps and instead evaluate against a shared `getAnchorMs` callback so `current` and `previous` queries stay synchronized, `Today` never requests future timestamps at midnight, and `areComparisonWindowsCompatible` blocks invalid comparisons on drifted or mismatched windows.
- **Live Occupancy vs. Historical Hourly Averages:** `POST /api/analytics/occupancy` and `POST /api/analytics/demographics` return historical hourly average presence (`avg` and fractional `male`/`female` counts), whereas `live_occupancy` reports instantaneous headcount. Both are displayed in distinct cards with explicit labels and never cross-compared or merged.
- **In-Memory JWT Storage:** The bearer token stays strictly in browser memory (`src/features/auth/session.ts`) rather than `localStorage`, paired with `exp`-claim scheduling and Axios `401` interception. Because the staging backend has no token refresh endpoint, reloading the browser or opening a new tab requires signing in again.

## Testing and Validation

Run type-checking, linting, unit/integration tests, formatting checks, and production build verification with Bun:

```bash
bunx tsc --noEmit
bun run lint
bun test
bun run build
```

You can also verify code formatting with `bun run format:check`.

### Existing Test Coverage (`tests/`)

- **`tests/analytics.test.js`:** Tests `isValidAnalyticsRange`, site-local `today` midnight bounds across month boundaries, DST spring-forward (`America/Los_Angeles`, `America/Havana`) and ambiguous fall-back resolution (`America/Los_Angeles`, `Australia/Sydney`), invalid timezone fallback flags, `areComparisonWindowsCompatible`, `calculateComparison` (including zero and missing baselines), chronological occupancy sorting/deduplication/gap splitting, demographic summary zero-total safety, and dwell formatting.
- **`tests/realtime.test.js`:** Tests Zod schema validation (including valid `0` occupancy and malformed rejections), monotonic `ts` protection on site and zone occupancy, `eventId` alert deduplication, descending sort order, 50-item per-site cap, socket initialization guards, per-site stale/resync transitions across reconnects, terminal auth vs. transport error classification, and site-scoped `createReconciliationQueue` invalidation/cleanup behavior.
- **`tests/dashboard-live.test.js`:** Verifies with `QueryClient` and `QueryObserver` that rolling anchor advances refresh mounted analytics/entry queries without dropping `data` (`isLoading: false`), current and previous periods evaluated in the same batch share synchronized bounds, and query keys isolate sessions, sites, presets, periods, and pagination parameters.
- **`tests/session.test.js`:** Verifies protected header enforcement, `401` session expiration and cache eviction, protection against delayed `401` responses from an earlier session, `AbortSignal` cancellation on logout, and empty cache isolation across accounts.

## Known Limitations and Trade-Offs

- **Re-Authentication on Page Refresh:** Because the JWT is held only in memory and the backend does not expose a session cookie or token-refresh endpoint, refreshing the page or opening a new tab clears the session and returns to `/login`.
- **Current-Page Filtering on Crowd Entries:** `POST /api/analytics/entry-exit` does not support server-side search, severity, or sort parameters. Search and severity controls on `/crowd-entries` therefore filter only the active server-returned page rather than fetching every page client-side.
- **Demographic Bucket Semantics:** `POST /api/analytics/demographics` returns hourly average presence counts (`male + female ≈ occupancy.avg`), not deduplicated unique visitors; labels reflect hourly average presence accordingly.
- **No On-Demand Socket Snapshot Request:** The Socket.IO contract pushes `live_occupancy` updates automatically after authenticated connection but provides no client-emit command to request an immediate initial snapshot on demand, so live occupancy stays pending or stale after connect/reconnect until the backend emits a frame for the active site.
- **Environment-Dependent Live Staging Access:** Live verification against `https://hiring-dev.internal.kloudspot.com` requires outbound HTTPS/WSS connectivity to the staging host and valid assessment credentials.

## Additional Documentation

- [API Contracts (`docs/api-contracts.md`)](docs/api-contracts.md) — Verified REST payloads, timezone/comparison semantics, and Socket.IO event schemas.
- [Real-Time Architecture (`docs/realtime.md`)](docs/realtime.md) — Socket connection lifecycle, Zod validation, per-site isolation, and TanStack Query synchronization flow.

## Author

**Aashish Joshi**  
GitHub: [https://github.com/theeaashish](https://github.com/theeaashish)
