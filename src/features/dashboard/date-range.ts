import type { AnalyticsRange } from "@/features/analytics/types";

export type DateRangePreset = "today" | "24h" | "7d";

// A rolling window keeps its identity while its UTC bounds advance at fetch time.
export interface DashboardRange {
  siteId: string;
  timeZone: string;
  preset: DateRangePreset;
  period: "current" | "previous";
}

export function resolveDashboardRange(
  { siteId, timeZone, preset, period }: DashboardRange,
  nowMs = Date.now(),
): AnalyticsRange {
  const range = getSiteDateRanges(siteId, timeZone, preset, nowMs)?.[period];
  if (!isValidAnalyticsRange(range))
    throw new Error("Invalid dashboard range.");
  return range;
}

const ONE_MINUTE_MS = 60_000;
const ONE_DAY_MS = 86_400_000;

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone || typeof timeZone !== "string") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function isValidAnalyticsRange(
  range: AnalyticsRange | null | undefined,
): range is AnalyticsRange {
  if (!range) return false;
  if (typeof range.siteId !== "string" || range.siteId.trim().length === 0) {
    return false;
  }
  if (!Number.isFinite(range.fromUtc) || !Number.isFinite(range.toUtc)) {
    return false;
  }
  return range.fromUtc < range.toUtc;
}

export function getZonedParts(epochMs: number, timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(new Date(epochMs));
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);

  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
}

function getZoneOffsetMs(epochMs: number, timeZone: string) {
  const floored = Math.floor(epochMs / 1000) * 1000;
  const p = getZonedParts(floored, timeZone);
  const asUtc = Date.UTC(
    p.year,
    p.month - 1,
    p.day,
    p.hour,
    p.minute,
    p.second,
  );
  return asUtc - floored;
}

function matchesWallClock(
  epochMs: number,
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
) {
  const parts = getZonedParts(epochMs, timeZone);
  return (
    parts.year === year &&
    parts.month === month &&
    parts.day === day &&
    parts.hour === hour &&
    parts.minute === minute &&
    parts.second === second
  );
}

/**
 * Resolve a site-local wall-clock timestamp to UTC epoch milliseconds.
 * Ambiguous fall-back times resolve to the earlier occurrence; nonexistent
 * spring-forward times advance using the pre-transition offset.
 */
export function zonedWallClockToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): number {
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const offBefore = getZoneOffsetMs(wallAsUtc - ONE_DAY_MS, timeZone);
  const offMid = getZoneOffsetMs(
    wallAsUtc - getZoneOffsetMs(wallAsUtc, timeZone),
    timeZone,
  );
  const offAfter = getZoneOffsetMs(wallAsUtc + ONE_DAY_MS, timeZone);

  const offsets = Array.from(new Set([offBefore, offMid, offAfter]));
  const matching = offsets
    .map((offset) => wallAsUtc - offset)
    .filter((candidate) =>
      matchesWallClock(
        candidate,
        year,
        month,
        day,
        hour,
        minute,
        second,
        timeZone,
      ),
    );

  if (matching.length > 0) {
    return Math.min(...matching);
  }

  return wallAsUtc - offBefore;
}

export function getStartOfSiteDayUtc(epochMs: number, timeZone: string) {
  const p = getZonedParts(epochMs, timeZone);
  return zonedWallClockToUtc(p.year, p.month, p.day, 0, 0, 0, timeZone);
}

export function getMinuteBucketNow(nowMs = Date.now()) {
  return Math.floor(nowMs / ONE_MINUTE_MS) * ONE_MINUTE_MS;
}

export interface SiteDateRanges {
  current: { fromUtc: number; toUtc: number };
  previous: { fromUtc: number; toUtc: number };
  timeZoneValid: boolean;
  effectiveTimeZone: string;
}

export function getSiteDateRanges(
  siteId: string,
  timeZone: string,
  preset: DateRangePreset,
  anchorNowMs: number,
): {
  current: AnalyticsRange;
  previous: AnalyticsRange;
  timeZoneValid: boolean;
  effectiveTimeZone: string;
} | null {
  if (!siteId || !Number.isFinite(anchorNowMs)) return null;

  const timeZoneValid = isValidTimeZone(timeZone);
  const effectiveTimeZone = timeZoneValid ? timeZone : "UTC";

  if (preset === "today") {
    const startToday = getStartOfSiteDayUtc(anchorNowMs, effectiveTimeZone);
    // Keep toUtc at or before anchorNowMs; at exact midnight (0ms elapsed),
    // use a 1ms span ending at anchorNowMs instead of requesting future time.
    const toUtc = anchorNowMs;
    const fromUtc = toUtc > startToday ? startToday : toUtc - 1;
    const subSecondMs = ((toUtc % 1000) + 1000) % 1000;

    const localNow = getZonedParts(toUtc, effectiveTimeZone);
    const yesterdayRef = new Date(
      Date.UTC(localNow.year, localNow.month - 1, localNow.day - 1),
    );
    const yYear = yesterdayRef.getUTCFullYear();
    const yMonth = yesterdayRef.getUTCMonth() + 1;
    const yDay = yesterdayRef.getUTCDate();

    const prevDayStart = zonedWallClockToUtc(
      yYear,
      yMonth,
      yDay,
      0,
      0,
      0,
      effectiveTimeZone,
    );
    let prevFromUtc = prevDayStart;
    let prevToUtc: number;

    if (toUtc <= startToday) {
      prevToUtc = prevDayStart;
      prevFromUtc = prevDayStart - 1;
    } else {
      const prevWallEnd =
        zonedWallClockToUtc(
          yYear,
          yMonth,
          yDay,
          localNow.hour,
          localNow.minute,
          localNow.second,
          effectiveTimeZone,
        ) + subSecondMs;
      prevToUtc = Math.min(startToday, prevWallEnd);
      if (prevToUtc <= prevFromUtc) {
        prevToUtc = Math.min(startToday, prevFromUtc + (toUtc - fromUtc));
      }
      if (prevToUtc <= prevFromUtc) {
        prevFromUtc = prevToUtc - 1;
      }
    }

    return {
      current: { siteId, fromUtc, toUtc },
      previous: { siteId, fromUtc: prevFromUtc, toUtc: prevToUtc },
      timeZoneValid,
      effectiveTimeZone,
    };
  }

  const span = preset === "24h" ? ONE_DAY_MS : 7 * ONE_DAY_MS;
  const fromUtc = anchorNowMs - span;
  return {
    current: { siteId, fromUtc, toUtc: anchorNowMs },
    previous: { siteId, fromUtc: fromUtc - span, toUtc: fromUtc },
    timeZoneValid,
    effectiveTimeZone,
  };
}

