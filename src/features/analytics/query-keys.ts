import type { DashboardRange } from "@/features/dashboard/date-range";

export type AnalyticsResource =
  "dwell" | "footfall" | "occupancy" | "demographics";

export const analyticsKeys = {
  all: (sessionId: number | null) =>
    ["protected", sessionId, "analytics"] as const,
  resource: (
    sessionId: number | null,
    resource: AnalyticsResource,
    siteId?: string,
  ) =>
    siteId
      ? (["protected", sessionId, "analytics", resource, siteId] as const)
      : (["protected", sessionId, "analytics", resource] as const),
  dwell: (sessionId: number | null, range: DashboardRange | null) =>
    [
      "protected",
      sessionId,
      "analytics",
      "dwell",
      range?.siteId ?? "",
      range,
    ] as const,
  footfall: (sessionId: number | null, range: DashboardRange | null) =>
    [
      "protected",
      sessionId,
      "analytics",
      "footfall",
      range?.siteId ?? "",
      range,
    ] as const,
  occupancy: (sessionId: number | null, range: DashboardRange | null) =>
    [
      "protected",
      sessionId,
      "analytics",
      "occupancy",
      range?.siteId ?? "",
      range,
    ] as const,
  demographics: (sessionId: number | null, range: DashboardRange | null) =>
    [
      "protected",
      sessionId,
      "analytics",
      "demographics",
      range?.siteId ?? "",
      range,
    ] as const,
};
