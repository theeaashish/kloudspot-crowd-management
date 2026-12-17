"use client";

import {
  Activity,
  ArrowRight,
  Clock,
  Footprints,
  MapPin,
  Shield,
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
import { useDashboard } from "./dashboard-context";
import { formatDwellMinutes, formatHourLabel } from "./date-range";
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

export function OverviewView() {
  const { activeSite, sitesLoading, sitesError, retrySites, range, preset } =
    useDashboard();

  const fallbackRange = range ?? { siteId: "", fromUtc: 0, toUtc: 0 };
  const footfall = useFootfall(fallbackRange);
  const dwell = useAverageDwellTime(fallbackRange);
  const occupancy = useOccupancy(fallbackRange);
  const demographics = useDemographics(fallbackRange);
  const recentEntries = useCrowdEntries({
    ...fallbackRange,
    pageNumber: 1,
    pageSize: 6,
  });

  const peakBucket = useMemo(() => {
    const buckets = occupancy.data?.buckets ?? [];
    if (buckets.length === 0) return null;
    return buckets.reduce((best, cur) => (cur.avg > best.avg ? cur : best));
  }, [occupancy.data?.buckets]);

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
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[104px] rounded-xl" />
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

      <section
        aria-label="Key metrics"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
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
          ) : footfall.isError ? (
            <p className="mt-3 text-xs text-destructive">Failed to load</p>
          ) : (
            <>
              <p className="mt-2.5 text-2xl leading-none font-semibold tracking-tight text-neutral-950 tabular-nums">
                {(footfall.data?.footfall ?? 0).toLocaleString()}
              </p>
              <p className="mt-2 text-xs text-neutral-500">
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
          ) : dwell.isError ? (
            <p className="mt-3 text-xs text-destructive">Failed to load</p>
          ) : (
            <>
              <p className="mt-2.5 text-2xl leading-none font-semibold tracking-tight text-neutral-950 tabular-nums">
                {formatDwellMinutes(dwell.data?.avgDwellMinutes ?? 0)}
              </p>
              <p className="mt-2 text-xs text-neutral-500 tabular-nums">
                {(dwell.data?.dwellRecords ?? 0).toLocaleString()} dwell records
              </p>
            </>
          )}
        </div>

        <div className="rounded-xl border border-neutral-200/90 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Peak occupancy</span>
            <Activity aria-hidden className="size-3.5 text-neutral-400" />
          </div>
          {occupancy.isLoading ? (
            <div className="mt-3 space-y-2">
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-3.5 w-28" />
            </div>
          ) : occupancy.isError ? (
            <p className="mt-3 text-xs text-destructive">Failed to load</p>
          ) : (
            <>
              <p className="mt-2.5 text-2xl leading-none font-semibold tracking-tight text-neutral-950 tabular-nums">
                {peakBucket ? Math.round(peakBucket.avg).toLocaleString() : "0"}
              </p>
              <p className="mt-2 text-xs text-neutral-500 tabular-nums">
                {peakBucket
                  ? `Peak hour at ${formatHourLabel(peakBucket.utc, peakBucket.local, occupancy.data?.timezone ?? activeSite.timezone)}`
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
            error={occupancy.isError}
            onRetry={() => void occupancy.refetch()}
            timezone={activeSite.timezone}
          />
        </div>
        <div className="lg:col-span-4">
          <DemographicsPanel
            data={demographics.data}
            loading={demographics.isLoading}
            error={demographics.isError}
            onRetry={() => void demographics.refetch()}
            timezone={activeSite.timezone}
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
              {activeSite.zones.map((zone) => (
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
                  <span
                    className={cn(
                      "shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ring-1",
                      severityBadgeClass(zone.securityLevel),
                    )}
                  >
                    {zone.securityLevel}
                  </span>
                </div>
              ))}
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
                Latest entry and exit records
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

          {recentEntries.isLoading ? (
            <div className="mt-4 space-y-2.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full rounded-md" />
              ))}
            </div>
          ) : recentEntries.isError ? (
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
                      key={`${entry.personId}-${entry.entryUtc}-${idx}`}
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
                        {entry.dwellMinutes === null ? (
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
