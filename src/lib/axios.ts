import axios from "axios";
import {
  getAuthorization,
  expireSession,
  getSessionId,
} from "@/features/auth/session";

export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  allowAbsoluteUrls: false,
  timeout: 15_000,
  redact: ["authorization", "data"],
});

const requestSessions = new WeakMap<object, number | null>();

apiClient.interceptors.request.use((config) => {
  if (!config.baseURL) throw new Error("NEXT_PUBLIC_API_URL is required.");

  if (
    config.url === "/api/sites" ||
    config.url?.startsWith("/api/analytics/")
  ) {
    const authorization = getAuthorization();
    if (!authorization) throw new Error("Sign in to access this data.");
    requestSessions.set(config, getSessionId());
    config.headers.setAuthorization(authorization);
  }
  return config;
});

apiClient.interceptors.response.use(undefined, (error: unknown) => {
  if (axios.isAxiosError(error)) {
    const authorization = error.config?.headers.get("Authorization");
    // A late 401 from an earlier session must not sign out a new user.
    if (
      error.response?.status === 401 &&
      authorization &&
      error.config &&
      requestSessions.get(error.config) === getSessionId() &&
      authorization === getAuthorization()
    ) {
      expireSession();
    }
    if (error.config) {
      error.config.headers.delete("Authorization");
      delete error.config.data;
    }
  }
  return Promise.reject(error);
});
