"use client";

import { BarChart3 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import type { Demographics } from "@/features/analytics/types";
import { formatHourLabel } from "./date-range";

interface DemographicsPanelProps {
  data?: Demographics;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  timezone?: string;
}

export function DemographicsPanel({
  data,
  loading,
  error,
  onRetry,
  timezone,
}: DemographicsPanelProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const buckets = useMemo(() => data?.buckets ?? [], [data?.buckets]);
  const chartZone = data?.timezone ?? timezone;

  const { totalMale, totalFemale, malePct, femalePct, maxBucket } =
    useMemo(() => {
      let male = 0;
      let female = 0;
      let peak = 1;
      for (const b of buckets) {
        male += b.male;
        female += b.female;
        peak = Math.max(peak, b.male + b.female);
      }
      const total = male + female;
      return {
        totalMale: male,
        totalFemale: female,
        malePct: total > 0 ? Math.round((male / total) * 100) : 0,
        femalePct: total > 0 ? Math.round((female / total) * 100) : 0,
        maxBucket: peak,
      };
    }, [buckets]);

  const hovered = hoverIdx !== null ? buckets[hoverIdx] : undefined;

  return (
    <section
      id="demographics"
      aria-labelledby="demographics-heading"
      className="flex scroll-mt-16 flex-col justify-between rounded-xl border border-neutral-200/90 bg-white p-4 sm:p-5"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2
              id="demographics-heading"
              className="text-sm font-semibold tracking-tight text-neutral-950"
            >
              Demographics
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Hourly presence counts by bucket
            </p>
          </div>
          {hovered && (
            <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700 tabular-nums">
              {formatHourLabel(hovered.utc, hovered.local, chartZone)}
            </span>
          )}
        </div>

        {loading ? (
          <div className="mt-5 space-y-4">
            <Skeleton className="h-2.5 w-full rounded-full" />
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
            </div>
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        ) : error ? (
          <Empty className="mt-4 min-h-[200px] border border-neutral-200/80">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BarChart3 />
              </EmptyMedia>
              <EmptyTitle>Demographics unavailable</EmptyTitle>
              <EmptyDescription>
                Unable to load hourly demographic counts.
              </EmptyDescription>
            </EmptyHeader>
            <Button variant="outline" size="sm" onClick={onRetry}>
              Retry
            </Button>
          </Empty>
        ) : buckets.length === 0 ? (
          <Empty className="mt-4 min-h-[200px] border border-neutral-200/80">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BarChart3 />
              </EmptyMedia>
              <EmptyTitle>No demographics data</EmptyTitle>
              <EmptyDescription>
                No hourly demographic counts were recorded in this window.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-neutral-100">
              <div
                style={{ width: `${malePct}%` }}
                className="bg-accent-600 transition-all duration-200"
              />
              <div
                style={{ width: `${femalePct}%` }}
                className="bg-teal-500 transition-all duration-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-neutral-200/80 bg-neutral-50/60 px-3 py-2">
                <div className="flex items-center gap-1.5 text-xs text-neutral-600">
                  <span className="size-2 rounded-full bg-accent-600" />
                  <span>Male</span>
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="text-base font-semibold tracking-tight text-neutral-950 tabular-nums">
                    {(hovered ? hovered.male : totalMale).toLocaleString()}
                  </span>
                  <span className="text-[11px] font-medium text-neutral-500 tabular-nums">
                    {malePct}%
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-neutral-200/80 bg-neutral-50/60 px-3 py-2">
                <div className="flex items-center gap-1.5 text-xs text-neutral-600">
                  <span className="size-2 rounded-full bg-teal-500" />
                  <span>Female</span>
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="text-base font-semibold tracking-tight text-neutral-950 tabular-nums">
                    {(hovered ? hovered.female : totalFemale).toLocaleString()}
                  </span>
                  <span className="text-[11px] font-medium text-neutral-500 tabular-nums">
                    {femalePct}%
                  </span>
                </div>
              </div>
            </div>

            <div>
              <div
                className="flex h-24 items-end gap-1 pt-2"
                onMouseLeave={() => setHoverIdx(null)}
              >
                {buckets.slice(-18).map((bucket, idx, sliced) => {
                  const originalIdx = buckets.length - sliced.length + idx;
                  const total = bucket.male + bucket.female;
                  const heightPct = Math.max(
                    Math.round((total / maxBucket) * 100),
                    4,
                  );
                  const femaleShare =
                    total > 0 ? (bucket.female / total) * 100 : 0;
                  const isHovered = hoverIdx === originalIdx;

                  return (
                    <button
                      key={bucket.utc}
                      type="button"
                      onMouseEnter={() => setHoverIdx(originalIdx)}
                      onFocus={() => setHoverIdx(originalIdx)}
                      onBlur={() => setHoverIdx(null)}
                      aria-label={`${formatHourLabel(bucket.utc, bucket.local, chartZone)}: ${bucket.male} male, ${bucket.female} female`}
                      className="group flex h-full flex-1 items-end rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                      <span
                        style={{ height: `${heightPct}%` }}
                        className={`flex w-full flex-col overflow-hidden rounded-[3px] transition-opacity ${
                          hoverIdx !== null && !isHovered
                            ? "opacity-45"
                            : "opacity-100"
                        }`}
                      >
                        <span
                          style={{ height: `${femaleShare}%` }}
                          className="w-full bg-teal-500"
                        />
                        <span className="w-full flex-1 bg-accent-600" />
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-neutral-400">
                Hover or focus bars to inspect hourly counts
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
