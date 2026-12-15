"use client";

import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import { useSessionId } from "@/features/auth/hooks";
import { getCrowdEntries } from "./api";
import { crowdEntryKeys } from "./query-keys";
import type { CrowdEntriesRequest } from "./types";

export function useCrowdEntries(params: CrowdEntriesRequest) {
  const sessionId = useSessionId();
  return useQuery({
    queryKey: crowdEntryKeys.page(sessionId, params),
    queryFn:
      sessionId === null
        ? skipToken
        : ({ signal }) => getCrowdEntries(params, signal),
    placeholderData: (previous, previousQuery) => {
      // An observer can retain the last page even after its cache entry is removed.
      if (
        sessionId !== null &&
        previousQuery?.queryKey[1] === sessionId &&
        previous?.siteId === params.siteId &&
        previous.fromUtc === params.fromUtc &&
        previous.toUtc === params.toUtc
      ) {
        return keepPreviousData(previous);
      }
    },
  });
}
