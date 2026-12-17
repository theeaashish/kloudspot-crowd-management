import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";
import { environmentManager } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { apiClient } from "@/lib/axios";
import { getQueryClient } from "@/lib/query";
import {
  getAuthorization,
  getSessionId,
  getSessionStatus,
  logout,
  setSession,
} from "@/features/auth/session";
import { getSites } from "@/features/sites/api";
import { siteKeys } from "@/features/sites/query-keys";

const { adapter, baseURL } = apiClient.defaults;
const originalWindow = globalThis.window;
beforeAll(() => {
  globalThis.window = globalThis;
  environmentManager.setIsServer(() => false);
  apiClient.defaults.baseURL = "https://example.invalid";
});
afterEach(() => {
  logout();
  apiClient.defaults.adapter = adapter;
});
afterAll(() => {
  apiClient.defaults.baseURL = baseURL;
  environmentManager.setIsServer(() => true);
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
});

function rejectUnauthorized(config) {
  throw new AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, undefined, {
    status: 401,
  });
}

test("sites require authorization and protected 401 clears the session and cache", async () => {
  apiClient.defaults.adapter = rejectUnauthorized;
  await expect(getSites()).rejects.toThrow("Sign in");
  setSession(crypto.randomUUID());
  const key = siteKeys.list(getSessionId());
  getQueryClient().setQueryData(key, []);
  let attached = false;
  apiClient.defaults.adapter = (config) => {
    attached = config.headers.get("Authorization") === getAuthorization();
    return rejectUnauthorized(config);
  };
  await expect(getSites()).rejects.toThrow("Unauthorized");
  expect(attached).toBe(true);
  expect(getSessionStatus()).toBe("expired");
  expect(getAuthorization()).toBeUndefined();
  expect(getQueryClient().getQueryData(key)).toBeUndefined();
});

test("a delayed 401 cannot expire a later session even with an identical token", async () => {
  const token = crypto.randomUUID();
  setSession(token);
  const started = Promise.withResolvers();
  const resume = Promise.withResolvers();
  apiClient.defaults.adapter = async (config) => {
    started.resolve();
    await resume.promise;
    return rejectUnauthorized(config);
  };
  const pending = getSites();
  await started.promise;
  logout();
  setSession(token);
  const current = getSessionId();
  resume.resolve();
  await expect(pending).rejects.toThrow("Unauthorized");
  expect(getSessionStatus()).toBe(current);
});

test("logout aborts protected work and a different account gets an empty cache", async () => {
  setSession(crypto.randomUUID());
  const client = getQueryClient();
  const key = siteKeys.list(getSessionId());
  client.setQueryData(key, [{ siteId: "first" }]);
  let aborted = false;
  const pending = client
    .fetchQuery({
      queryKey: key,
      staleTime: 0,
      queryFn: ({ signal }) =>
        new Promise((resolve) => {
          signal.addEventListener("abort", () => {
            aborted = true;
            resolve([]);
          });
        }),
    })
    .catch(() => undefined);
  logout();
  await pending;
  expect(aborted).toBe(true);
  expect(getSessionStatus()).toBeNull();
  setSession(crypto.randomUUID());
  const next = siteKeys.list(getSessionId());
  expect(next).not.toEqual(key);
  expect(client.getQueryData(key)).toBeUndefined();
  expect(client.getQueryData(next)).toBeUndefined();
});
