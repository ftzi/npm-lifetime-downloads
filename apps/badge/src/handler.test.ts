import { expect } from "bun:test";

import { handleBadgeRequest } from "./handler.js";
import { fakeNpm, notFoundResponse, pointResponse } from "./test-npm.js";
import { test } from "./test-reporter.js";

const now = new Date("2026-11-17T15:30:00Z");
const dayCache =
  "public, s-maxage=86400, stale-while-revalidate=604800, stale-if-error=604800";

const badgeRequest = (packageName: string): Request =>
  new Request(
    `https://example.test/api/badge?package=${encodeURIComponent(packageName)}`
  );

test("answers with the lifetime downloads badge, cached for a day", async () => {
  const npm = fakeNpm((request) => pointResponse(request, 1_000_000));
  const response = await handleBadgeRequest({
    request: badgeRequest("react"),
    now,
    fetchJson: npm.fetchJson,
  });
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe(dayCache);
  expect(await response.json()).toEqual({
    schemaVersion: 1,
    label: "downloads",
    message: `${npm.requests.length}M`,
    color: "brightgreen",
    cacheSeconds: 86_400,
  });
});

test("caches a package npm does not know for a day too", async () => {
  const npm = fakeNpm(notFoundResponse);
  const response = await handleBadgeRequest({
    request: badgeRequest("made-up-name"),
    now,
    fetchJson: npm.fetchJson,
  });
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe(dayCache);
  expect(await response.json()).toEqual({
    schemaVersion: 1,
    label: "downloads",
    message: "package not found",
    color: "red",
    isError: true,
    cacheSeconds: 86_400,
  });
});

test("answers an invalid name without asking npm", async () => {
  const npm = fakeNpm(notFoundResponse);
  const response = await handleBadgeRequest({
    request: badgeRequest("../secrets"),
    now,
    fetchJson: npm.fetchJson,
  });
  expect(npm.requests).toEqual([]);
  expect(response.headers.get("cache-control")).toBe(dayCache);
  expect(await response.json()).toMatchObject({
    message: "invalid package name",
    isError: true,
  });
});

test("answers an npm failure with an uncached server error", async () => {
  const npm = fakeNpm(() => new Response("unavailable", { status: 503 }));
  const response = await handleBadgeRequest({
    request: badgeRequest("react"),
    now,
    fetchJson: npm.fetchJson,
  });
  expect(response.status).toBe(502);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toMatchObject({
    message: "npm unavailable",
    isError: true,
  });
});
