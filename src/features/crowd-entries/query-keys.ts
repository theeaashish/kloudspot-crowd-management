import type { DashboardRange } from "@/features/dashboard/date-range";

export interface EntriesPageRange extends DashboardRange {
  pageNumber: number;
  pageSize: number;
}

export const crowdEntryKeys = {
  all: (sessionId: number | null) =>
    ["protected", sessionId, "crowd-entries"] as const,
  site: (sessionId: number | null, siteId: string) =>
    ["protected", sessionId, "crowd-entries", siteId] as const,
  page: (sessionId: number | null, params: EntriesPageRange | null) =>
    [
      "protected",
      sessionId,
      "crowd-entries",
      params?.siteId ?? "",
      params,
    ] as const,
};
