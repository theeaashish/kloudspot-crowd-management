import { Layers } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-[#f5f5f5] px-4 py-12 text-neutral-950">
      <div className="w-full max-w-sm rounded-xl border border-neutral-200/90 bg-white p-6 text-center shadow-xs">
        <div className="mx-auto flex size-9 items-center justify-center rounded-lg bg-accent-50 text-accent-600">
          <Layers aria-hidden className="size-4" strokeWidth={2.25} />
        </div>
        <h1 className="mt-4 text-base font-semibold tracking-tight text-neutral-950">
          Page not found
        </h1>
        <p className="mt-1.5 text-sm text-neutral-500">
          The route you requested does not exist or is unavailable.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Link
            href="/overview"
            className="inline-flex h-8 items-center justify-center rounded-lg bg-button-primary px-3 text-sm font-medium text-white outline-none focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-ring"
          >
            Back to Overview
          </Link>
        </div>
      </div>
    </main>
  );
}
