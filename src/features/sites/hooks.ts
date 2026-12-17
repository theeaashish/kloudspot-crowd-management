"use client";

import { skipToken, useQuery } from "@tanstack/react-query";
import { useSessionId } from "@/features/auth/hooks";
import { getSites } from "./api";
import { siteKeys } from "./query-keys";

export function useSites() {
  const sessionId = useSessionId();
  return useQuery({
    queryKey: siteKeys.list(sessionId),
    queryFn: sessionId === null ? skipToken : ({ signal }) => getSites(signal),
  });
}
