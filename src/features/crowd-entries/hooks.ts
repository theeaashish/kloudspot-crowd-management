"use client";

import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import { useSessionId } from "@/features/auth/hooks";
import { resolveDashboardRange } from "@/features/dashboard/date-range";
import { getCrowdEntries } from "./api";
import { crowdEntryKeys, type EntriesPageRange } from "./query-keys";

export function useCrowdEntries(
  params: EntriesPageRange | null,
  getAnchorMs: () => number = Date.now,
) {
  const sessionId = useSessionId();
  const validParams =
    params !== null &&
    Number.isInteger(params.pageNumber) &&
    params.pageNumber >= 1 &&
    Number.isInteger(params.pageSize) &&
    params.pageSize >= 1
      ? params
      : null;

  return useQuery({
    queryKey: crowdEntryKeys.page(sessionId, validParams),
    queryFn:
      sessionId === null || validParams === null
        ? skipToken
        : ({ signal }) =>
            getCrowdEntries(
              {
                ...resolveDashboardRange(validParams, getAnchorMs()),
                pageNumber: validParams.pageNumber,
                pageSize: validParams.pageSize,
              },
              signal,
            ),
    placeholderData: (previous, previousQuery) => {
      // An observer can retain the last page even after its cache entry is removed.
      if (
        sessionId !== null &&
        validParams !== null &&
        previousQuery?.queryKey[1] === sessionId &&
        previous?.siteId === validParams.siteId &&
        previousQuery.queryKey[4]?.preset === validParams.preset &&
        previousQuery.queryKey[4].period === validParams.period &&
        previousQuery.queryKey[4].timeZone === validParams.timeZone &&
        previous.pageSize === validParams.pageSize
      ) {
        return keepPreviousData(previous);
      }
      return undefined;
    },
  });
}
