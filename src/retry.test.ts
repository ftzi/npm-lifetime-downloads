import { expect } from "bun:test";

import { dayRanges, fetchLifetimeDownloads } from "./downloads.js";
import type { FetchJson } from "./downloads.js";
import { retryingFetch } from "./retry.js";
import type { Sleep } from "./retry.js";
import { fakeNpm, pointResponse } from "./test-npm.js";
import type { NpmRequest } from "./test-npm.js";
import { test } from "./test-reporter.js";

const now = new Date("2026-11-17T15:30:00Z");
const url =
  "https://api.npmjs.org/downloads/point/2015-01-10:2016-05-23/moment";

type Wait = { ms: number; signal: AbortSignal | undefined };

const recordingSleep = (): { sleep: Sleep; waits: Wait[] } => {
  const waits: Wait[] = [];
  return {
    sleep: async (ms, signal) => {
      waits.push({ ms, signal });
      await Promise.resolve();
    },
    waits,
  };
};

// Answers each request with the next response in `responses`.
const scriptedFetch = (
  responses: Response[]
): { fetchJson: FetchJson; requestCount: () => number } => {
  let requestCount = 0;
  const fetchJson: FetchJson = async () => {
    const response = responses.at(requestCount);
    requestCount += 1;
    if (response === undefined) {
      throw new Error(`Unexpected request ${requestCount}`);
    }
    await Promise.resolve();
    return response;
  };
  return { fetchJson, requestCount: () => requestCount };
};

const busy = (status: number, retryAfter?: string): Response =>
  new Response("busy", {
    status,
    headers: retryAfter === undefined ? {} : { "retry-after": retryAfter },
  });

test("retries a busy answer after about 0.5 s, then after about 1.5 s, until npm answers", async () => {
  const npm = scriptedFetch([busy(429), busy(503), Response.json({})]);
  const { sleep, waits } = recordingSleep();
  const signal = AbortSignal.timeout(10_000);
  const response = await retryingFetch({ fetchJson: npm.fetchJson, sleep })(
    url,
    { signal }
  );
  expect(response.status).toBe(200);
  expect(npm.requestCount()).toBe(3);
  expect(waits).toHaveLength(2);
  const [first, second] = waits;
  expect(first?.ms).toBeGreaterThanOrEqual(500);
  expect(first?.ms).toBeLessThanOrEqual(750);
  expect(second?.ms).toBeGreaterThanOrEqual(1500);
  expect(second?.ms).toBeLessThanOrEqual(2250);
  expect(waits.every((wait) => wait.signal === signal)).toBe(true);
});

test("waits as long as npm asks, up to 3 seconds", async () => {
  const npm = scriptedFetch([
    busy(429, "2"),
    busy(429, "60"),
    Response.json({}),
  ]);
  const { sleep, waits } = recordingSleep();
  await retryingFetch({ fetchJson: npm.fetchJson, sleep })(url, {});
  expect(waits.map((wait) => wait.ms)).toEqual([2000, 3000]);
});

test("returns npm's last busy answer after 2 retries", async () => {
  const npm = scriptedFetch([busy(429), busy(429), busy(429)]);
  const { sleep } = recordingSleep();
  const response = await retryingFetch({ fetchJson: npm.fetchJson, sleep })(
    url,
    {}
  );
  expect(response.status).toBe(429);
  expect(npm.requestCount()).toBe(3);
});

test("never retries other answers, such as a package npm does not know", async () => {
  const npm = scriptedFetch([new Response("not found", { status: 404 })]);
  const { sleep, waits } = recordingSleep();
  const response = await retryingFetch({ fetchJson: npm.fetchJson, sleep })(
    url,
    {}
  );
  expect(response.status).toBe(404);
  expect(npm.requestCount()).toBe(1);
  expect(waits).toHaveLength(0);
});

// Answers each range with 429 for its first `failures` requests, then with its downloads.
const busyThenCounts = (
  failures: number
): ((request: NpmRequest) => Response) => {
  const seen = new Map<string, number>();
  return (request) => {
    const count = (seen.get(request.start) ?? 0) + 1;
    seen.set(request.start, count);
    return count <= failures ? busy(429) : pointResponse(request, 1000);
  };
};

test("counts every range when npm first answers that it is busy", async () => {
  const npm = fakeNpm(busyThenCounts(2));
  const { sleep } = recordingSleep();
  const result = await fetchLifetimeDownloads({
    packageName: "moment",
    now,
    fetchJson: retryingFetch({ fetchJson: npm.fetchJson, sleep }),
  });
  const rangeCount = dayRanges(now).length;
  expect(result).toEqual({ found: true, downloads: 1000 * rangeCount });
  expect(npm.requests).toHaveLength(3 * rangeCount);
});

test("fails the count when npm stays busy through every retry", async () => {
  const npm = fakeNpm(busyThenCounts(3));
  const { sleep } = recordingSleep();
  try {
    await fetchLifetimeDownloads({
      packageName: "moment",
      now,
      fetchJson: retryingFetch({ fetchJson: npm.fetchJson, sleep }),
    });
    throw new Error("Expected npm's busy answers to fail the count");
  } catch (error) {
    expect(String(error)).toContain("answered 429");
  }
});