const DEFAULT_COMPARISON_DRIFT_MS = 5 * ONE_MINUTE_MS;

export function areComparisonWindowsCompatible(
  current: AnalyticsRange | null | undefined,
  previous: AnalyticsRange | null | undefined,
  preset: DateRangePreset,
  timeZone: string,
  maxDriftMs = DEFAULT_COMPARISON_DRIFT_MS,
): boolean {
  if (!isValidAnalyticsRange(current) || !isValidAnalyticsRange(previous)) {
    return false;
  }
  if (current.siteId !== previous.siteId) return false;
  if (previous.toUtc > current.fromUtc) return false;

  const expected = getSiteDateRanges(
    current.siteId,
    timeZone,
    preset,
    current.toUtc,
  );
  if (!expected) return false;

  return (
    Math.abs(current.fromUtc - expected.current.fromUtc) <= 1_000 &&
    Math.abs(previous.fromUtc - expected.previous.fromUtc) <= maxDriftMs &&
    Math.abs(previous.toUtc - expected.previous.toUtc) <= maxDriftMs
  );
}

export type ComparisonResult =
  | {
      kind: "percent";
      pct: number;
      delta: number;
      direction: "up" | "down" | "flat";
    }
  | {
      kind: "flat";
      pct: 0;
      delta: 0;
      direction: "flat";
    }
  | {
      kind: "no-baseline";
      delta: number;
      direction: "up" | "down";
    }
  | {
      kind: "unavailable";
    };

export function calculateComparison(
  current: number | null | undefined,
  previous: number | null | undefined,
): ComparisonResult {
  if (
    current === null ||
    current === undefined ||
    previous === null ||
    previous === undefined ||
    !Number.isFinite(current) ||
    !Number.isFinite(previous)
  ) {
    return { kind: "unavailable" };
  }

  if (current === 0 && previous === 0) {
    return { kind: "flat", pct: 0, delta: 0, direction: "flat" };
  }

  if (previous === 0) {
    return {
      kind: "no-baseline",
      delta: current,
      direction: current > 0 ? "up" : "down",
    };
  }

  const pct = ((current - previous) / previous) * 100;
  if (!Number.isFinite(pct)) return { kind: "unavailable" };

  return {
    kind: "percent",
    pct,
    delta: current - previous,
    direction: pct > 0 ? "up" : pct < 0 ? "down" : "flat",
  };
}

export function formatHourLabel(
  utcMs: number,
  localString: string,
  timeZone?: string,
  includeDate = false,
) {
  if (timeZone && isValidTimeZone(timeZone)) {
    try {
      return new Intl.DateTimeFormat("en-US", {
        timeZone,
        ...(includeDate ? { month: "short", day: "numeric" } : {}),
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(utcMs));
    } catch {
      // Fall back to API local string below.
    }
  }
  const timeMatch = localString.match(/\b(\d{2}:\d{2})/);
  return timeMatch ? timeMatch[1] : localString;
}

export function formatBucketDateTime(
  utcMs: number,
  localString: string,
  timeZone?: string,
) {
  if (timeZone && isValidTimeZone(timeZone)) {
    try {
      return new Intl.DateTimeFormat("en-US", {
        timeZone,
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(utcMs));
    } catch {
      // Fall back to API local string.
    }
  }
  return localString;
}

export function formatTimeWithSeconds(utcMs: number, timeZone?: string) {
  const tz = timeZone && isValidTimeZone(timeZone) ? timeZone : "UTC";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(new Date(utcMs));
}

export function formatDwellMinutes(minutes: number | null | undefined) {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) {
    return "—";
  }
  if (minutes === 0) return "0 min";
  if (minutes < 1) return "< 1 min";
  if (minutes < 60) return `${minutes.toFixed(1)} min`;
  const hrs = Math.floor(minutes / 60);
  const rem = Math.round(minutes % 60);
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}
