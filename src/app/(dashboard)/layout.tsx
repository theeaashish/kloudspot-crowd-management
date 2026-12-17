"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { SessionGate } from "@/features/auth/session-gate";
import { logout } from "@/features/auth/session";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <SessionGate route="protected">
      <main className="m-auto grid justify-items-center gap-6 p-6">
        {children}
        <Button variant="outline" className="min-h-11" onClick={logout}>
          Sign out
        </Button>
      </main>
    </SessionGate>
  );
}
