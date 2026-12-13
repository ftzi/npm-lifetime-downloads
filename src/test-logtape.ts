import { AsyncLocalStorage } from "node:async_hooks";

import { configure, getConsoleSink } from "@logtape/logtape";

// The failure log reporter needs a process-wide LogTape configuration with context storage;
// records outside wrapped failing tests go nowhere, except LogTape's own warnings.
await configure({
  contextLocalStorage: new AsyncLocalStorage<Record<string, unknown>>(),
  loggers: [
    { category: ["logtape", "meta"], lowestLevel: "warning", sinks: ["meta"] },
  ],
  sinks: { meta: getConsoleSink() },
});
