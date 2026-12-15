import { getQueryClient } from "@/lib/query";

// Only the non-secret session number is exposed to React and query keys.
let sessionNumber = 0;
let authorization: string | undefined;
let pendingLogin: AbortController | undefined;
const listeners = new Set<() => void>();

export function getAuthorization() {
  return authorization;
}

export function getSessionId() {
  return authorization ? sessionNumber : null;
}

export function subscribeToSession(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function cancelPendingLogin() {
  if (typeof window === "undefined") {
    throw new Error("Authentication sessions are browser-only.");
  }

  pendingLogin?.abort();
  pendingLogin = undefined;
}

export function beginLogin() {
  cancelPendingLogin();
  pendingLogin = new AbortController();
  return pendingLogin.signal;
}

export function setSession(token: string | null) {
  cancelPendingLogin();
  sessionNumber++;
  authorization = token ? `Bearer ${token}` : undefined;
  getQueryClient().removeQueries({ queryKey: ["protected"] });
  listeners.forEach((listener) => listener());
}

export function logout() {
  setSession(null);
}
