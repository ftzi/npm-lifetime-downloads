import { withContext } from "@logtape/logtape";

import { handleBadgeRequest } from "../src/handler.js";
import { configureObserve } from "../src/observe.js";

await configureObserve();

export default {
  fetch: async (request: Request): Promise<Response> =>
    await withContext(
      { requestId: crypto.randomUUID() },
      async () =>
        await handleBadgeRequest({ request, now: new Date(), fetchJson: fetch })
    ),
};
