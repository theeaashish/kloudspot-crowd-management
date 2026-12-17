import { Layers } from "lucide-react";
import { LoginForm } from "@/features/auth/login-form";
import { LoginShowcase } from "@/features/auth/login-showcase";
import { SessionGate } from "@/features/auth/session-gate";

export const metadata = { title: "Sign in | Kloudspot" };

export default function Login() {
  return (
    <SessionGate route="login">
      <div className="grid min-h-dvh bg-white lg:grid-cols-2">
        <div className="flex flex-col justify-between px-6 py-6 sm:px-10 sm:py-8">
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold tracking-tight text-neutral-950">
              <Layers
                aria-hidden
                className="size-5 text-accent-600"
                strokeWidth={2.25}
              />
              <span>Kloudspot</span>
            </div>
          </header>

          <main className="mx-auto my-auto w-full max-w-[340px] py-10">
            <div
              data-enter
              className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200"
            >
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
                Sign in to Kloudspot
              </h1>
              <p className="mt-1.5 mb-6 text-sm leading-5 text-neutral-600">
                Access your crowd management dashboard.
              </p>
              <LoginForm />
            </div>
          </main>

          <footer className="flex items-center justify-between text-xs text-neutral-500">
            <span>© 2026 Kloudspot</span>
            <span>Crowd Management</span>
          </footer>
        </div>

        <div className="hidden p-3.5 lg:flex">
          <LoginShowcase />
        </div>
      </div>
    </SessionGate>
  );
}
