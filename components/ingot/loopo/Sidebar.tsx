// Sidebar (loopo, Navigation) adapted from Ingot UI (ingotui.com) for Kloudspot.
"use client";

import { Layers, LogOut, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SVGProps } from "react";
import type { SocketConnectionStatus } from "@/features/realtime/types";
import type { Site } from "@/features/sites/types";
import { cn } from "@/lib/utils";

function icon(body: string) {
  return function Icon({
    size = 16,
    strokeWidth = 1.5,
    ...p
  }: { size?: number; strokeWidth?: number } & SVGProps<SVGSVGElement>) {
    const html =
      strokeWidth == 1.5
        ? body
        : body.replace(
            /stroke-width="([\d.]+)"/g,
            (_, w) =>
              `stroke-width="${(Number(w) * Number(strokeWidth)) / 1.5}"`,
          );
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden
        {...p}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  };
}

const LayoutDashboardSolid = icon(
  '<g fill="currentColor"><path d="M9 3a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-6a2 2 0 0 1 2 -2zm0 12a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-2a2 2 0 0 1 2 -2zm10 -4a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-6a2 2 0 0 1 2 -2zm0 -8a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-2a2 2 0 0 1 2 -2z" /></g>',
);
const ChartLineBulk = icon(
  '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19l16 0" /><path d="M4 15l4 -6l4 2l4 -5l4 4" /></g>',
);
const FilterBulk = icon(
  '<path d="M4 4H20V6.172000000000001A2 2 0 0 1 19.414 7.586L15.000000000000002 12V19L9.000000000000002 21V12.5L4.520000000000001 7.572A2 2 0 0 1 4.000000000000002 6.227V4" fill="currentColor" fill-opacity="0.4"/>',
);
const OutletBulk = icon(
  '<path d="M4 6A2 2 0 0 1 6 4H18A2 2 0 0 1 20 6V18A2 2 0 0 1 18 20H6A2 2 0 0 1 4 18L4 6" fill="currentColor" fill-opacity="0.4"/><path d="M8.5 12A0.5 0.5 0 1 0 9.5 12 0.5 0.5 0 1 0 8.5 12" fill="currentColor"/><path d="M14.5 12A0.5 0.5 0 1 0 15.5 12 0.5 0.5 0 1 0 14.5 12" fill="currentColor"/>',
);
const TrendingUpBulk = icon(
  '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6 -6l4 4l8 -8" /><path d="M14 7l7 0l0 7" /></g>',
);
const UsersBulk = icon(
  '<path d="M5 7A4 4 0 1 0 13 7 4 4 0 1 0 5 7" fill="currentColor" fill-opacity="0.4"/><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V19A4 4 0 0 1 7 15H11A4 4 0 0 1 15 19V21"/><path d="M16 3.13A4 4 0 0 1 16 10.879999999999999"/><path d="M21 21V19A4 4 0 0 0 18 15.15"/></g>',
);
const SettingsBulk = icon(
  '<path d="M10.325 4.317C10.751 2.561 13.248999999999999 2.561 13.674999999999999 4.317A1.724 1.724 0 0 0 16.247999999999998 5.383C17.790999999999997 4.443 19.557999999999996 6.209 18.618 7.753A1.724 1.724 0 0 0 19.683 10.325C21.439 10.751 21.439 13.248999999999999 19.683 13.674999999999999A1.724 1.724 0 0 0 18.617 16.247999999999998C19.557000000000002 17.790999999999997 17.791 19.557999999999996 16.247 18.618A1.724 1.724 0 0 0 13.675 19.683C13.249 21.439 10.751000000000001 21.439 10.325000000000001 19.683A1.724 1.724 0 0 0 7.752000000000001 18.617C6.2090000000000005 19.557000000000002 4.442 17.791 5.382000000000001 16.247A1.724 1.724 0 0 0 4.317 13.675C2.561 13.249 2.561 10.751000000000001 4.317 10.325000000000001A1.724 1.724 0 0 0 5.383 7.752000000000001C4.443 6.2090000000000005 6.209 4.442 7.753 5.382000000000001 8.753 5.99 10.049 5.452000000000001 10.325 4.317" fill="currentColor" fill-opacity="0.4"/><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12A3 3 0 1 0 15 12 3 3 0 0 0 9 12"/></g>',
);

