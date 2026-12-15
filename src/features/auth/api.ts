import { apiClient } from "@/lib/axios";
import { loginResponseSchema, loginSchema } from "./schemas";
import type { LoginRequest, LoginResponse } from "./types";

export async function login(
  credentials: LoginRequest,
  signal?: AbortSignal,
): Promise<LoginResponse> {
  const { data } = await apiClient.post<unknown>(
    "/api/auth/login",
    loginSchema.parse(credentials),
    { signal },
  );
  return loginResponseSchema.parse(data);
}
