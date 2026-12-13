// This file asserts on the real log sink, so it uses the raw test function instead of the failure log reporter.
import { expect, spyOn, test } from "bun:test";

import type { LogRecord } from "@logtape/logtape";

import { createLogSink } from "./observe.js";

const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl";
const npmToken = `npm_${"a".repeat(36)}`;

test("keeps credentials out of log output and leaves every line valid JSON", () => {
  const lines: string[] = [];
  using _errors = spyOn(console, "error").mockImplementation(
    (...values: unknown[]) => {
      lines.push(values.join(" "));
    }
  );
  const sink = createLogSink(console);
  const failure = new Error(`npm rejected "Bearer ${jwt}"`);
  const record: LogRecord = {
    category: ["npm-lifetime-downloads", "badge"],
    level: "error",
    message: ["Request failed with ", npmToken],
    rawMessage: "Request failed with {detail}",
    properties: {
      detail: npmToken,
      authorization: `Bearer ${jwt}`,
      cookie: "session=abc",
      quoted: `he said "Bearer ${jwt}"`,
      error: failure,
      stack: failure.stack,
    },
    timestamp: Date.parse("2026-11-17T00:00:00Z"),
  };

  sink(record);

  expect(lines).toHaveLength(1);
  const [line = ""] = lines;
  for (const secret of [jwt, npmToken, "session=abc"]) {
    expect(line).not.toContain(secret);
  }
  const parsed: unknown = JSON.parse(line);
  expect(parsed).toMatchObject({
    level: "ERROR",
    message: "Request failed with {detail}",
    properties: {
      detail: "[REDACTED]",
      quoted: 'he said "Bearer [JWT REDACTED]"',
      error: {
        name: "Error",
        message: 'npm rejected "Bearer [JWT REDACTED]"',
      },
    },
  });
  expect(parsed).toHaveProperty(
    "properties.stack",
    expect.stringContaining('Error: npm rejected "Bearer [JWT REDACTED]"\n')
  );
  expect(parsed).not.toHaveProperty("properties.authorization");
  expect(parsed).not.toHaveProperty("properties.cookie");
});
