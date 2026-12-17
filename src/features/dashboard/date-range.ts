export type DateRangePreset = "today" | "24h" | "7d";

const ONE_MINUTE_MS = 60_000;
const ONE_DAY_MS = 86_400_000;

function getZonedParts(epochMs: number, timeZone: string) {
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

function getStartOfSiteDayUtc(epochMs: number, timeZone: string) {
  try {
    const p = getZonedParts(epochMs, timeZone);
    const utcMidnight = Date.UTC(p.year, p.month - 1, p.day, 0, 0, 0);
    const guess = utcMidnight - getZoneOffsetMs(epochMs, timeZone);
    return utcMidnight - getZoneOffsetMs(guess, timeZone);
  } catch {
    const d = new Date(epochMs);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
}

export function getMinuteBucketNow() {
  return Math.floor(Date.now() / ONE_MINUTE_MS) * ONE_MINUTE_MS;
}

export function getSiteDateRange(
  timeZone: string,
  preset: DateRangePreset,
  anchorNowMs: number,
) {
  const toUtc = anchorNowMs;
  if (preset === "today") {
    return { fromUtc: getStartOfSiteDayUtc(toUtc, timeZone), toUtc };
  }
  if (preset === "24h") {
    return { fromUtc: toUtc - ONE_DAY_MS, toUtc };
  }
  return { fromUtc: toUtc - 7 * ONE_DAY_MS, toUtc };
}

export function formatHourLabel(
  utcMs: number,
  localString: string,
  timeZone?: string,
) {
  if (timeZone) {
    try {
      return new Intl.DateTimeFormat("en-US", {
        timeZone,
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
  if (timeZone) {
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

export function formatDwellMinutes(minutes: number | null) {
  if (minutes === null || !Number.isFinite(minutes)) return "Active";
  if (minutes < 1) return "< 1 min";
  if (minutes < 60) return `${minutes.toFixed(1)} min`;
  const hrs = Math.floor(minutes / 60);
  const rem = Math.round(minutes % 60);
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}
