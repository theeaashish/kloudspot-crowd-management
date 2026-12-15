import { apiClient } from "@/lib/axios";
import type { CrowdEntriesPage, CrowdEntriesRequest } from "./types";

export async function getCrowdEntries(
  params: CrowdEntriesRequest,
  signal?: AbortSignal,
) {
  const { data } = await apiClient.post<CrowdEntriesPage>(
    "/api/analytics/entry-exit",
    params,
    { signal },
  );
  return data;
}
