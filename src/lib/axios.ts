import axios from "axios";
import { getAuthorization, logout } from "@/features/auth/session";

export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  allowAbsoluteUrls: false,
  timeout: 15_000,
  redact: ["authorization", "data"],
});

apiClient.interceptors.request.use((config) => {
  if (!config.baseURL) throw new Error("NEXT_PUBLIC_API_URL is required.");

  if (config.url?.startsWith("/api/analytics/")) {
    const authorization = getAuthorization();
    if (!authorization) throw new Error("Sign in to access analytics.");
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
      authorization === getAuthorization()
    ) {
      logout();
    }
    if (error.config) {
      error.config.headers.delete("Authorization");
      delete error.config.data;
    }
  }
  return Promise.reject(error);
});