export interface SidebarProps {
  activeSite?: Site | null;
  sitesCount?: number;
  connectionStatus?: SocketConnectionStatus;
  hasLiveSnapshot?: boolean;
  isLiveStale?: boolean;
  onSignOut?: () => void;
  onNavigate?: () => void;
  onCloseDrawer?: () => void;
  className?: string;
}

function statusMeta(
  status: SocketConnectionStatus,
  hasLiveSnapshot: boolean,
  isLiveStale: boolean,
) {
  switch (status) {
    case "connected":
      if (isLiveStale) {
        return { label: "Live data stale", dotClass: "bg-amber-500" };
      }
      if (hasLiveSnapshot) {
        return { label: "Live stream active", dotClass: "bg-emerald-500" };
      }
      return { label: "Connected · awaiting sync", dotClass: "bg-emerald-500" };
    case "connecting":
      return { label: "Connecting stream…", dotClass: "bg-amber-500" };
    case "reconnecting":
      return { label: "Reconnecting…", dotClass: "bg-amber-500" };
    case "disconnected":
      return { label: "Stream offline", dotClass: "bg-neutral-400" };
    case "unavailable":
      return { label: "Live unavailable", dotClass: "bg-rose-500" };
  }
}

export function Sidebar({
  activeSite,
  sitesCount,
  connectionStatus = "connected",
  hasLiveSnapshot = false,
  isLiveStale = false,
  onSignOut,
  onNavigate,
  onCloseDrawer,
  className,
}: SidebarProps) {
  const pathname = usePathname();
  const isOverview = pathname === "/overview";
  const isEntries = pathname === "/crowd-entries";

  const linkBase =
    "flex h-8 items-center justify-between gap-2 rounded-lg px-2.5 text-[13.5px] font-medium transition-colors outline-none focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-ring";
  const activeStyle =
    "bg-[#ececed] text-neutral-950 shadow-[inset_0_0_0_1px_#e8e8e8]";
  const inactiveStyle =
    "text-[#646871] hover:bg-[#ececed]/70 hover:text-neutral-900";

  return (
    <nav
      aria-label="Primary"
      className={cn(
        "flex h-full w-full flex-col justify-between bg-[#f5f5f5] px-3.5 py-4 font-sans select-none",
        className,
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex items-center justify-between px-2 pt-0.5">
          <Link
            href="/overview"
            onClick={onNavigate}
            className="flex items-center gap-2 rounded-md outline-none focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="flex size-6 items-center justify-center rounded-md bg-gradient-to-b from-accent-500 to-accent-600 text-white shadow-[0_1px_2px_rgba(21,93,252,0.28),inset_0_1px_0_rgba(255,255,255,0.25)]">
              <Layers aria-hidden className="size-3.5" strokeWidth={2.25} />
            </span>
            <span className="text-[14.5px] font-semibold tracking-tight text-neutral-950">
              Kloudspot
            </span>
          </Link>

          {onCloseDrawer ? (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close navigation menu"
              className="flex size-7 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-[#ececed] hover:text-neutral-900 focus-visible:outline-1 focus-visible:outline-ring"
            >
              <X aria-hidden className="size-4" />
            </button>
          ) : (
            <span className="rounded-md bg-[#ececed] px-1.5 py-0.5 text-[11px] font-medium text-[#646871]">
              Crowd
            </span>
          )}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto pr-0.5 scrollbar-thin">
          <div className="space-y-0.5">
            <p className="px-2.5 py-1.5 text-[11px] font-medium tracking-wider text-[#9a9a9a] uppercase">
              Workspace
            </p>
            <Link
              href="/overview"
              onClick={onNavigate}
              aria-current={isOverview ? "page" : undefined}
              className={cn(linkBase, isOverview ? activeStyle : inactiveStyle)}
            >
              <span className="flex items-center gap-2">
                {isOverview ? (
                  <LayoutDashboardSolid
                    size={15}
                    className="shrink-0 text-neutral-950"
                  />
                ) : (
                  <ChartLineBulk
                    size={15}
                    className="shrink-0 text-[#130f26]/80"
                  />
                )}
                <span>Overview</span>
              </span>
            </Link>

            <Link
              href="/crowd-entries"
              onClick={onNavigate}
              aria-current={isEntries ? "page" : undefined}
              className={cn(linkBase, isEntries ? activeStyle : inactiveStyle)}
            >
              <span className="flex items-center gap-2">
                <UsersBulk
                  size={15}
                  className={cn(
                    "shrink-0",
                    isEntries ? "text-neutral-950" : "text-[#130f26]/80",
                  )}
                />
                <span>Crowd entries</span>
              </span>
            </Link>
          </div>

          <div className="mx-1 h-px bg-[#e8e8e8]" />

          <div className="space-y-0.5">
            <p className="px-2.5 py-1.5 text-[11px] font-medium tracking-wider text-[#9a9a9a] uppercase">
              Insights
            </p>

            <Link
              href="/overview#occupancy"
              onClick={onNavigate}
              className={cn(linkBase, inactiveStyle)}
            >
              <span className="flex items-center gap-2">
                <TrendingUpBulk
                  size={15}
                  className="shrink-0 text-[#130f26]/80"
                />
                <span>Occupancy</span>
              </span>
            </Link>

            <Link
              href="/overview#demographics"
              onClick={onNavigate}
              className={cn(linkBase, inactiveStyle)}
            >
              <span className="flex items-center gap-2">
                <FilterBulk size={15} className="shrink-0 text-[#130f26]/80" />
                <span>Demographics</span>
              </span>
            </Link>

            <Link
              href="/overview#zones"
              onClick={onNavigate}
              className={cn(linkBase, inactiveStyle)}
            >
              <span className="flex items-center gap-2">
                <OutletBulk size={15} className="shrink-0 text-[#130f26]/80" />
                <span>Site zones</span>
              </span>
              {activeSite && (
                <span className="rounded-[5px] bg-gradient-to-b from-accent-500 to-accent-600 px-1.5 py-0.5 text-[11px] leading-none font-medium text-white tabular-nums shadow-[0_0_1px_rgba(0,0,0,0.25)]">
                  {activeSite.zones.length}
                </span>
              )}
            </Link>
          </div>

          {activeSite && (
            <>
              <div className="mx-1 h-px bg-[#e8e8e8]" />
              <div className="space-y-1.5 px-2.5">
                <p className="py-1 text-[11px] font-medium tracking-wider text-[#9a9a9a] uppercase">
                  Active Site
                </p>
                <div className="rounded-lg bg-[#ececed]/70 px-2.5 py-2 shadow-[inset_0_0_0_1px_#e8e8e8]">
                  <p className="truncate text-[12.5px] font-medium text-neutral-900">
                    {activeSite.name}
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] text-[#646871]">
                    {activeSite.city}, {activeSite.country}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#7b7f87]">
                    <span className="truncate">{activeSite.timezone}</span>
                    {typeof sitesCount === "number" && (
                      <span className="shrink-0 tabular-nums">
                        {sitesCount} {sitesCount === 1 ? "site" : "sites"}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="mt-3 border-t border-[#e8e8e8] pt-3">
        <div className="flex items-center justify-between gap-2 px-2.5 pb-2 text-[11.5px] text-[#7b7f87]">
          <span className="flex items-center gap-1.5">
            <SettingsBulk size={14} className="shrink-0 text-[#130f26]/70" />
            <span>
              {statusMeta(connectionStatus, hasLiveSnapshot, isLiveStale).label}
            </span>
          </span>
          <span
            className={cn(
              "size-1.5 rounded-full",
              statusMeta(connectionStatus, hasLiveSnapshot, isLiveStale)
                .dotClass,
            )}
          />
        </div>
        {onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-[13.5px] font-medium text-[#646871] transition-colors outline-none hover:bg-[#ececed] hover:text-neutral-950 focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-ring"
          >
            <LogOut aria-hidden className="size-3.5 shrink-0" />
            <span>Sign out</span>
          </button>
        )}
      </div>
    </nav>
  );
}
