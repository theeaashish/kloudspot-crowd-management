import { apiClient } from "@/lib/axios";
import type { Site } from "./types";

export async function getSites(signal?: AbortSignal) {
  const { data } = await apiClient.get<Site[]>("/api/sites", { signal });
  return data;
}
