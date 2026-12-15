import type { CrowdEntriesRequest } from "./types";

export const crowdEntryKeys = {
  page: (sessionId: number | null, params: CrowdEntriesRequest) =>
    ["protected", sessionId, "crowd-entries", params] as const,
};
