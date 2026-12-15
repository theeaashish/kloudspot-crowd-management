import type { AnalyticsRange } from "./types";

export const analyticsKeys = {
  dwell: (sessionId: number | null, range: AnalyticsRange) =>
    ["protected", sessionId, "analytics", "dwell", range] as const,
  footfall: (sessionId: number | null, range: AnalyticsRange) =>
    ["protected", sessionId, "analytics", "footfall", range] as const,
  occupancy: (sessionId: number | null, range: AnalyticsRange) =>
    ["protected", sessionId, "analytics", "occupancy", range] as const,
  demographics: (sessionId: number | null, range: AnalyticsRange) =>
    ["protected", sessionId, "analytics", "demographics", range] as const,
};
