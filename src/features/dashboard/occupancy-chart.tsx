"use client";

import { Activity } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import type { Occupancy } from "@/features/analytics/types";
import {
  normalizeOccupancyBuckets,
  splitOccupancySegments,
} from "./analytics-transforms";
import { formatBucketDateTime, formatHourLabel } from "./date-range";

interface OccupancyChartProps {
  data?: Occupancy;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  timezone?: string;
  rangeFromUtc?: number;
  rangeToUtc?: number;
}

function buildSmoothPath(points: { x: number; y: number }[]) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = ((prev.x + curr.x) / 2).toFixed(1);
    d += ` C ${midX} ${prev.y.toFixed(1)}, ${midX} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return d;
}

export function OccupancyChart({
  data,
  loading,
  error,
  onRetry,
  timezone,
  rangeFromUtc,
  rangeToUtc,
}: OccupancyChartProps) {
  const gradientId = useId();
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const buckets = useMemo(
    () => normalizeOccupancyBuckets(data?.buckets),
    [data?.buckets],
  );
  const chartZone = data?.timezone ?? timezone;

  const {
    points,
    segments,
    maxVal,
    avgVal,
    peakIndex,
    xTicks,
    isMultiDay,
    hasGaps,
  } = useMemo(() => {
    if (buckets.length === 0) {
      return {
        points: [],
        segments: [],
        maxVal: 0,
        avgVal: 0,
        peakIndex: -1,
        xTicks: [],
        isMultiDay: false,
        hasGaps: false,
      };
    }

    const rawMax = Math.max(...buckets.map((b) => b.avg), 1);
    const niceMax = Math.max(Math.ceil(rawMax * 1.15), 4);
    const sum = buckets.reduce((acc, b) => acc + b.avg, 0);

    let bestIdx = 0;
    for (let i = 1; i < buckets.length; i++) {
      if (buckets[i].avg > buckets[bestIdx].avg) bestIdx = i;
    }

    const firstUtc = buckets[0].utc;
    const lastUtc = buckets[buckets.length - 1].utc;
    const spanStart =
      rangeFromUtc !== undefined && Number.isFinite(rangeFromUtc)
        ? Math.min(rangeFromUtc, firstUtc)
        : firstUtc;
    const spanEnd =
      rangeToUtc !== undefined && Number.isFinite(rangeToUtc)
        ? Math.max(rangeToUtc, lastUtc)
        : lastUtc;
    const spanMs = Math.max(spanEnd - spanStart, 1);

    const width = 680;
    const height = 180;
    const padLeft = 40;
    const padRight = 12;
    const padTop = 14;
    const padBottom = 10;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const pts = buckets.map((bucket) => {
      const ratioX =
        buckets.length === 1 ? 0.5 : (bucket.utc - spanStart) / spanMs;
      const ratioY = bucket.avg / niceMax;
      return {
        utc: bucket.utc,
        x: padLeft + ratioX * plotW,
        y: padTop + (1 - ratioY) * plotH,
        bucket,
      };
    });

    const segs = splitOccupancySegments(pts);
    const multiDay = spanMs > 86_400_000;

    const tickCount = Math.min(5, Math.max(2, buckets.length));
    const ticks: { utc: number; label: string }[] = [];
    for (let i = 0; i < tickCount; i++) {
      const ts = spanStart + (i / (tickCount - 1)) * spanMs;
      ticks.push({
        utc: ts,
        label: formatHourLabel(ts, "", chartZone, multiDay),
      });
    }

    return {
      points: pts,
      segments: segs,
      maxVal: niceMax,
      avgVal: sum / buckets.length,
      peakIndex: bestIdx,
      xTicks: ticks,
      isMultiDay: multiDay,
      hasGaps: segs.length > 1,
    };
  }, [buckets, rangeFromUtc, rangeToUtc, chartZone]);

  const activeIndex =
    hoverIndex !== null && hoverIndex < points.length ? hoverIndex : peakIndex;
  const activePoint = activeIndex >= 0 ? points[activeIndex] : undefined;

  return (
    <section
      id="occupancy"
      aria-labelledby="occupancy-heading"
      className="scroll-mt-16 rounded-xl border border-neutral-200/90 bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="occupancy-heading"
            className="text-sm font-semibold tracking-tight text-neutral-950"
          >
            Hourly occupancy
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Historical hourly average presence
            {chartZone ? ` · ${chartZone}` : ""}
            {hasGaps ? " · gaps indicate missing hours" : ""}
          </p>
        </div>

        {activePoint && !loading && !error && (
          <div className="flex items-center gap-3 rounded-lg border border-neutral-200/80 bg-neutral-50/70 px-2.5 py-1 text-xs">
            <span className="text-neutral-500">
              {hoverIndex !== null ? "Selected" : "Peak avg"}:{" "}
              <span className="font-medium text-neutral-800 tabular-nums">
                {formatBucketDateTime(
                  activePoint.bucket.utc,
                  activePoint.bucket.local,
                  chartZone,
                )}
              </span>
            </span>
            <span className="h-3 w-px bg-neutral-200" />
            <span className="font-semibold text-neutral-950 tabular-nums">
              {activePoint.bucket.avg.toFixed(1)} avg
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="mt-5 space-y-3">
          <Skeleton className="h-[180px] w-full rounded-lg" />
          <div className="flex justify-between">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-3 w-12" />
          </div>
        </div>
      ) : error ? (
        <Empty className="mt-4 min-h-[200px] border border-neutral-200/80">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Activity />
            </EmptyMedia>
            <EmptyTitle>Occupancy unavailable</EmptyTitle>
            <EmptyDescription>
              Unable to load hourly occupancy buckets for this range.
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
              <Activity />
            </EmptyMedia>
            <EmptyTitle>No occupancy data</EmptyTitle>
            <EmptyDescription>
              No hourly presence buckets were recorded in the selected window.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="mt-4">
          <div className="relative">
            <svg
              viewBox="0 0 680 180"
              role="img"
              aria-label={`Hourly occupancy chart with ${buckets.length} buckets and overall average ${Math.round(avgVal)} people`}
              className="h-[196px] w-full select-none"
              onPointerLeave={() => setHoverIndex(null)}
              onPointerMove={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                const xSvg = ((event.clientX - rect.left) / rect.width) * 680;
                let nearest = 0;
                let bestDist = Infinity;
                for (let i = 0; i < points.length; i++) {
                  const dist = Math.abs(points[i].x - xSvg);
                  if (dist < bestDist) {
                    bestDist = dist;
                    nearest = i;
                  }
                }
                setHoverIndex(nearest);
              }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#155dfc" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#155dfc" stopOpacity="0" />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map((fraction) => {
                const y = 14 + (1 - fraction) * 156;
                const labelVal = Math.round(maxVal * fraction);
                return (
                  <g key={fraction}>
                    <line
                      x1="40"
                      y1={y}
                      x2="668"
                      y2={y}
                      stroke={fraction === 0 ? "#e5e5e5" : "#efefef"}
                      strokeDasharray={fraction === 0 ? undefined : "3 3"}
                    />
                    <text
                      x="32"
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-neutral-400 text-[10px] tabular-nums"
                    >
                      {labelVal}
                    </text>
                  </g>
                );
              })}

              {segments.map((segment, segIdx) => {
                if (segment.length === 1) {
                  return (
                    <circle
                      key={segIdx}
                      cx={segment[0].x}
                      cy={segment[0].y}
                      r="3"
                      fill="#155dfc"
                    />
                  );
                }
                const linePath = buildSmoothPath(segment);
                const bottomY = 170;
                const areaPath = `${linePath} L ${segment[segment.length - 1].x.toFixed(1)} ${bottomY} L ${segment[0].x.toFixed(1)} ${bottomY} Z`;
                return (
                  <g key={segIdx}>
                    <path d={areaPath} fill={`url(#${gradientId})`} />
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#155dfc"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}

              {activePoint && (
                <g>
                  <line
                    x1={activePoint.x}
                    y1="14"
                    x2={activePoint.x}
                    y2="170"
                    stroke="#93c5fd"
                    strokeDasharray="2 3"
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r="4"
                    fill="#ffffff"
                    stroke="#155dfc"
                    strokeWidth="2"
                  />
                </g>
              )}
            </svg>
          </div>

          <div className="mt-1.5 flex items-center justify-between pl-10 pr-2 text-[11px] text-neutral-400 tabular-nums">
            {xTicks.map((tick, idx) => (
              <span key={`${tick.utc}-${idx}`}>{tick.label}</span>
            ))}
          </div>
          {isMultiDay && (
            <p className="mt-1 pl-10 text-[10.5px] text-neutral-400">
              Timestamps displayed in {chartZone ?? "site timezone"}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
