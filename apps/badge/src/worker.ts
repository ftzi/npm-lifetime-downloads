import { withContext } from "@logtape/logtape";

import { handleRequest } from "./handler.js";
import { configureObserve } from "./observe.js";

configureObserve();

export default {
  fetch: async (request: Request): Promise<Response> =>
    await withContext(
      { requestId: crypto.randomUUID() },
      async () =>
        await handleRequest({ request, now: new Date(), fetchJson: fetch })
    ),
};
