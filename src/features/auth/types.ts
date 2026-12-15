import type { z } from "zod";
import type { loginResponseSchema, loginSchema } from "./schemas";

export type LoginRequest = z.infer<typeof loginSchema>;
export type LoginResponse = z.infer<typeof loginResponseSchema>;
