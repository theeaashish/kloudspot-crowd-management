import { expect, test } from "bun:test";
import {
  computeDemographicSummary,
  normalizeDemographicBuckets,
  normalizeOccupancyBuckets,
  splitOccupancySegments,
} from "@/features/dashboard/analytics-transforms";
import {
  areComparisonWindowsCompatible,
  calculateComparison,
  formatDwellMinutes,
  getSiteDateRanges,
  getZonedParts,
  isValidAnalyticsRange,
  isValidTimeZone,
  zonedWallClockToUtc,
} from "@/features/dashboard/date-range";

test("isValidAnalyticsRange validates siteId and finite ordered timestamps", () => {
  expect(isValidAnalyticsRange(null)).toBe(false);
  expect(isValidAnalyticsRange(undefined)).toBe(false);
  expect(isValidAnalyticsRange({ siteId: "", fromUtc: 100, toUtc: 200 })).toBe(
    false,
  );
  expect(
    isValidAnalyticsRange({ siteId: "s1", fromUtc: 200, toUtc: 200 }),
  ).toBe(false);
  expect(
    isValidAnalyticsRange({ siteId: "s1", fromUtc: 300, toUtc: 200 }),
  ).toBe(false);
  expect(
    isValidAnalyticsRange({ siteId: "s1", fromUtc: Number.NaN, toUtc: 200 }),
  ).toBe(false);
  expect(
    isValidAnalyticsRange({ siteId: "s1", fromUtc: 100, toUtc: 200 }),
  ).toBe(true);
});

test("site-local today and comparison ranges handle timezones, month boundaries, and DST", () => {
  // 2026-03-01 01:30:00 UTC => 2026-03-01 07:00:00 in Asia/Kolkata (+05:30)
  const anchorKolkata = Date.UTC(2026, 2, 1, 1, 30, 0);
  const kolkata = getSiteDateRanges(
    "site-blr",
    "Asia/Kolkata",
    "today",
    anchorKolkata,
  );
  expect(kolkata?.timeZoneValid).toBe(true);
  // Midnight IST on 2026-03-01 is 2026-02-28 18:30:00 UTC
  expect(kolkata?.current.fromUtc).toBe(Date.UTC(2026, 1, 28, 18, 30, 0));
  expect(kolkata?.current.toUtc).toBe(anchorKolkata);
  // Previous equivalent period: 2026-02-28 00:00 IST to 07:00 IST
  expect(kolkata?.previous.fromUtc).toBe(Date.UTC(2026, 1, 27, 18, 30, 0));
  expect(kolkata?.previous.toUtc).toBe(Date.UTC(2026, 1, 28, 1, 30, 0));

  // DST spring-forward in America/Los_Angeles: 2026-03-08 10:00 PST/PDT
  // 2026-03-08 18:00:00 UTC = 11:00 PDT (UTC-7), whereas 2026-03-07 11:00 PST was 19:00 UTC (UTC-8)
  const dstSpring = Date.UTC(2026, 2, 8, 18, 0, 0);
  const laSpring = getSiteDateRanges(
    "site-sfo",
    "America/Los_Angeles",
    "today",
    dstSpring,
  );
  expect(laSpring?.current.fromUtc).toBe(Date.UTC(2026, 2, 8, 8, 0, 0)); // 00:00 PST (UTC-8)
  expect(laSpring?.previous.fromUtc).toBe(Date.UTC(2026, 2, 7, 8, 0, 0));
  expect(laSpring?.previous.toUtc).toBe(Date.UTC(2026, 2, 7, 19, 0, 0)); // 11:00 PST on Mar 7

  // Invalid timezone is flagged explicitly rather than silently treated as valid
  expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  const invalidTz = getSiteDateRanges(
    "site-bad",
    "Mars/Olympus",
    "24h",
    dstSpring,
  );
  expect(invalidTz?.timeZoneValid).toBe(false);
  expect(invalidTz?.effectiveTimeZone).toBe("UTC");
  expect(invalidTz?.previous.toUtc).toBe(invalidTz?.current.fromUtc);
});

