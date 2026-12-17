"use client";

import { skipToken, useQuery } from "@tanstack/react-query";
import { useSessionId } from "@/features/auth/hooks";
import {
  resolveDashboardRange,
  type DashboardRange,
} from "@/features/dashboard/date-range";
import {
  getAverageDwellTime,
  getDemographics,
  getFootfall,
  getOccupancy,
} from "./api";
import { analyticsKeys } from "./query-keys";

export function useAverageDwellTime(
  range: DashboardRange | null,
  getAnchorMs: () => number = Date.now,
) {
  const sessionId = useSessionId();

  return useQuery({
    queryKey: analyticsKeys.dwell(sessionId, range),
    queryFn:
      sessionId === null || range === null
        ? skipToken
        : ({ signal }) =>
            getAverageDwellTime(
              resolveDashboardRange(range, getAnchorMs()),
              signal,
            ),
  });
}

export function useFootfall(
  range: DashboardRange | null,
  getAnchorMs: () => number = Date.now,
) {
  const sessionId = useSessionId();

  return useQuery({
    queryKey: analyticsKeys.footfall(sessionId, range),
    queryFn:
      sessionId === null || range === null
        ? skipToken
        : ({ signal }) =>
            getFootfall(resolveDashboardRange(range, getAnchorMs()), signal),
  });
}

export function useOccupancy(
  range: DashboardRange | null,
  getAnchorMs: () => number = Date.now,
) {
  const sessionId = useSessionId();

  return useQuery({
    queryKey: analyticsKeys.occupancy(sessionId, range),
    queryFn:
      sessionId === null || range === null
        ? skipToken
        : ({ signal }) =>
            getOccupancy(resolveDashboardRange(range, getAnchorMs()), signal),
  });
}

export function useDemographics(
  range: DashboardRange | null,
  getAnchorMs: () => number = Date.now,
) {
  const sessionId = useSessionId();

  return useQuery({
    queryKey: analyticsKeys.demographics(sessionId, range),
    queryFn:
      sessionId === null || range === null
        ? skipToken
        : ({ signal }) =>
            getDemographics(
              resolveDashboardRange(range, getAnchorMs()),
              signal,
            ),
  });
}
