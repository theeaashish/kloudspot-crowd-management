"use client";

import { useMutation } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { login } from "./api";
import {
  beginLogin,
  getSessionId,
  setSession,
  subscribeToSession,
} from "./session";
import type { LoginRequest } from "./types";

export function useSessionId() {
  return useSyncExternalStore(subscribeToSession, getSessionId, () => null);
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
