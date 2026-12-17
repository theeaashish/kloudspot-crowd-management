import { io, type Socket } from "socket.io-client";

export interface CreateSocketOptions {
  baseUrl?: string;
  token: string;
}

export function createRealtimeSocket({
  baseUrl = process.env.NEXT_PUBLIC_API_URL,
  token,
}: CreateSocketOptions): Socket | null {
  if (typeof window === "undefined") return null;
  if (!baseUrl || !token) return null;

  return io(baseUrl, {
    path: "/socket.io",
    auth: { token },
    autoConnect: false,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 10_000,
    timeout: 15_000,
  });
}
