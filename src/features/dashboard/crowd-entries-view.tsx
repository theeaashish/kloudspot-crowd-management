"use client";

import { ChevronLeft, ChevronRight, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useCrowdEntries } from "@/features/crowd-entries/hooks";
import { cn } from "@/lib/utils";
import { useDashboard } from "./dashboard-context";
import { formatDwellMinutes } from "./date-range";

const PAGE_SIZES = [20, 50, 100] as const;
const SEVERITY_FILTERS = ["all", "high", "medium", "low"] as const;

function severityBadgeClass(level: string) {
  const normalized = level.toLowerCase();
  if (normalized === "high" || normalized === "critical") {
    return "bg-rose-50 text-rose-700 ring-rose-600/15";
  }
  if (normalized === "medium" || normalized === "elevated") {
    return "bg-amber-50 text-amber-700 ring-amber-600/15";
  }
  return "bg-neutral-100 text-neutral-700 ring-neutral-500/15";
}

export function CrowdEntriesView() {
  const {
    activeSite,
    sitesLoading,
    sitesError,
    retrySites,
    range,
    getAnchorMs,
    preset,
  } = useDashboard();

  const [pagination, setPagination] = useState({ key: "", page: 1 });
  const [pageSize, setPageSize] = useState<number>(20);
  const [searchTerm, setSearchTerm] = useState("");
  const [severityFilter, setSeverityFilter] =
    useState<(typeof SEVERITY_FILTERS)[number]>("all");

  // Reset pagination on site or range preset change, never on live toUtc ticks.
  const filterScopeKey = activeSite ? `${activeSite.siteId}:${preset}` : "";
  const pageNumber = pagination.key === filterScopeKey ? pagination.page : 1;

  const entriesQuery = useCrowdEntries(
    range
      ? {
          ...range,
          pageNumber,
          pageSize,
        }
      : null,
    getAnchorMs,
  );

  const page = entriesQuery.data;
  const records = useMemo(() => page?.records ?? [], [page]);

  const filteredRecords = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return records.filter((item) => {
      if (
        severityFilter !== "all" &&
        item.severity.toLowerCase() !== severityFilter
      ) {
        return false;
      }
      if (!query) return true;
      return (
        item.personName.toLowerCase().includes(query) ||
        item.zoneName.toLowerCase().includes(query) ||
        item.personId.toLowerCase().includes(query)
      );
    });
  }, [records, searchTerm, severityFilter]);

  if (sitesLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-[360px] w-full rounded-xl" />
      </div>
    );
  }

  if (sitesError || !activeSite || !range) {
    return (
      <Empty className="min-h-[360px] border border-neutral-200/90 bg-white">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Users />
          </EmptyMedia>
          <EmptyTitle>
            {sitesError ? "Unable to load sites" : "No site selected"}
          </EmptyTitle>
          <EmptyDescription>
            {sitesError
              ? "Check your connection and retry loading site telemetry."
              : "Select or configure a monitored site to view crowd entries."}
          </EmptyDescription>
        </EmptyHeader>
        {sitesError && (
          <Button variant="outline" size="sm" onClick={retrySites}>
            Retry
          </Button>
        )}
      </Empty>
    );
  }

  const totalPages = Math.max(page?.totalPages ?? 1, 1);
  const totalRecords = page?.totalRecords ?? 0;
  const pageOutOfRange =
    !entriesQuery.isLoading &&
    entriesQuery.data !== undefined &&
    pageNumber > totalPages;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            id="entries-heading"
            className="text-lg font-semibold tracking-tight text-neutral-950"
          >
            Crowd entries
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            Entry and exit log for {activeSite.name} ·{" "}
            <span className="tabular-nums">
              {totalRecords.toLocaleString()}
            </span>{" "}
            {totalRecords === 1 ? "record" : "records"} · newest first
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <search className="relative w-full sm:max-w-xs">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-neutral-400"
          />
          <Input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Filter visitor or zone on page…"
            aria-label="Filter visitor or zone on current page"
            className="bg-white pl-8 shadow-2xs"
          />
        </search>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter by severity on current page"
            className="inline-flex h-8 items-center rounded-lg border border-neutral-200/90 bg-neutral-100/70 p-0.5"
          >
            {SEVERITY_FILTERS.map((level) => {
              const active = severityFilter === level;
              return (
                <button
                  key={level}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSeverityFilter(level)}
                  className={cn(
                    "inline-flex h-6.5 items-center rounded-md px-2.5 text-xs font-medium capitalize transition-colors outline-none focus-visible:outline-1 focus-visible:outline-ring",
                    active
                      ? "bg-white text-neutral-950 shadow-2xs"
                      : "text-neutral-600 hover:text-neutral-950",
                  )}
                >
                  {level}
                </button>
              );
            })}
          </div>

          <Select
            value={String(pageSize)}
            onValueChange={(value) => {
              if (!value) return;
              setPageSize(Number(value));
              setPagination({ key: filterScopeKey, page: 1 });
            }}
          >
            <SelectTrigger
              aria-label="Rows per page"
              className="w-[104px] bg-white text-xs font-medium shadow-2xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {PAGE_SIZES.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size} / page
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {entriesQuery.isRefetchError && (
        <p role="status" className="text-xs text-amber-700">
          Could not refresh entries. Showing the last available data.
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-neutral-200/90 bg-white">
        {entriesQuery.isLoading ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full rounded-md" />
            ))}
          </div>
        ) : entriesQuery.isLoadingError ? (
          <Empty className="min-h-[280px]">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Users />
              </EmptyMedia>
              <EmptyTitle>Unable to load crowd entries</EmptyTitle>
              <EmptyDescription>
                An error occurred while fetching entry-exit records.
              </EmptyDescription>
            </EmptyHeader>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void entriesQuery.refetch()}
            >
              Retry
            </Button>
          </Empty>
        ) : pageOutOfRange ? (
          <Empty className="min-h-[260px]">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Users />
              </EmptyMedia>
              <EmptyTitle>Page out of range</EmptyTitle>
              <EmptyDescription>
                Page {pageNumber} exceeds the current {totalPages} available{" "}
                {totalPages === 1 ? "page" : "pages"}.
              </EmptyDescription>
            </EmptyHeader>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setPagination({ key: filterScopeKey, page: totalPages })
              }
            >
              Go to page {totalPages}
            </Button>
          </Empty>
        ) : filteredRecords.length === 0 ? (
          <Empty className="min-h-[260px]">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Users />
              </EmptyMedia>
              <EmptyTitle>No matching entries</EmptyTitle>
              <EmptyDescription>
                {records.length === 0
                  ? "No entry-exit activity was recorded in the selected time range."
                  : "No rows on this page match your current filter."}
              </EmptyDescription>
            </EmptyHeader>
            {(searchTerm || severityFilter !== "all") && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchTerm("");
                  setSeverityFilter("all");
                }}
              >
                Clear filters
              </Button>
            )}
          </Empty>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="entries-heading"
            className="overflow-x-auto outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
              <thead className="sticky top-0 z-10 border-b border-neutral-200/90 bg-neutral-50/90 text-[11.5px] font-medium text-neutral-500">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Visitor
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Gender
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Zone
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Severity
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Entry
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Exit
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-right font-medium"
                  >
                    Dwell
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredRecords.map((entry) => (
                  <tr
                    key={`${entry.personId}-${entry.zoneId}-${entry.entryUtc}`}
                    className="transition-colors hover:bg-neutral-50/80"
                  >
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-neutral-950">
                        {entry.personName}
                      </p>
                      <p className="text-[11px] text-neutral-400">
                        {entry.personId}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 text-neutral-600 capitalize">
                      {entry.gender || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-neutral-700">
                      {entry.zoneName}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={cn(
                          "inline-flex rounded px-1.5 py-0.5 text-[11px] font-medium capitalize ring-1",
                          severityBadgeClass(entry.severity),
                        )}
                      >
                        {entry.severity}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-neutral-600 tabular-nums">
                      {entry.entryLocal}
                    </td>
                    <td className="px-3 py-2.5 text-neutral-600 tabular-nums">
                      {entry.exitLocal ?? "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {entry.exitUtc === null ? (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">
                          <span className="size-1.5 rounded-full bg-emerald-500" />
                          Active
                        </span>
                      ) : (
                        <span className="text-neutral-700">
                          {formatDwellMinutes(entry.dwellMinutes)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200/80 bg-neutral-50/50 px-4 py-2.5 text-xs text-neutral-600">
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span>
              Page {pageNumber} of {totalPages} ·{" "}
              {totalRecords.toLocaleString()} total
            </span>
            {(searchTerm || severityFilter !== "all") && (
              <span className="text-neutral-400">
                (filters apply to current page)
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pageNumber <= 1 || entriesQuery.isPlaceholderData}
              onClick={() =>
                setPagination({
                  key: filterScopeKey,
                  page: Math.max(1, pageNumber - 1),
                })
              }
              className="bg-white"
            >
              <ChevronLeft aria-hidden className="size-3.5" />
              <span>Previous</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={
                pageNumber >= totalPages || entriesQuery.isPlaceholderData
              }
              onClick={() =>
                setPagination({
                  key: filterScopeKey,
                  page: Math.min(totalPages, pageNumber + 1),
                })
              }
              className="bg-white"
            >
              <span>Next</span>
              <ChevronRight aria-hidden className="size-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
