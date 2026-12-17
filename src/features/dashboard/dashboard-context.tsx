"use client";

import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AnalyticsRange } from "@/features/analytics/types";
import { useSites } from "@/features/sites/hooks";
import type { Site } from "@/features/sites/types";
import {
  getMinuteBucketNow,
  getSiteDateRange,
  type DateRangePreset,
} from "./date-range";

interface DashboardContextValue {
  sites: Site[];
  sitesLoading: boolean;
  sitesError: boolean;
  retrySites: () => void;
  activeSite: Site | null;
  selectedSiteId: string;
  setSelectedSiteId: (siteId: string) => void;
  preset: DateRangePreset;
  setPreset: (preset: DateRangePreset) => void;
  range: AnalyticsRange | null;
  refreshAll: () => void;
  isRefreshing: boolean;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const sitesQuery = useSites();
  const queryClient = useQueryClient();
  const [userSiteId, setUserSiteId] = useState<string>("");
  const [preset, setPreset] = useState<DateRangePreset>("today");
  const [anchorNowMs, setAnchorNowMs] = useState<number>(() =>
    getMinuteBucketNow(),
  );

  const sites = useMemo(() => sitesQuery.data ?? [], [sitesQuery.data]);
  const activeSite = useMemo(() => {
    if (sites.length === 0) return null;
    return sites.find((s) => s.siteId === userSiteId) ?? sites[0];
  }, [sites, userSiteId]);

  const selectedSiteId = activeSite?.siteId ?? "";

  const range = useMemo<AnalyticsRange | null>(() => {
    if (!activeSite) return null;
    const { fromUtc, toUtc } = getSiteDateRange(
      activeSite.timezone,
      preset,
      anchorNowMs,
    );
    return { siteId: activeSite.siteId, fromUtc, toUtc };
  }, [activeSite, preset, anchorNowMs]);

  const fetchingProtected = useIsFetching({ queryKey: ["protected"] });

  function handlePresetChange(next: DateRangePreset) {
    setAnchorNowMs(getMinuteBucketNow());
    setPreset(next);
  }

  function refreshAll() {
    setAnchorNowMs(getMinuteBucketNow());
    void queryClient.invalidateQueries({ queryKey: ["protected"] });
  }

  const value: DashboardContextValue = {
    sites,
    sitesLoading: sitesQuery.isLoading,
    sitesError: sitesQuery.isError,
    retrySites: () => {
      void sitesQuery.refetch();
    },
    activeSite,
    selectedSiteId,
    setSelectedSiteId: setUserSiteId,
    preset,
    setPreset: handlePresetChange,
    range,
    refreshAll,
    isRefreshing: fetchingProtected > 0,
  };

  return (
    <DashboardContext.Provider value={value}>
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error("useDashboard must be used within DashboardProvider.");
  }
  return ctx;
}
