"use client";

import { useMutation } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { login } from "./api";
import {
  beginLogin,
  getSessionStatus,
  setSession,
  subscribeToSession,
} from "./session";
import type { LoginRequest } from "./types";

export function useSessionId() {
  const session = useSessionStatus();
  return typeof session === "number" ? session : null;
}

export function useSessionStatus() {
  return useSyncExternalStore(
    subscribeToSession,
    getSessionStatus,
    () => undefined,
  );
}

export function useLogin() {
  return useMutation({
    mutationFn: async (credentials: LoginRequest) => {
      const signal = beginLogin();
      const { token } = await login(credentials, signal);
      signal.throwIfAborted();
      setSession(token);
    },
    networkMode: "always",
    gcTime: 0,
    retry: false,
  });
}
