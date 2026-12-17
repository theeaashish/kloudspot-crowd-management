"use client";

import {
  Activity,
  ArrowRight,
  Clock,
  Footprints,
  MapPin,
  Minus,
  Radio,
  Shield,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAverageDwellTime,
  useDemographics,
  useFootfall,
  useOccupancy,
} from "@/features/analytics/hooks";
import { useCrowdEntries } from "@/features/crowd-entries/hooks";
import { cn } from "@/lib/utils";
import { normalizeOccupancyBuckets } from "./analytics-transforms";
import { useDashboard } from "./dashboard-context";
import {
  areComparisonWindowsCompatible,
  calculateComparison,
  formatDwellMinutes,
  formatHourLabel,
  formatTimeWithSeconds,
  type ComparisonResult,
} from "./date-range";
import { DemographicsPanel } from "./demographics-panel";
import { OccupancyChart } from "./occupancy-chart";

function severityBadgeClass(level: string) {
  const normalized = level.toLowerCase();
  if (normalized === "high" || normalized === "critical") {
    return "bg-rose-50 text-rose-700 ring-rose-600/15";
  }
  if (normalized === "medium" || normalized === "elevated") {
    return "bg-amber-50 text-amber-700 ring-amber-600/15";
  }
  return "bg-neutral-100 text-neutral-700 ring-neutral-500/15";
}

function ComparisonIndicator({
  result,
  loading,
  error,
  periodLabel,
  formatDelta,
}: {
  result: ComparisonResult;
  loading: boolean;
  error: boolean;
  periodLabel: string;
  formatDelta?: (delta: number) => string;
}) {
  if (loading) {
    return <p className="mt-1.5 text-[11px] text-neutral-400">Comparing…</p>;
  }
  if (error) {
    return (
      <p className="mt-1.5 text-[11px] text-neutral-400">
        Comparison unavailable
      </p>
    );
  }
  if (result.kind === "unavailable") {
    return (
      <p className="mt-1.5 text-[11px] text-neutral-400">No prior baseline</p>
    );
  }
  if (result.kind === "flat") {
    return (
      <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-neutral-500 tabular-nums">
        <Minus aria-hidden className="size-3 text-neutral-400" />
        <span>0% {periodLabel}</span>
      </p>
    );
  }
  if (result.kind === "no-baseline") {
    const sign = result.delta > 0 ? "+" : "";
    const label = formatDelta
      ? formatDelta(result.delta)
      : `${sign}${Math.round(result.delta).toLocaleString()}`;
    return (
      <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-neutral-600 tabular-nums">
        <TrendingUp aria-hidden className="size-3 text-neutral-500" />
        <span>
          {label} vs 0 {periodLabel}
        </span>
      </p>
    );
  }

  const Icon =
    result.direction === "up"
      ? TrendingUp
      : result.direction === "down"
        ? TrendingDown
        : Minus;
  const sign = result.pct > 0 ? "+" : "";

  return (
    <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-neutral-600 tabular-nums">
      <Icon aria-hidden className="size-3 text-neutral-500" />
      <span className="font-medium text-neutral-800">
        {sign}
        {result.pct.toFixed(1)}%
      </span>
      <span className="text-neutral-500">{periodLabel}</span>
    </p>
  );
}