test("today handles midnight without requesting future bounds and checks DST ambiguous/nonexistent times", () => {
  // Exact midnight in Asia/Kolkata: 2026-03-02 00:00:00.000 IST (2026-03-01 18:30:00.000Z)
  const exactMidnight = Date.UTC(2026, 2, 1, 18, 30, 0);
  const atMidnight = getSiteDateRanges(
    "site-blr",
    "Asia/Kolkata",
    "today",
    exactMidnight,
  );
  expect(atMidnight?.current.toUtc).toBeLessThanOrEqual(exactMidnight);
  expect(atMidnight?.current.fromUtc).toBeLessThan(
    atMidnight?.current.toUtc ?? 0,
  );
  expect(atMidnight?.previous.toUtc).toBeLessThanOrEqual(
    atMidnight?.current.fromUtc ?? 0,
  );

  // 5 seconds past midnight must never clamp to +60s in the future
  const fiveSecAfterMidnight = exactMidnight + 5_000;
  const earlyDay = getSiteDateRanges(
    "site-blr",
    "Asia/Kolkata",
    "today",
    fiveSecAfterMidnight,
  );
  expect(earlyDay?.current.fromUtc).toBe(exactMidnight);
  expect(earlyDay?.current.toUtc).toBe(fiveSecAfterMidnight);
  expect(earlyDay?.previous.toUtc).toBe(
    Date.UTC(2026, 1, 28, 18, 30, 0) + 5_000,
  );

  // Nonexistent local time during spring-forward advances cleanly across negative and positive offsets
  const laNonexistent = zonedWallClockToUtc(
    2026,
    3,
    8,
    2,
    30,
    0,
    "America/Los_Angeles",
  );
  expect(getZonedParts(laNonexistent, "America/Los_Angeles")).toMatchObject({
    year: 2026,
    month: 3,
    day: 8,
    hour: 3,
    minute: 30,
  });

  // Midnight spring-forward in America/Havana must stay on 2026-03-08 (01:00 CDT), never 2026-03-07
  const havanaMidnight = zonedWallClockToUtc(
    2026,
    3,
    8,
    0,
    0,
    0,
    "America/Havana",
  );
  expect(getZonedParts(havanaMidnight, "America/Havana")).toMatchObject({
    year: 2026,
    month: 3,
    day: 8,
    hour: 1,
    minute: 0,
  });

  // Ambiguous fall-back time resolves deterministically to the earlier occurrence in UTC- and UTC+
  const laAmbiguous = zonedWallClockToUtc(
    2026,
    11,
    1,
    1,
    30,
    0,
    "America/Los_Angeles",
  );
  expect(laAmbiguous).toBe(Date.UTC(2026, 10, 1, 8, 30, 0));

  const sydneyAmbiguous = zonedWallClockToUtc(
    2026,
    4,
    5,
    2,
    30,
    0,
    "Australia/Sydney",
  );
  expect(sydneyAmbiguous).toBe(Date.UTC(2026, 3, 4, 15, 30, 0));
});

test("areComparisonWindowsCompatible rejects drifted, mismatched, or overlapping comparison bounds", () => {
  const anchor = Date.UTC(2026, 2, 8, 18, 0, 0);
  const dstRanges = getSiteDateRanges(
    "site-sfo",
    "America/Los_Angeles",
    "today",
    anchor,
  );
  expect(dstRanges).not.toBeNull();
  if (!dstRanges) return;

  expect(
    areComparisonWindowsCompatible(
      dstRanges.current,
      dstRanges.previous,
      "today",
      "America/Los_Angeles",
    ),
  ).toBe(true);

  // Different site rejected
  expect(
    areComparisonWindowsCompatible(
      dstRanges.current,
      { ...dstRanges.previous, siteId: "site-other" },
      "today",
      "America/Los_Angeles",
    ),
  ).toBe(false);

  // Drifted previous window (> 5 min) rejected
  expect(
    areComparisonWindowsCompatible(
      dstRanges.current,
      {
        ...dstRanges.previous,
        toUtc: dstRanges.previous.toUtc - 10 * 60_000,
      },
      "today",
      "America/Los_Angeles",
    ),
  ).toBe(false);
});

