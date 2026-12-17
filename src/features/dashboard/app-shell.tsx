"use client";

import { ChevronRight, MapPin, Menu, RefreshCw } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { logout } from "@/features/auth/session";
import type { SocketConnectionStatus } from "@/features/realtime/types";
import { cn } from "@/lib/utils";
import { Sidebar } from "../../../components/ingot/loopo/Sidebar";
import { useDashboard } from "./dashboard-context";
import type { DateRangePreset } from "./date-range";

const PRESETS: { value: DateRangePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "24h", label: "24h" },
  { value: "7d", label: "7d" },
];

function connectionPill(
  status: SocketConnectionStatus,
  hasLiveSnapshot: boolean,
  isLiveStale: boolean,
) {
  if (status === "connected") {
    if (isLiveStale) {
      return {
        label: "Stale",
        dot: "bg-amber-500",
        pill: "border-amber-200/80 bg-amber-50/70 text-amber-800",
      };
    }
    if (hasLiveSnapshot) {
      return {
        label: "Live",
        dot: "bg-emerald-500",
        pill: "border-emerald-200/80 bg-emerald-50/70 text-emerald-800",
      };
    }
    return {
      label: "Connected",
      dot: "bg-emerald-500",
      pill: "border-neutral-200/80 bg-neutral-50 text-neutral-700",
    };
  }
  if (status === "connecting") {
    return {
      label: "Connecting",
      dot: "bg-amber-500",
      pill: "border-neutral-200/80 bg-neutral-50 text-neutral-600",
    };
  }
  if (status === "reconnecting") {
    return {
      label: "Reconnecting",
      dot: "bg-amber-500",
      pill: "border-amber-200/80 bg-amber-50/70 text-amber-800",
    };
  }
  if (status === "unavailable") {
    return {
      label: "Live unavailable",
      dot: "bg-rose-500",
      pill: "border-rose-200/80 bg-rose-50/70 text-rose-800",
    };
  }
  return {
    label: "Disconnected",
    dot: "bg-neutral-400",
    pill: "border-neutral-200/80 bg-neutral-50 text-neutral-600",
  };
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const {
    sites,
    sitesLoading,
    activeSite,
    selectedSiteId,
    setSelectedSiteId,
    preset,
    setPreset,
    timeZoneValid,
    effectiveTimeZone,
    refreshAll,
    isRefreshing,
    connectionStatus,
    liveOccupancy,
    isLiveStale,
  } = useDashboard();

  const statusBadge = connectionPill(
    connectionStatus,
    liveOccupancy !== null,
    isLiveStale,
  );

  const [drawerOpen, setDrawerOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (drawerOpen && !dialog.open) {
      dialog.showModal();
    } else if (!drawerOpen && dialog.open) {
      dialog.close();
    }
  }, [drawerOpen]);

  const pageLabel =
    pathname === "/crowd-entries" ? "Crowd entries" : "Overview";

  return (
    <div className="min-h-dvh bg-[#f5f5f5] text-neutral-950 lg:flex">
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-dvh lg:w-[252px] lg:shrink-0">
        <Sidebar
          activeSite={activeSite}
          sitesCount={sites.length}
          connectionStatus={connectionStatus}
          hasLiveSnapshot={liveOccupancy !== null}
          isLiveStale={isLiveStale}
          onSignOut={logout}
        />
      </aside>

      <dialog
        ref={dialogRef}
        aria-label="Navigation menu"
        onClose={() => setDrawerOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) setDrawerOpen(false);
        }}
        className="m-0 h-dvh max-h-none w-[268px] max-w-[85dvw] border-r border-[#e8e8e8] bg-[#f5f5f5] p-0 backdrop:bg-neutral-950/30 open:animate-in open:fade-in-0 open:slide-in-from-left-4 open:duration-150 lg:hidden"
      >
        <Sidebar
          activeSite={activeSite}
          sitesCount={sites.length}
          connectionStatus={connectionStatus}
          hasLiveSnapshot={liveOccupancy !== null}
          isLiveStale={isLiveStale}
          onSignOut={logout}
          onNavigate={() => setDrawerOpen(false)}
          onCloseDrawer={() => setDrawerOpen(false)}
        />
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col bg-white lg:my-2 lg:mr-2 lg:rounded-xl lg:border lg:border-neutral-200/85 lg:shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <header className="sticky top-0 z-20 flex min-h-12 flex-wrap items-center justify-between gap-3 border-b border-neutral-200/80 bg-white/95 px-4 py-2 backdrop-blur-xs sm:px-6 lg:rounded-t-xl">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden"
            >
              <Menu aria-hidden className="size-4" />
            </Button>

            <nav
              aria-label="Breadcrumb"
              className="flex min-w-0 items-center gap-1.5 text-[13px]"
            >
              <span className="hidden text-neutral-500 sm:inline">
                Kloudspot
              </span>
              <ChevronRight
                aria-hidden
                className="hidden size-3.5 text-neutral-400 sm:inline"
              />
              <span className="truncate font-medium text-neutral-950">
                {pageLabel}
              </span>
            </nav>

            {activeSite && (
              <span className="hidden items-center gap-1 rounded-md border border-neutral-200/80 bg-neutral-50 px-2 py-0.5 text-[11.5px] font-medium text-neutral-600 xl:inline-flex">
                <MapPin aria-hidden className="size-3 text-accent-600" />
                <span>{activeSite.city}</span>
                <span className="text-neutral-300">·</span>
                <span
                  className={
                    timeZoneValid ? "text-neutral-500" : "text-amber-700"
                  }
                >
                  {timeZoneValid
                    ? activeSite.timezone
                    : `${effectiveTimeZone} (fallback)`}
                </span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              role="status"
              aria-live="polite"
              className={cn(
                "hidden items-center gap-1.5 rounded-md border px-2 py-1 text-[11.5px] font-medium sm:inline-flex",
                statusBadge.pill,
              )}
            >
              <span className={cn("size-1.5 rounded-full", statusBadge.dot)} />
              <span>{statusBadge.label}</span>
            </span>
            {sites.length > 0 && (
              <Select
                value={selectedSiteId}
                onValueChange={(value) => {
                  if (value) setSelectedSiteId(value);
                }}
              >
                <SelectTrigger
                  size="sm"
                  aria-label="Select site"
                  className="h-7 min-w-[160px] bg-white text-xs font-medium text-neutral-800 shadow-2xs"
                >
                  <SelectValue placeholder="Select site">
                    {activeSite?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent align="end">
                  {sites.map((site) => (
                    <SelectItem key={site.siteId} value={site.siteId}>
                      <span>{site.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {site.city}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {sitesLoading && (
              <div className="h-7 w-40 animate-pulse rounded-lg bg-neutral-100" />
            )}

            <div
              role="group"
              aria-label="Time range"
              className="inline-flex h-7 items-center rounded-lg border border-neutral-200/90 bg-neutral-100/70 p-0.5"
            >
              {PRESETS.map((item) => {
                const active = preset === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPreset(item.value)}
                    className={cn(
                      "inline-flex h-6 items-center rounded-md px-2.5 text-xs font-medium transition-colors outline-none focus-visible:outline-1 focus-visible:outline-ring",
                      active
                        ? "bg-white text-neutral-950 shadow-2xs"
                        : "text-neutral-600 hover:text-neutral-950",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Refresh dashboard data"
              onClick={refreshAll}
              className="bg-white text-neutral-600 hover:text-neutral-950"
            >
              <RefreshCw
                aria-hidden
                className={cn(
                  "size-3.5",
                  isRefreshing && "motion-safe:animate-spin",
                )}
              />
            </Button>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6">
          <div className="mx-auto w-full max-w-[1280px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
