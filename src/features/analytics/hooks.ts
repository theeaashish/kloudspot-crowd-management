"use client";

import { skipToken, useQuery } from "@tanstack/react-query";
import { useSessionId } from "@/features/auth/hooks";
import {
  getAverageDwellTime,
  getDemographics,
  getFootfall,
  getOccupancy,
} from "./api";
import { analyticsKeys } from "./query-keys";
import type { AnalyticsRange } from "./types";

export function useAverageDwellTime(range: AnalyticsRange) {
  const sessionId = useSessionId();
  return useQuery({
    queryKey: analyticsKeys.dwell(sessionId, range),
    queryFn:
      sessionId === null
        ? skipToken
        : ({ signal }) => getAverageDwellTime(range, signal),
  });
}

export function useFootfall(range: AnalyticsRange) {
  const sessionId = useSessionId();
  return useQuery({
    queryKey: analyticsKeys.footfall(sessionId, range),
    queryFn:
      sessionId === null
        ? skipToken
        : ({ signal }) => getFootfall(range, signal),
  });
}

export function useOccupancy(range: AnalyticsRange) {
  const sessionId = useSessionId();
  return useQuery({
    queryKey: analyticsKeys.occupancy(sessionId, range),
    queryFn:
      sessionId === null
        ? skipToken
        : ({ signal }) => getOccupancy(range, signal),
  });
}

export function useDemographics(range: AnalyticsRange) {
  const sessionId = useSessionId();
  return useQuery({
    queryKey: analyticsKeys.demographics(sessionId, range),
    queryFn:
      sessionId === null
        ? skipToken
        : ({ signal }) => getDemographics(range, signal),
  });
}