test("calculateComparison handles zero baselines, missing values, and directional percentages", () => {
  expect(calculateComparison(150, 100)).toEqual({
    kind: "percent",
    pct: 50,
    delta: 50,
    direction: "up",
  });
  expect(calculateComparison(75, 100)).toEqual({
    kind: "percent",
    pct: -25,
    delta: -25,
    direction: "down",
  });
  expect(calculateComparison(0, 0)).toEqual({
    kind: "flat",
    pct: 0,
    delta: 0,
    direction: "flat",
  });
  expect(calculateComparison(42, 0)).toEqual({
    kind: "no-baseline",
    delta: 42,
    direction: "up",
  });
  expect(calculateComparison(null, 100)).toEqual({ kind: "unavailable" });
  expect(calculateComparison(100, Number.NaN)).toEqual({ kind: "unavailable" });
});

test("occupancy normalization sorts chronologically, deduplicates, and preserves missing-hour gaps", () => {
  const h1 = 1_700_000_000_000;
  const h2 = h1 + 3_600_000;
  const h4 = h1 + 3 * 3_600_000; // h3 missing

  const normalized = normalizeOccupancyBuckets([
    { utc: h4, local: "04:00", avg: 30 },
    { utc: h1, local: "01:00", avg: 10 },
    { utc: h2, local: "02:00", avg: 20 },
    { utc: h2, local: "02:00", avg: 25 },
    { utc: Number.NaN, local: "bad", avg: 99 },
    { utc: h1 + 1000, local: "neg", avg: -5 },
  ]);

  expect(normalized.map((b) => [b.utc, b.avg])).toEqual([
    [h1, 10],
    [h2, 25],
    [h4, 30],
  ]);

  const segments = splitOccupancySegments(normalized);
  expect(segments.length).toBe(2);
  expect(segments[0].map((b) => b.utc)).toEqual([h1, h2]);
  expect(segments[1].map((b) => b.utc)).toEqual([h4]);
});

test("demographic summary computes percentages without NaN on zero totals", () => {
  const empty = computeDemographicSummary([]);
  expect(empty).toEqual({
    bucketCount: 0,
    maleValue: 0,
    femaleValue: 0,
    totalValue: 0,
    malePct: 0,
    femalePct: 0,
  });

  const zeros = computeDemographicSummary(
    normalizeDemographicBuckets([
      { utc: 1_700_000_000_000, local: "00:00", male: 0, female: 0 },
    ]),
  );
  expect(zeros.malePct).toBe(0);
  expect(zeros.femalePct).toBe(0);

  const populated = computeDemographicSummary(
    normalizeDemographicBuckets([
      { utc: 1_700_003_600_000, local: "01:00", male: 60, female: 40 },
      { utc: 1_700_000_000_000, local: "00:00", male: 40, female: 60 },
    ]),
  );
  expect(populated.bucketCount).toBe(2);
  expect(populated.maleValue).toBe(50);
  expect(populated.femaleValue).toBe(50);
  expect(populated.malePct).toBe(50);
  expect(populated.femalePct).toBe(50);
});

test("formatDwellMinutes distinguishes zero from missing dwell", () => {
  expect(formatDwellMinutes(null)).toBe("—");
  expect(formatDwellMinutes(undefined)).toBe("—");
  expect(formatDwellMinutes(0)).toBe("0 min");
  expect(formatDwellMinutes(0.4)).toBe("< 1 min");
  expect(formatDwellMinutes(22.21)).toBe("22.2 min");
  expect(formatDwellMinutes(90)).toBe("1h 30m");
});
