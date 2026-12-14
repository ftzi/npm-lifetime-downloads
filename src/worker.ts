import { setTimeout as delay } from "node:timers/promises";

import { withContext } from "@logtape/logtape";

import { handleRequest } from "./handler.js";
import { configureObserve } from "./observe.js";
import { retryingFetch } from "./retry.js";

configureObserve();

const fetchJson = retryingFetch({
  fetchJson: fetch,
  sleep: async (ms, signal) => {
    await delay(ms, undefined, { signal });
  },
});

export default {
  fetch: async (request: Request): Promise<Response> =>
    await withContext(
      { requestId: crypto.randomUUID() },
      async () => await handleRequest({ request, now: new Date(), fetchJson })
    ),
};
