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
import {
  computeDemographicSummary,
  normalizeDemographicBuckets,
} from "./analytics-transforms";
import { formatBucketDateTime, formatHourLabel } from "./date-range";

interface DemographicsPanelProps {
  data?: Demographics;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  timezone?: string;
  rangeFromUtc?: number;
  rangeToUtc?: number;
}

export function DemographicsPanel({
  data,
  loading,
  error,
  onRetry,
  timezone,
  rangeFromUtc,
  rangeToUtc,
}: DemographicsPanelProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const buckets = useMemo(
    () => normalizeDemographicBuckets(data?.buckets),
    [data?.buckets],
  );
  const chartZone = data?.timezone ?? timezone;

  const { summary, maxBucket, spanStart, spanMs, isMultiDay } = useMemo(() => {
    const agg = computeDemographicSummary(buckets);
    let peak = 1;
    for (const b of buckets) {
      peak = Math.max(peak, b.male + b.female);
    }

    const firstUtc = buckets[0]?.utc ?? 0;
    const lastUtc = buckets[buckets.length - 1]?.utc ?? 0;
    const start =
      rangeFromUtc !== undefined && Number.isFinite(rangeFromUtc)
        ? Math.min(rangeFromUtc, firstUtc)
        : firstUtc;
    const end =
      rangeToUtc !== undefined && Number.isFinite(rangeToUtc)
        ? Math.max(rangeToUtc, lastUtc)
        : lastUtc;
    const span = Math.max(end - start, 1);

    return {
      summary: agg,
      maxBucket: peak,
      spanStart: start,
      spanMs: span,
      isMultiDay: span > 86_400_000,
    };
  }, [buckets, rangeFromUtc, rangeToUtc]);

  const hovered =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < buckets.length
      ? buckets[hoverIdx]
      : undefined;

  const activeStats = useMemo(() => {
    if (!hovered) return summary;
    return computeDemographicSummary([hovered]);
  }, [hovered, summary]);

  const donutRadius = 30;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const maleArc = (activeStats.malePct / 100) * donutCircumference;
  const femaleArc = (activeStats.femalePct / 100) * donutCircumference;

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
              {hovered
                ? "Selected hour average presence"
                : "Mean hourly presence by gender"}
            </p>
          </div>
          {hovered && (
            <span className="shrink-0 rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700 tabular-nums">
              {formatBucketDateTime(hovered.utc, hovered.local, chartZone)}
            </span>
          )}
        </div>

        {loading ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-4">
              <Skeleton className="size-[76px] shrink-0 rounded-full" />
              <div className="grid flex-1 grid-cols-2 gap-2.5">
                <Skeleton className="h-14 w-full rounded-lg" />
                <Skeleton className="h-14 w-full rounded-lg" />
              </div>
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
            <div className="flex items-center gap-3.5">
              <div className="relative flex size-[76px] shrink-0 items-center justify-center">
                <svg
                  viewBox="0 0 76 76"
                  role="img"
                  aria-label={`Gender split donut chart: ${activeStats.malePct}% male, ${activeStats.femalePct}% female`}
                  className="size-[76px] -rotate-90"
                >
                  <circle
                    cx="38"
                    cy="38"
                    r={donutRadius}
                    fill="none"
                    stroke="#f1f5f9"
                    strokeWidth="9"
                  />
                  {activeStats.totalValue > 0 && (
                    <>
                      <circle
                        cx="38"
                        cy="38"
                        r={donutRadius}
                        fill="none"
                        stroke="#155dfc"
                        strokeWidth="9"
                        strokeDasharray={`${maleArc} ${donutCircumference}`}
                        strokeDashoffset="0"
                      />
                      <circle
                        cx="38"
                        cy="38"
                        r={donutRadius}
                        fill="none"
                        stroke="#14b8a6"
                        strokeWidth="9"
                        strokeDasharray={`${femaleArc} ${donutCircumference}`}
                        strokeDashoffset={-maleArc}
                      />
                    </>
                  )}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] leading-none font-semibold text-neutral-950 tabular-nums">
                    {activeStats.totalValue > 0
                      ? `${Math.round(activeStats.malePct)}%`
                      : "—"}
                  </span>
                  <span className="mt-0.5 text-[9.5px] leading-none text-neutral-400">
                    Male
                  </span>
                </div>
              </div>

              <div className="grid flex-1 grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-neutral-200/80 bg-neutral-50/60 px-2.5 py-2">
                  <div className="flex items-center gap-1.5 text-[11.5px] text-neutral-600">
                    <span className="size-2 rounded-full bg-accent-600" />
                    <span>Male</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-1">
                    <span className="text-sm font-semibold tracking-tight text-neutral-950 tabular-nums">
                      {activeStats.maleValue.toFixed(1)}
                    </span>
                    <span className="text-[11px] font-medium text-neutral-500 tabular-nums">
                      {activeStats.malePct}%
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-neutral-200/80 bg-neutral-50/60 px-2.5 py-2">
                  <div className="flex items-center gap-1.5 text-[11.5px] text-neutral-600">
                    <span className="size-2 rounded-full bg-teal-500" />
                    <span>Female</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-1">
                    <span className="text-sm font-semibold tracking-tight text-neutral-950 tabular-nums">
                      {activeStats.femaleValue.toFixed(1)}
                    </span>
                    <span className="text-[11px] font-medium text-neutral-500 tabular-nums">
                      {activeStats.femalePct}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <svg
                viewBox="0 0 340 88"
                role="img"
                aria-label={`Hourly demographic trend across ${buckets.length} buckets`}
                className="h-24 w-full select-none"
                onPointerLeave={() => setHoverIdx(null)}
                onPointerMove={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  const xSvg = ((event.clientX - rect.left) / rect.width) * 340;
                  let nearest = 0;
                  let bestDist = Infinity;
                  for (let i = 0; i < buckets.length; i++) {
                    const ratioX =
                      buckets.length === 1
                        ? 0.5
                        : (buckets[i].utc - spanStart) / spanMs;
                    const cx = 6 + ratioX * 328;
                    const dist = Math.abs(cx - xSvg);
                    if (dist < bestDist) {
                      bestDist = dist;
                      nearest = i;
                    }
                  }
                  setHoverIdx(nearest);
                }}
              >
                <line x1="0" y1="86" x2="340" y2="86" stroke="#ececec" />
                {buckets.map((bucket, idx) => {
                  const ratioX =
                    buckets.length === 1
                      ? 0.5
                      : (bucket.utc - spanStart) / spanMs;
                  const slotW = Math.max(
                    Math.min(328 / Math.max(buckets.length, 12) - 1.5, 16),
                    1.5,
                  );
                  const x = 6 + ratioX * (328 - slotW);
                  const total = bucket.male + bucket.female;
                  const totalH = Math.max(
                    (total / maxBucket) * 80,
                    total > 0 ? 3 : 0,
                  );
                  const femaleH =
                    total > 0 ? (bucket.female / total) * totalH : 0;
                  const maleH = totalH - femaleH;
                  const yFemale = 86 - totalH;
                  const yMale = 86 - maleH;
                  const dim = hoverIdx !== null && hoverIdx !== idx;

                  return (
                    <g key={bucket.utc} opacity={dim ? 0.4 : 1}>
                      {femaleH > 0 && (
                        <rect
                          x={x}
                          y={yFemale}
                          width={slotW}
                          height={femaleH}
                          rx="1"
                          fill="#14b8a6"
                        />
                      )}
                      {maleH > 0 && (
                        <rect
                          x={x}
                          y={yMale}
                          width={slotW}
                          height={maleH}
                          rx="1"
                          fill="#155dfc"
                        />
                      )}
                    </g>
                  );
                })}
              </svg>
              <div className="mt-1 flex items-center justify-between text-[11px] text-neutral-400 tabular-nums">
                <span>
                  {formatHourLabel(
                    buckets[0].utc,
                    buckets[0].local,
                    chartZone,
                    isMultiDay,
                  )}
                </span>
                <span>
                  {buckets.length} {buckets.length === 1 ? "hour" : "hours"}
                </span>
                <span>
                  {formatHourLabel(
                    buckets[buckets.length - 1].utc,
                    buckets[buckets.length - 1].local,
                    chartZone,
                    isMultiDay,
                  )}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
