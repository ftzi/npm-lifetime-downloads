import { expect } from "bun:test";

import { dayRanges, fetchLifetimeDownloads } from "./downloads.js";
import { fakeNpm, notFoundResponse, pointResponse } from "./test-npm.js";
import { test } from "./test-reporter.js";

const now = new Date("2026-11-17T15:30:00Z");
const dayMs = 86_400_000;

test("covers every day from 2015-01-10 through today without gaps or overlaps", () => {
  const ranges = dayRanges(now);
  expect(ranges[0]).toEqual({ start: "2015-01-10", end: "2016-05-23" });
  expect(ranges.at(-1)?.end).toBe("2026-11-17");
  for (const [index, range] of ranges.entries()) {
    const days = (Date.parse(range.end) - Date.parse(range.start)) / dayMs + 1;
    expect(days).toBeGreaterThan(0);
    expect(days).toBeLessThanOrEqual(500);
    const next = ranges[index + 1];
    if (next !== undefined) {
      expect(Date.parse(next.start) - Date.parse(range.end)).toBe(dayMs);
    }
  }
});

test("sums the downloads of every range", async () => {
  const npm = fakeNpm((request) => pointResponse(request, 1000));
  const result = await fetchLifetimeDownloads({
    packageName: "@scope/name",
    now,
    fetchJson: npm.fetchJson,
  });
  expect(result).toEqual({
    found: true,
    downloads: 1000 * dayRanges(now).length,
  });
  expect(
    npm.requests.every(({ packageName }) => packageName === "@scope/name")
  ).toBe(true);
});

test("reports a package npm does not know as not found", async () => {
  const npm = fakeNpm(notFoundResponse);
  const result = await fetchLifetimeDownloads({
    packageName: "missing",
    now,
    fetchJson: npm.fetchJson,
  });
  expect(result).toEqual({ found: false });
});

test("fails when npm answers with an error", async () => {
  const npm = fakeNpm(() => new Response("unavailable", { status: 503 }));
  try {
    await fetchLifetimeDownloads({
      packageName: "react",
      now,
      fetchJson: npm.fetchJson,
    });
    throw new Error("Expected the npm error to fail the count");
  } catch (error) {
    expect(String(error)).toContain("answered 503");
  }
});

test("fails when npm silently shortens a range instead of counting all of it", async () => {
  const npm = fakeNpm((request) =>
    pointResponse({ ...request, start: "2015-06-01" }, 1000)
  );
  try {
    await fetchLifetimeDownloads({
      packageName: "react",
      now,
      fetchJson: npm.fetchJson,
    });
    throw new Error("Expected the shortened range to fail the count");
  } catch (error) {
    expect(String(error)).toContain("moved the start");
  }
});
