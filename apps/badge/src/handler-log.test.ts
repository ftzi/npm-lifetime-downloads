// This file asserts on LogTape records itself, so it uses the raw test function instead of the failure log reporter.
import { expect, test } from "bun:test";

import { withConfig, withContext } from "@logtape/logtape";
import { createLogRecorder } from "@logtape/testing";

import { handleRequest } from "./handler.js";
import { fakeNpm } from "./test-npm.js";

test("records one error with its identifiers, the request, and the original error when npm fails", async () => {
  const recorder = createLogRecorder();
  const npm = fakeNpm(() => new Response("unavailable", { status: 503 }));

  await withConfig(
    {
      sinks: { recorder: recorder.sink },
      loggers: [
        {
          category: ["npm-lifetime-downloads"],
          lowestLevel: "debug",
          sinks: ["recorder"],
        },
      ],
    },
    async () =>
      await withContext(
        { requestId: "request-1" },
        async () =>
          await handleRequest({
            request: new Request("https://example.test/react"),
            now: new Date("2026-11-17T15:30:00Z"),
            fetchJson: npm.fetchJson,
          })
      )
  );

  expect(recorder.records).toHaveLength(1);
  const [record] = recorder.records;
  expect(record?.level).toBe("error");
  expect(record?.properties).toMatchObject({
    event: "npm.downloads.failed",
    source: "server",
    packageName: "react",
    requestId: "request-1",
  });
  expect(typeof record?.properties.errorId).toBe("string");
  const { error } = record?.properties ?? {};
  expect(error).toBeInstanceOf(Error);
  expect(record?.properties.stack).toBe(
    error instanceof Error ? error.stack : undefined
  );
  expect(record?.properties.stack).toContain("answered 503");
});
