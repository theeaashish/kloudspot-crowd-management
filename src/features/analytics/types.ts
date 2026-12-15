/** Both bounds are UTC epoch milliseconds. */
export interface AnalyticsRange {
  siteId: string;
  fromUtc: number;
  toUtc: number;
}

export interface AverageDwellTime extends AnalyticsRange {
  avgDwellMinutes: number;
  dwellRecords: number;
}

export interface Footfall extends AnalyticsRange {
  footfall: number;
}

interface HourlyBucket {
  utc: number;
  local: string;
}

export interface Occupancy extends AnalyticsRange {
  timezone: string;
  buckets: (HourlyBucket & { avg: number })[];
}

export interface Demographics extends AnalyticsRange {
  timezone: string;
  buckets: (HourlyBucket & { male: number; female: number })[];
}
