import { AsyncLocalStorage } from "node:async_hooks";

import {
  configure,
  getConsoleSink,
  getJsonLinesFormatter,
} from "@logtape/logtape";
import type { ConsoleFormatter, LogRecord, Sink } from "@logtape/logtape";
import {
  DEFAULT_REDACT_FIELDS,
  JWT_PATTERN,
  redactByField,
  redactByPattern,
} from "@logtape/redaction";
import type { RedactionPatterns } from "@logtape/redaction";

const credentialPatterns: RedactionPatterns = [
  JWT_PATTERN,
  { pattern: /\bBearer\s+[\w.~+/=-]+/giu, replacement: "Bearer [REDACTED]" },
  { pattern: /\bnpm_[A-Za-z0-9]{36}\b/gu, replacement: "[REDACTED]" },
  { pattern: /\bgh[opsu]_[A-Za-z0-9]{36,}\b/gu, replacement: "[REDACTED]" },
];

// The message stays a template; values live in `properties`, where an Error keeps its name, message, and stack.
const jsonLines = getJsonLinesFormatter({ message: "template" });

// Patterns run over the parsed record, so a replacement can never cut through JSON quotes or escapes.
const redactParsed = redactByPattern((record: LogRecord) => {
  const parsed: unknown = JSON.parse(jsonLines(record));
  return [parsed];
}, credentialPatterns);

const formatter: ConsoleFormatter = (record) =>
  redactParsed(record).map((value) => JSON.stringify(value));

export const createLogSink = (output: Console): Sink =>
  redactByField(getConsoleSink({ formatter, console: output }), [
    ...DEFAULT_REDACT_FIELDS,
    /cookie/iu,
  ]);

export const configureObserve = async (): Promise<void> => {
  await configure({
    sinks: { console: createLogSink(console) },
    loggers: [
      {
        category: ["npm-lifetime-downloads"],
        lowestLevel: "info",
        sinks: ["console"],
      },
      {
        category: ["logtape", "meta"],
        lowestLevel: "warning",
        sinks: ["console"],
      },
    ],
    contextLocalStorage: new AsyncLocalStorage<Record<string, unknown>>(),
  });
};
