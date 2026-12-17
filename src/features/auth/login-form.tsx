"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { Check, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLogin, useSessionStatus } from "./hooks";
import { loginSchema } from "./schemas";
import type { LoginRequest } from "./types";

function loginError(error: unknown) {
  if (isAxiosError(error)) {
    if (error.response?.status === 401)
      return "Incorrect email or password. Try again.";
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT")
      return "Sign-in timed out. Try again.";
    if (error.code === "ERR_NETWORK")
      return "Unable to connect. Check your connection and try again.";
    if (error.response && error.response.status >= 500)
      return "The sign-in service is unavailable. Try again later.";
  }
  return "Unable to sign in. Please try again.";
}

export function LoginForm() {
  const [visible, setVisible] = useState(false);
  const [filled, setFilled] = useState(false);
  const fillTimer = useRef<number | undefined>(undefined);
  const session = useSessionStatus();
  const [message, setMessage] = useState(
    session === "expired" ? "Your session expired. Sign in again." : "",
  );
  const login = useLogin();
  const submitting = useRef(false);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<LoginRequest>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => {
    return () => window.clearTimeout(fillTimer.current);
  }, []);

  function fillDemoCredentials() {
    setValue("email", "test@test.com", { shouldDirty: true });
    setValue("password", "1234567890", { shouldDirty: true });
    clearErrors();
    setMessage("");
    setFilled(true);
    window.clearTimeout(fillTimer.current);
    fillTimer.current = window.setTimeout(() => setFilled(false), 1600);
  }

  async function submit(credentials: LoginRequest) {
    if (submitting.current) return;
    submitting.current = true;
    setMessage("");
    try {
      await login.mutateAsync(credentials);
      reset();
      setVisible(false);
    } catch (error) {
      setMessage(loginError(error));
    } finally {
      login.reset();
      submitting.current = false;
    }
  }

  const busy = isSubmitting || login.isPending;
  return (
    <form
      noValidate
      method="post"
      onSubmit={(event) => handleSubmit(submit)(event)}
      onChange={() => {
        setMessage("");
        setFilled(false);
      }}
      className="grid gap-4"
    >
      <div className="grid gap-1.5">
        <Label
          htmlFor="email"
          className="text-[13px] font-medium text-neutral-800"
        >
          Email
        </Label>
        <Input
          {...register("email")}
          id="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          required
          placeholder="you@company.com"
          readOnly={busy}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
          className="border-neutral-300 bg-white px-2.5 shadow-2xs transition-[border-color,box-shadow,background-color] hover:border-neutral-400/80"
        />
        {errors.email && (
          <p role="alert" id="email-error" className="text-xs text-destructive">
            {errors.email.message}
          </p>
        )}
      </div>
      <div className="grid gap-1.5">
        <Label
          htmlFor="password"
          className="text-[13px] font-medium text-neutral-800"
        >
          Password
        </Label>
        <div className="relative">
          <Input
            {...register("password")}
            id="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            enterKeyHint="done"
            required
            placeholder="Enter your password"
            readOnly={busy}
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? "password-error" : undefined}
            className="border-neutral-300 bg-white ps-2.5 pe-9 shadow-2xs transition-[border-color,box-shadow,background-color] hover:border-neutral-400/80"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute inset-y-0 end-0.5 my-auto size-7 rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
          >
            {visible ? (
              <EyeOff aria-hidden className="size-3.5" />
            ) : (
              <Eye aria-hidden className="size-3.5" />
            )}
          </Button>
        </div>
        {errors.password && (
          <p
            role="alert"
            id="password-error"
            className="text-xs text-destructive"
          >
            {errors.password.message}
          </p>
        )}
      </div>
      {message && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {message}
        </p>
      )}
      <Button
        type="submit"
        disabled={busy}
        className="login-submit mt-1 w-full disabled:text-slate-700"
      >
        {busy && (
          <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
        )}
        {busy ? "Signing in…" : "Sign in"}
      </Button>
      <div className="mt-2 space-y-3">
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-neutral-200/90" />
          <span className="text-[11px] font-medium text-neutral-400">
            Demo account
          </span>
          <span className="h-px flex-1 bg-neutral-200/90" />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200/90 bg-neutral-50/60 px-3 py-2.5 transition-colors hover:border-neutral-300/90 hover:bg-neutral-50">
          <div className="min-w-0 space-y-0.5 font-sans">
            <p className="truncate text-[13px] leading-5 font-medium text-neutral-900 select-all">
              test@test.com
            </p>
            <p className="text-xs leading-4 text-neutral-500">
              Password{" "}
              <span className="font-medium text-neutral-700 tabular-nums select-all">
                1234567890
              </span>
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={fillDemoCredentials}
            className="shrink-0 bg-white px-2.5 text-xs font-medium text-neutral-700 shadow-2xs hover:bg-neutral-100 hover:text-neutral-900"
          >
            {filled && (
              <Check aria-hidden className="size-3 text-emerald-600" />
            )}
            {filled ? "Filled" : "Fill"}
          </Button>
        </div>
      </div>
    </form>
  );
}
