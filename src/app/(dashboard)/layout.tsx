"use client";

import type { ReactNode } from "react";
import { SessionGate } from "@/features/auth/session-gate";
import { AppShell } from "@/features/dashboard/app-shell";
import { DashboardProvider } from "@/features/dashboard/dashboard-context";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <SessionGate route="protected">
      <DashboardProvider>
        <AppShell>{children}</AppShell>
      </DashboardProvider>
    </SessionGate>
  );
}
