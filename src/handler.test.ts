import { expect } from "bun:test";

import { handleRequest } from "./handler.js";
import { fakeNpm, notFoundResponse, pointResponse } from "./test-npm.js";
import { test } from "./test-reporter.js";

const now = new Date("2026-11-17T15:30:00Z");
const dayCache =
  "public, max-age=86400, stale-while-revalidate=604800, stale-if-error=604800";

const pathRequest = (path: string): Request =>
  new Request(`https://example.test${path}`);

test("answers with the lifetime downloads badge, cached for a day", async () => {
  const npm = fakeNpm((request) => pointResponse(request, 1_000_000));
  const response = await handleRequest({
    request: pathRequest("/react"),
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

test("reads a scoped package name written plainly or percent-encoded", async () => {
  const answers = await Promise.all(
    ["/@types/node", "/%40types%2Fnode"].map(async (path) => {
      const npm = fakeNpm((request) => pointResponse(request, 1));
      const response = await handleRequest({
        request: pathRequest(path),
        now,
        fetchJson: npm.fetchJson,
      });
      return {
        status: response.status,
        askedFor: new Set(npm.requests.map(({ packageName }) => packageName)),
      };
    })
  );
  const expected = { status: 200, askedFor: new Set(["@types/node"]) };
  expect(answers).toEqual([expected, expected]);
});

test("caches a package npm does not know for a day too", async () => {
  const npm = fakeNpm(notFoundResponse);
  const response = await handleRequest({
    request: pathRequest("/made-up-name"),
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

test("answers an invalid or badly encoded name without asking npm", async () => {
  const answers = await Promise.all(
    ["/..%2Fsecrets", "/%E0%A4%A"].map(async (path) => {
      const npm = fakeNpm(notFoundResponse);
      const response = await handleRequest({
        request: pathRequest(path),
        now,
        fetchJson: npm.fetchJson,
      });
      const body: unknown = await response.json();
      return {
        npmRequests: npm.requests.length,
        cacheControl: response.headers.get("cache-control"),
        body,
      };
    })
  );
  const expected = {
    npmRequests: 0,
    cacheControl: dayCache,
    body: {
      schemaVersion: 1,
      label: "downloads",
      message: "invalid package name",
      color: "lightgrey",
      isError: true,
      cacheSeconds: 86_400,
    },
  };
  expect(answers).toEqual([expected, expected]);
});

test("sends the home page to the project on GitHub", async () => {
  const npm = fakeNpm(notFoundResponse);
  const response = await handleRequest({
    request: pathRequest("/"),
    now,
    fetchJson: npm.fetchJson,
  });
  expect(npm.requests).toEqual([]);
  expect(response.status).toBe(302);
  expect(response.headers.get("location")).toBe(
    "https://github.com/ftzi/npm-lifetime-downloads"
  );
});

test("answers an npm failure with an uncached server error", async () => {
  const npm = fakeNpm(() => new Response("unavailable", { status: 503 }));
  const response = await handleRequest({
    request: pathRequest("/react"),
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
