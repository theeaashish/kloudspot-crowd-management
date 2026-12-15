import { apiClient } from "@/lib/axios";
import type {
  AnalyticsRange,
  AverageDwellTime,
  Demographics,
  Footfall,
  Occupancy,
} from "./types";

export async function getAverageDwellTime(
  range: AnalyticsRange,
  signal?: AbortSignal,
) {
  const { data } = await apiClient.post<AverageDwellTime>(
    "/api/analytics/dwell",
    range,
    { signal },
  );
  return data;
}

export async function getFootfall(range: AnalyticsRange, signal?: AbortSignal) {
  const { data } = await apiClient.post<Footfall>(
    "/api/analytics/footfall",
    range,
    { signal },
  );
  return data;
}

export async function getOccupancy(
  range: AnalyticsRange,
  signal?: AbortSignal,
) {
  const { data } = await apiClient.post<Occupancy>(
    "/api/analytics/occupancy",
    range,
    { signal },
  );
  return data;
}

export async function getDemographics(
  range: AnalyticsRange,
  signal?: AbortSignal,
) {
  const { data } = await apiClient.post<Demographics>(
    "/api/analytics/demographics",
    range,
    { signal },
  );
  return data;
}
