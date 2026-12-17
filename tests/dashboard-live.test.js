import { expect, test } from "bun:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { analyticsKeys } from "@/features/analytics/query-keys";
import { crowdEntryKeys } from "@/features/crowd-entries/query-keys";
import { resolveDashboardRange } from "@/features/dashboard/date-range";

const start = Date.UTC(2026, 11, 17, 9);
const window = {
  siteId: "a",
  timeZone: "UTC",
  preset: "today",
  period: "current",
};
const page = { ...window, pageNumber: 1, pageSize: 20 };

test("rolling bounds advance without emptying mounted analytics and entry queries", async () => {
  const client = new QueryClient();
  let anchor = start;
  const getAnchor = () => anchor;

  for (const preset of ["today", "24h", "7d"]) {
    const range = { ...window, preset };
    const options = (resource, targetRange = range) => ({
      queryKey:
        resource === "entries"
          ? crowdEntryKeys.page(1, { ...page, preset })
          : analyticsKeys[resource](1, targetRange),
      queryFn: async () => resolveDashboardRange(targetRange, getAnchor()),
      staleTime: 30_000,
    });

    for (const resource of [
      "footfall",
      "dwell",
      "occupancy",
      "demographics",
      "entries",
    ]) {
      anchor = start;
      const initial = options(resource);
      const snapshot = await client.fetchQuery(initial);
      const observer = new QueryObserver(client, initial);
      const off = observer.subscribe(() => {});

      anchor = start + 15_000;
      const advancing = client.invalidateQueries({
        queryKey: initial.queryKey,
      });
      expect(observer.getCurrentResult()).toMatchObject({
        data: snapshot,
        isLoading: false,
        isFetching: true,
      });
      await advancing;
      expect(observer.getCurrentResult().data.toUtc).toBe(start + 15_000);
      off();
    }

    // Current and previous queries resolved in the same batch share exact bounds.
    anchor = start + 30_000;
    const batchRange = { ...range, siteId: "b" };
    const batchPrev = { ...batchRange, period: "previous" };
    const [cur, prev] = await Promise.all([
      client.fetchQuery(options("footfall", batchRange)),
      client.fetchQuery(options("footfall", batchPrev)),
    ]);
    if (preset === "today") {
      expect(prev.toUtc).toBe(cur.toUtc - 86_400_000);
    } else {
      expect(prev.toUtc).toBe(cur.fromUtc);
    }
  }
  client.clear();
});

test("live caches isolate sessions, sites, periods, presets, and pagination", () => {
  const key = analyticsKeys.footfall(1, window);
  expect(key).not.toEqual(analyticsKeys.footfall(2, window));
  expect(key).not.toEqual(
    analyticsKeys.footfall(1, { ...window, siteId: "b" }),
  );
  expect(key).not.toEqual(
    analyticsKeys.footfall(1, { ...window, period: "previous" }),
  );
  expect(key).not.toEqual(
    analyticsKeys.footfall(1, { ...window, preset: "24h" }),
  );
  const first = crowdEntryKeys.page(1, page);
  expect(first).not.toEqual(crowdEntryKeys.page(1, { ...page, pageNumber: 2 }));
  expect(first).not.toEqual(crowdEntryKeys.page(1, { ...page, pageSize: 50 }));
});
