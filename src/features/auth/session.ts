import { getQueryClient } from "@/lib/query";

// Only the non-secret session number is exposed to React and query keys.
let sessionNumber = 0;
let expiryTimer: number | undefined;
type Session = { id: number; authorization: string };
let session: Session | "expired" | null = null;
let pendingLogin: AbortController | undefined;
const listeners = new Set<() => void>();

export function getAuthorization() {
  return session && session !== "expired" ? session.authorization : undefined;
}

export function getAuthToken() {
  if (!session || session === "expired") return undefined;
  return session.authorization.replace(/^Bearer\s+/i, "");
}

export function getSessionId() {
  return session && session !== "expired" ? session.id : null;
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

export function setSession(token: string | null, wasExpired = false) {
  window.clearTimeout(expiryTimer);
  cancelPendingLogin();
  session = token
    ? { id: ++sessionNumber, authorization: `Bearer ${token}` }
    : wasExpired
      ? "expired"
      : null;
  if (token) scheduleExpiry(token);
  getQueryClient().removeQueries({ queryKey: ["protected"] });
  listeners.forEach((listener) => listener());
}

export function logout() {
  setSession(null);
}

export function getSessionStatus() {
  return session === "expired" ? session : getSessionId();
}

export function expireSession() {
  setSession(null, true);
}

// exp is only a hint for ending the UI session. Authorization remains server-side.
function scheduleExpiry(token: string) {
  try {
    const payload = token
      .split(".")[1]
      .replaceAll("-", "+")
      .replaceAll("_", "/");
    const { exp } = JSON.parse(atob(payload));
    if (!Number.isFinite(exp)) return;

    const check = () => {
      const remaining = exp * 1000 - Date.now();
      if (remaining <= 0) expireSession();
      else
        expiryTimer = window.setTimeout(
          check,
          Math.min(remaining, 2_147_483_647),
        );
    };
    check();
  } catch {
    // A token without a readable expiry is handled by the protected 401 interceptor.
  }
}