export function OverviewView() {
  const {
    activeSite,
    sitesLoading,
    sitesError,
    retrySites,
    range,
    comparisonRange,
    getAnchorMs,
    effectiveTimeZone,
    preset,
    connectionStatus,
    liveOccupancy,
    isLiveStale,
    liveAlerts,
  } = useDashboard();

  const footfall = useFootfall(range, getAnchorMs);
  const dwell = useAverageDwellTime(range, getAnchorMs);
  const occupancy = useOccupancy(range, getAnchorMs);
  const demographics = useDemographics(range, getAnchorMs);
  const recentEntries = useCrowdEntries(
    range ? { ...range, pageNumber: 1, pageSize: 6 } : null,
    getAnchorMs,
  );

  // Parallel previous-period queries for accurate equivalent-period comparisons.
  const prevFootfall = useFootfall(comparisonRange, getAnchorMs);
  const prevDwell = useAverageDwellTime(comparisonRange, getAnchorMs);
  const prevOccupancy = useOccupancy(comparisonRange, getAnchorMs);

  const normalizedOccBuckets = useMemo(
    () => normalizeOccupancyBuckets(occupancy.data?.buckets),
    [occupancy.data?.buckets],
  );
  const normalizedPrevOccBuckets = useMemo(
    () => normalizeOccupancyBuckets(prevOccupancy.data?.buckets),
    [prevOccupancy.data?.buckets],
  );

  const peakBucket = useMemo(() => {
    if (normalizedOccBuckets.length === 0) return null;
    return normalizedOccBuckets.reduce((best, cur) =>
      cur.avg > best.avg ? cur : best,
    );
  }, [normalizedOccBuckets]);

  const prevPeakBucket = useMemo(() => {
    if (normalizedPrevOccBuckets.length === 0) return null;
    return normalizedPrevOccBuckets.reduce((best, cur) =>
      cur.avg > best.avg ? cur : best,
    );
  }, [normalizedPrevOccBuckets]);

  const zoneSummary = useMemo(() => {
    const zones = activeSite?.zones ?? [];
    return {
      high: zones.filter((z) => z.securityLevel === "high").length,
      medium: zones.filter((z) => z.securityLevel === "medium").length,
      low: zones.filter((z) => z.securityLevel === "low").length,
    };
  }, [activeSite?.zones]);

  if (sitesLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-[116px] rounded-xl" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-12">
          <Skeleton className="h-[296px] rounded-xl lg:col-span-8" />
          <Skeleton className="h-[296px] rounded-xl lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (sitesError) {
    return (
      <Empty className="min-h-[360px] border border-neutral-200/90 bg-white">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MapPin />
          </EmptyMedia>
          <EmptyTitle>Unable to load sites</EmptyTitle>
          <EmptyDescription>
            Check your connection or API configuration and try again.
          </EmptyDescription>
        </EmptyHeader>
        <Button variant="outline" size="sm" onClick={retrySites}>
          Retry
        </Button>
      </Empty>
    );
  }

  if (!activeSite || !range) {
    return (
      <Empty className="min-h-[360px] border border-neutral-200/90 bg-white">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MapPin />
          </EmptyMedia>
          <EmptyTitle>No sites available</EmptyTitle>
          <EmptyDescription>
            This account does not have any monitored sites configured yet.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const rangeLabel =
    preset === "today"
      ? "Today (site local)"
      : preset === "24h"
        ? "Last 24 hours"
        : "Last 7 days";
  const comparisonPeriodLabel =
    preset === "today"
      ? "vs yesterday"
      : preset === "24h"
        ? "vs prior 24h"
        : "vs prior 7d";

  const footfallValue =
    footfall.data && Number.isFinite(footfall.data.footfall)
      ? footfall.data.footfall
      : null;
  const footfallCompatible = areComparisonWindowsCompatible(
    footfall.data,
    prevFootfall.data,
    preset,
    effectiveTimeZone,
  );
  const footfallComparison = footfallCompatible
    ? calculateComparison(footfallValue, prevFootfall.data?.footfall)
    : ({ kind: "unavailable" } as const);

  const currentDwellValid =
    dwell.data && dwell.data.dwellRecords > 0
      ? dwell.data.avgDwellMinutes
      : null;
  const prevDwellValid =
    prevDwell.data && prevDwell.data.dwellRecords > 0
      ? prevDwell.data.avgDwellMinutes
      : null;
  const dwellCompatible = areComparisonWindowsCompatible(
    dwell.data,
    prevDwell.data,
    preset,
    effectiveTimeZone,
  );
  const dwellComparison = dwellCompatible
    ? calculateComparison(currentDwellValid, prevDwellValid)
    : ({ kind: "unavailable" } as const);

  const occupancyCompatible = areComparisonWindowsCompatible(
    occupancy.data,
    prevOccupancy.data,
    preset,
    effectiveTimeZone,
  );
  const peakComparison = occupancyCompatible
    ? calculateComparison(peakBucket?.avg, prevPeakBucket?.avg)
    : ({ kind: "unavailable" } as const);

  const refreshFailed = [
    footfall,
    dwell,
    occupancy,
    demographics,
    recentEntries,
    prevFootfall,
    prevDwell,
    prevOccupancy,
  ].some((query) => query.isRefetchError);
  const visibleAlerts = liveAlerts.slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-neutral-950">
            Overview
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            {activeSite.name} · {activeSite.city}, {activeSite.country} ·{" "}
            {rangeLabel}
          </p>
        </div>
      </div>

      {refreshFailed && (
        <p role="status" className="text-xs text-amber-700">
          Some figures could not refresh. Showing the last available data.
        </p>
      )}

      <section
        aria-label="Key metrics"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
      >
        <div className="rounded-xl border border-neutral-200/90 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Live occupancy</span>
            {liveOccupancy !== null ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-medium",
                  isLiveStale
                    ? "bg-amber-50 text-amber-700"
                    : "bg-emerald-50 text-emerald-700",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    isLiveStale ? "bg-amber-500" : "bg-emerald-500",
                  )}
                />
                {isLiveStale ? "Stale" : "Live"}
              </span>
            ) : (
              <Radio aria-hidden className="size-3.5 text-neutral-400" />
            )}
          </div>
          <p className="mt-2.5 text-2xl leading-none font-semibold tracking-tight text-neutral-950 tabular-nums">
            {liveOccupancy !== null
              ? liveOccupancy.siteOccupancy.toLocaleString()
              : "—"}
          </p>
          <p className="mt-2 text-xs text-neutral-500 tabular-nums">
            {liveOccupancy !== null
              ? `Updated ${formatTimeWithSeconds(liveOccupancy.ts, effectiveTimeZone)}`
              : connectionStatus === "connected" ||
                  connectionStatus === "connecting" ||
                  connectionStatus === "reconnecting"
                ? "Awaiting live snapshot"
                : "Live data unavailable"}
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200/90 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Footfall</span>
            <Footprints aria-hidden className="size-3.5 text-neutral-400" />
          </div>
          {footfall.isLoading ? (
            <div className="mt-3 space-y-2">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-3.5 w-32" />
            </div>
          ) : footfall.isLoadingError ? (
            <p className="mt-3 text-xs text-destructive">Failed to load</p>
          ) : (
            <>
              <p className="mt-2.5 text-2xl leading-none font-semibold tracking-tight text-neutral-950 tabular-nums">
                {footfallValue !== null ? footfallValue.toLocaleString() : "—"}
              </p>
              <ComparisonIndicator
                result={footfallComparison}
                loading={prevFootfall.isLoading}
                error={prevFootfall.isLoadingError}
                periodLabel={comparisonPeriodLabel}
              />
              <p className="mt-1 text-[11px] text-neutral-400">
                Recorded entry events
              </p>
            </>
          )}
        </div>

        <div className="rounded-xl border border-neutral-200/90 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Average dwell</span>
            <Clock aria-hidden className="size-3.5 text-neutral-400" />
          </div>
          {dwell.isLoading ? (
            <div className="mt-3 space-y-2">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-3.5 w-36" />
            </div>
          ) : dwell.isLoadingError ? (
            <p className="mt-3 text-xs text-destructive">Failed to load</p>
          ) : (
            <>
              <p className="mt-2.5 text-2xl leading-none font-semibold tracking-tight text-neutral-950 tabular-nums">
                {dwell.data && dwell.data.dwellRecords > 0
                  ? formatDwellMinutes(dwell.data.avgDwellMinutes)
                  : "—"}
              </p>
              <ComparisonIndicator
                result={dwellComparison}
                loading={prevDwell.isLoading}
                error={prevDwell.isLoadingError}
                periodLabel={comparisonPeriodLabel}
                formatDelta={(delta) =>
                  `${delta > 0 ? "+" : ""}${delta.toFixed(1)} min`
                }
              />
              <p className="mt-1 text-[11px] text-neutral-400 tabular-nums">
                {(dwell.data?.dwellRecords ?? 0).toLocaleString()} dwell records
              </p>
            </>
          )}
        </div>

        <div className="rounded-xl border border-neutral-200/90 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Peak hourly avg.</span>
            <Activity aria-hidden className="size-3.5 text-neutral-400" />
          </div>
          {occupancy.isLoading ? (
            <div className="mt-3 space-y-2">
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-3.5 w-28" />
            </div>
          ) : occupancy.isLoadingError ? (
            <p className="mt-3 text-xs text-destructive">Failed to load</p>
          ) : (
            <>
              <p className="mt-2.5 text-2xl leading-none font-semibold tracking-tight text-neutral-950 tabular-nums">
                {peakBucket ? Math.round(peakBucket.avg).toLocaleString() : "—"}
              </p>
              <ComparisonIndicator
                result={peakComparison}
                loading={prevOccupancy.isLoading}
                error={prevOccupancy.isLoadingError}
                periodLabel={comparisonPeriodLabel}
              />
              <p className="mt-1 text-[11px] text-neutral-400 tabular-nums">
                {peakBucket
                  ? `At ${formatHourLabel(peakBucket.utc, peakBucket.local, occupancy.data?.timezone ?? effectiveTimeZone, preset === "7d")}`
                  : "No hourly buckets"}
              </p>
            </>
          )}
        </div>

        <div className="rounded-xl border border-neutral-200/90 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Monitored zones</span>
            <Shield aria-hidden className="size-3.5 text-neutral-400" />
          </div>
          <p className="mt-2.5 text-2xl leading-none font-semibold tracking-tight text-neutral-950 tabular-nums">
            {activeSite.zones.length}
          </p>
          <p className="mt-2 text-xs text-neutral-500 tabular-nums">
            {zoneSummary.high} high · {zoneSummary.medium} medium ·{" "}
            {zoneSummary.low} low
          </p>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <OccupancyChart
            data={occupancy.data}
            loading={occupancy.isLoading}
            error={occupancy.isLoadingError}
            onRetry={() => void occupancy.refetch()}
            timezone={effectiveTimeZone}
            rangeFromUtc={occupancy.data?.fromUtc}
            rangeToUtc={occupancy.data?.toUtc}
          />
        </div>
        <div className="lg:col-span-4">
          <DemographicsPanel
            data={demographics.data}
            loading={demographics.isLoading}
            error={demographics.isLoadingError}
            onRetry={() => void demographics.refetch()}
            timezone={effectiveTimeZone}
            rangeFromUtc={demographics.data?.fromUtc}
            rangeToUtc={demographics.data?.toUtc}
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <section
          id="zones"
          aria-labelledby="zones-heading"
          className="scroll-mt-16 rounded-xl border border-neutral-200/90 bg-white p-4 sm:p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2
                id="zones-heading"
                className="text-sm font-semibold tracking-tight text-neutral-950"
              >
                Site zones
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Security tier configuration for {activeSite.name}
              </p>
            </div>
            <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600 tabular-nums">
              {activeSite.zones.length}
            </span>
          </div>

          {activeSite.zones.length === 0 ? (
            <p className="mt-6 text-center text-xs text-neutral-500">
              No zones defined for this site.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100">
              {activeSite.zones.map((zone) => {
                const liveZone = liveOccupancy?.zones[zone.zoneId];
                return (
                  <div
                    key={zone.zoneId}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-neutral-900">
                        {zone.name}
                      </p>
                      <p className="truncate text-[11px] text-neutral-400">
                        {zone.zoneId}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {liveZone && (
                        <span
                          className={cn(
                            "rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums ring-1",
                            isLiveStale
                              ? "bg-amber-50/80 text-amber-800 ring-amber-600/15"
                              : "bg-accent-50 text-accent-700 ring-accent-600/15",
                          )}
                        >
                          {liveZone.occupancy} {isLiveStale ? "stale" : "live"}
                        </span>
                      )}
                      <span
                        className={cn(
                          "rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ring-1",
                          severityBadgeClass(zone.securityLevel),
                        )}
                      >
                        {zone.securityLevel}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          aria-labelledby="recent-entries-heading"
          className="rounded-xl border border-neutral-200/90 bg-white p-4 sm:p-5 lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2
                id="recent-entries-heading"
                className="text-sm font-semibold tracking-tight text-neutral-950"
              >
                Recent crowd entries
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Latest historical entry-exit sessions and live alerts
              </p>
            </div>
            <Link
              href="/crowd-entries"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-accent-700 transition-colors hover:bg-accent-50 focus-visible:outline-1 focus-visible:outline-ring"
            >
              <span>View all</span>
              <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          </div>

          <div className="mt-3 rounded-lg border border-neutral-200/80 bg-neutral-50/60 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-700">
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    connectionStatus === "connected"
                      ? "bg-emerald-500"
                      : "bg-neutral-400",
                  )}
                />
                <span>Live alerts</span>
              </span>
              <span className="text-[11px] text-neutral-400 tabular-nums">
                {visibleAlerts.length > 0
                  ? `${liveAlerts.length} received`
                  : connectionStatus === "connected"
                    ? "Listening…"
                    : "Stream offline"}
              </span>
            </div>

            {visibleAlerts.length > 0 && (
              <div className="mt-2 divide-y divide-neutral-200/60 border-t border-neutral-200/70 pt-1">
                {visibleAlerts.map((alert) => (
                  <div
                    key={alert.eventId}
                    className="flex items-center justify-between gap-2 py-1.5 text-[11.5px]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase",
                          alert.direction === "entry" ||
                            alert.direction === "zone-entry"
                            ? "bg-accent-50 text-accent-700"
                            : alert.direction === "exit" ||
                                alert.direction === "zone-exit"
                              ? "bg-neutral-200/80 text-neutral-700"
                              : "bg-neutral-100 text-neutral-600",
                        )}
                      >
                        {alert.direction.replaceAll("-", " ")}
                      </span>
                      <span className="truncate font-medium text-neutral-900">
                        {alert.personName ?? "Visitor"}
                      </span>
                      <span className="truncate text-neutral-500">
                        {alert.zoneName}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-medium capitalize ring-1",
                          severityBadgeClass(alert.severity),
                        )}
                      >
                        {alert.severity}
                      </span>
                      <span className="text-neutral-500 tabular-nums">
                        {formatTimeWithSeconds(alert.ts, effectiveTimeZone)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {recentEntries.isLoading ? (
            <div className="mt-4 space-y-2.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full rounded-md" />
              ))}
            </div>
          ) : recentEntries.isLoadingError ? (
            <Empty className="mt-4 min-h-[180px] border border-neutral-200/80">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users />
                </EmptyMedia>
                <EmptyTitle>Entries unavailable</EmptyTitle>
                <EmptyDescription>
                  Unable to load recent entry-exit activity.
                </EmptyDescription>
              </EmptyHeader>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void recentEntries.refetch()}
              >
                Retry
              </Button>
            </Empty>
          ) : (recentEntries.data?.records.length ?? 0) === 0 ? (
            <Empty className="mt-4 min-h-[180px] border border-neutral-200/80">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users />
                </EmptyMedia>
                <EmptyTitle>No entries yet</EmptyTitle>
                <EmptyDescription>
                  No entry-exit records were found in this time range.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-200/80 text-[11px] font-medium text-neutral-500">
                    <th scope="col" className="pb-2 pr-3 font-medium">
                      Visitor
                    </th>
                    <th scope="col" className="pb-2 pr-3 font-medium">
                      Zone
                    </th>
                    <th scope="col" className="pb-2 pr-3 font-medium">
                      Severity
                    </th>
                    <th scope="col" className="pb-2 pr-3 font-medium">
                      Entry
                    </th>
                    <th scope="col" className="pb-2 text-right font-medium">
                      Dwell
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {recentEntries.data?.records.map((entry, idx) => (
                    <tr
                      key={`${entry.personId}-${entry.zoneId}-${entry.entryUtc}-${idx}`}
                      className="hover:bg-neutral-50/80"
                    >
                      <td className="py-2.5 pr-3 font-medium text-neutral-900">
                        {entry.personName}
                      </td>
                      <td className="py-2.5 pr-3 text-neutral-600">
                        {entry.zoneName}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={cn(
                            "inline-flex rounded px-1.5 py-0.5 text-[11px] font-medium capitalize ring-1",
                            severityBadgeClass(entry.severity),
                          )}
                        >
                          {entry.severity}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-neutral-500 tabular-nums">
                        {entry.entryLocal}
                      </td>
                      <td className="py-2.5 text-right text-neutral-700 tabular-nums">
                        {entry.exitUtc === null ? (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">
                            <span className="size-1.5 rounded-full bg-emerald-500" />
                            Active
                          </span>
                        ) : (
                          formatDwellMinutes(entry.dwellMinutes)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
