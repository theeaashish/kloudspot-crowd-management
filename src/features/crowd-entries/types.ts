import type { AnalyticsRange } from "@/features/analytics/types";

export interface CrowdEntriesRequest extends AnalyticsRange {
  pageNumber?: number;
  pageSize?: number;
}

export interface CrowdEntry {
  personId: string;
  personName: string;
  gender?: string;
  zoneId: string;
  zoneName: string;
  severity: string;
  entryUtc: number;
  entryLocal: string;
  exitUtc: number | null;
  exitLocal: string | null;
  dwellMinutes: number | null;
}

export interface CrowdEntriesPage extends AnalyticsRange {
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  totalRecords: number;
  records: CrowdEntry[];
}
