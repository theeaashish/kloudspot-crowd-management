import { environmentManager, QueryClient } from "@tanstack/react-query";
import { isAxiosError, isCancel } from "axios";

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: environmentManager.isServer() ? Infinity : 5 * 60_000,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
        retry(failureCount, error) {
          if (failureCount >= 1 || isCancel(error) || !isAxiosError(error)) {
            return false;
          }

          return (
            (error.response?.status ?? 0) >= 500 ||
            error.code === "ERR_NETWORK" ||
            error.code === "ECONNABORTED" ||
            error.code === "ETIMEDOUT"
          );
        },
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

export function getQueryClient() {
  if (environmentManager.isServer()) return createQueryClient();
  return (browserQueryClient ??= createQueryClient());
}
