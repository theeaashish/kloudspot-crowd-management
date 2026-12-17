import {
  Activity,
  BarChart3,
  Clock,
  DoorOpen,
  MapPin,
  ShieldAlert,
  Users,
} from "lucide-react";

const PILLARS = [
  { title: "Occupancy", detail: "Hourly & live presence" },
  { title: "Footfall & Dwell", detail: "Site-local analytics" },
  { title: "Entry & Exit", detail: "Zone security events" },
] as const;

const CAPABILITIES = [
  { label: "Live Occupancy", icon: Users },
  { label: "Footfall", icon: Activity },
  { label: "Dwell Time", icon: Clock },
  { label: "Demographics", icon: BarChart3 },
  { label: "Entry & Exit", icon: DoorOpen },
  { label: "Zone Alerts", icon: ShieldAlert },
] as const;

const PREVIEW_ZONES = [
  { name: "Main Concourse", count: "486", status: "Normal", elevated: false },
  { name: "Security Gate B", count: "142", status: "Elevated", elevated: true },
] as const;

export function LoginShowcase() {
  return (
    <aside
      aria-label="Kloudspot Crowd Intelligence overview"
      className="login-showcase relative flex w-full flex-col justify-between overflow-hidden rounded-2xl px-8 py-9 text-white xl:px-12 xl:py-11"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[url('/flow.svg')] bg-cover bg-center opacity-15 mix-blend-screen"
      />

      <div
        aria-hidden
        className="relative z-10 mx-auto mt-2 w-full max-w-[360px]"
      >
        <div className="relative rounded-xl bg-white/95 p-4 pb-6 text-neutral-900 shadow-[0_24px_60px_-14px_rgba(10,24,78,0.45),0_0_0_1px_rgba(255,255,255,0.45)]">
          <div className="flex items-center justify-between border-b border-neutral-200/80 pb-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-700">
              <MapPin className="size-3.5 text-accent-600" strokeWidth={2} />
              <span>Terminal A · North Gate</span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 ring-1 ring-emerald-600/15">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Live
            </span>
          </div>

          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-neutral-500">
                Current occupancy
              </p>
              <p className="mt-1 text-2xl leading-none font-semibold tracking-tight text-neutral-950 tabular-nums">
                1,284
              </p>
            </div>
            <span className="rounded-md bg-accent-50 px-2 py-1 text-[11px] font-medium text-accent-700 tabular-nums">
              74% capacity
            </span>
          </div>

          <div className="mt-3">
            <svg
              viewBox="0 0 320 68"
              fill="none"
              className="h-[68px] w-full overflow-visible"
            >
              <defs>
                <linearGradient
                  id="kloudspot-preview-fill"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
                </linearGradient>
              </defs>
              <line
                x1="0"
                y1="16"
                x2="320"
                y2="16"
                stroke="#e5e7eb"
                strokeDasharray="2 3"
              />
              <line
                x1="0"
                y1="40"
                x2="320"
                y2="40"
                stroke="#e5e7eb"
                strokeDasharray="2 3"
              />
              <line x1="0" y1="64" x2="320" y2="64" stroke="#e5e7eb" />
              <path
                d="M0 54 C36 52, 54 42, 86 40 C118 38, 134 22, 168 24 C202 26, 224 12, 256 14 C282 16, 300 28, 320 24 L320 64 L0 64 Z"
                fill="url(#kloudspot-preview-fill)"
              />
              <path
                d="M0 54 C36 52, 54 42, 86 40 C118 38, 134 22, 168 24 C202 26, 224 12, 256 14 C282 16, 300 28, 320 24"
                stroke="#155dfc"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              <circle
                cx="256"
                cy="14"
                r="3.5"
                fill="#ffffff"
                stroke="#155dfc"
                strokeWidth="2"
              />
            </svg>
            <div className="mt-1 flex justify-between text-[10px] text-neutral-400 tabular-nums">
              <span>08:00</span>
              <span>12:00</span>
              <span>16:00</span>
            </div>
          </div>

          <div className="mt-3 divide-y divide-neutral-100 border-t border-neutral-100 pt-1">
            {PREVIEW_ZONES.map((zone) => (
              <div
                key={zone.name}
                className="grid grid-cols-[1fr_auto_auto] items-center gap-3 py-1.5 text-[11px]"
              >
                <span className="truncate font-medium text-neutral-700">
                  {zone.name}
                </span>
                <span className="text-neutral-500 tabular-nums">
                  {zone.count}
                </span>
                <span
                  className={
                    zone.elevated
                      ? "rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700"
                      : "rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-medium text-neutral-600"
                  }
                >
                  {zone.status}
                </span>
              </div>
            ))}
          </div>

          <div className="absolute -right-3 -bottom-4 rounded-lg bg-white px-3 py-2 text-neutral-900 shadow-[0_14px_28px_-6px_rgba(10,24,78,0.38),0_0_0_1px_rgba(15,23,42,0.06)]">
            <p className="text-[10px] font-medium text-neutral-500">
              Avg. dwell
            </p>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-xs font-semibold tracking-tight text-neutral-950 tabular-nums">
                14.2 min
              </span>
              <span className="text-[10px] text-neutral-500">6 zones</span>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-10 mx-auto my-auto w-full max-w-[420px] pt-8 text-center">
        <p className="text-balance text-[17px] leading-relaxed font-medium tracking-[-0.01em] text-white">
          Monitor live occupancy, footfall trends, and zone dwell times across
          every site in real time.
        </p>

        <div className="mt-7 grid grid-cols-3 gap-5 border-t border-white/15 pt-6">
          {PILLARS.map((pillar) => (
            <div key={pillar.title}>
              <p className="text-sm font-semibold tracking-tight text-white">
                {pillar.title}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-blue-100/90">
                {pillar.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-[400px] grid-cols-3 gap-x-4 gap-y-3 pt-4">
        {CAPABILITIES.map(({ label, icon: Icon }) => (
          <div
            key={label}
            className="flex items-center justify-center gap-1.5 text-xs font-medium text-blue-100/85"
          >
            <Icon aria-hidden className="size-3.5 shrink-0 opacity-85" />
            <span>{label}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
