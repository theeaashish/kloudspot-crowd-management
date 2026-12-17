import type { Demographics, Occupancy } from "@/features/analytics/types";

export type OccupancyBucket = Occupancy["buckets"][number];
export type DemographicBucket = Demographics["buckets"][number];

const DEFAULT_MAX_GAP_MS = 5_400_000; // 1.5 hours

export function normalizeOccupancyBuckets(
  rawBuckets: OccupancyBucket[] | undefined,
): OccupancyBucket[] {
  if (!rawBuckets || rawBuckets.length === 0) return [];

  const byUtc = new Map<number, OccupancyBucket>();
  for (const bucket of rawBuckets) {
    if (
      !bucket ||
      !Number.isFinite(bucket.utc) ||
      !Number.isFinite(bucket.avg) ||
      bucket.avg < 0
    ) {
      continue;
    }
    byUtc.set(bucket.utc, bucket);
  }

  return Array.from(byUtc.values()).sort((a, b) => a.utc - b.utc);
}

export function splitOccupancySegments<T extends { utc: number }>(
  buckets: T[],
  maxGapMs = DEFAULT_MAX_GAP_MS,
): T[][] {
  if (buckets.length === 0) return [];
  const segments: T[][] = [[buckets[0]]];
  for (let i = 1; i < buckets.length; i++) {
    const prev = buckets[i - 1];
    const curr = buckets[i];
    if (curr.utc - prev.utc > maxGapMs) {
      segments.push([curr]);
    } else {
      segments[segments.length - 1].push(curr);
    }
  }
  return segments;
}

export function normalizeDemographicBuckets(
  rawBuckets: DemographicBucket[] | undefined,
): DemographicBucket[] {
  if (!rawBuckets || rawBuckets.length === 0) return [];

  const byUtc = new Map<number, DemographicBucket>();
  for (const bucket of rawBuckets) {
    if (
      !bucket ||
      !Number.isFinite(bucket.utc) ||
      !Number.isFinite(bucket.male) ||
      !Number.isFinite(bucket.female) ||
      bucket.male < 0 ||
      bucket.female < 0
    ) {
      continue;
    }
    byUtc.set(bucket.utc, bucket);
  }

  return Array.from(byUtc.values()).sort((a, b) => a.utc - b.utc);
}

export interface DemographicSummary {
  bucketCount: number;
  maleValue: number;
  femaleValue: number;
  totalValue: number;
  malePct: number;
  femalePct: number;
}

export function computeDemographicSummary(
  buckets: DemographicBucket[],
): DemographicSummary {
  if (buckets.length === 0) {
    return {
      bucketCount: 0,
      maleValue: 0,
      femaleValue: 0,
      totalValue: 0,
      malePct: 0,
      femalePct: 0,
    };
  }

  let maleSum = 0;
  let femaleSum = 0;
  for (const b of buckets) {
    maleSum += b.male;
    femaleSum += b.female;
  }

  const count = buckets.length;
  const maleAvg = maleSum / count;
  const femaleAvg = femaleSum / count;
  const totalSum = maleSum + femaleSum;

  const malePct =
    totalSum > 0 ? Math.round((maleSum / totalSum) * 1000) / 10 : 0;
  const femalePct = totalSum > 0 ? Math.round((100 - malePct) * 10) / 10 : 0;

  return {
    bucketCount: count,
    maleValue: maleAvg,
    femaleValue: femaleAvg,
    totalValue: maleAvg + femaleAvg,
    malePct,
    femalePct,
  };
}
