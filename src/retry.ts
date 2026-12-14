import { getLogger } from "@logtape/logtape";

import type { FetchJson } from "./downloads.js";

const logger = getLogger(["npm-lifetime-downloads", "npm"]);

// npm answers 429 when the shared Cloudflare address it sees sends too many requests. Its limit is not documented
// and passes within moments, so a busy answer is retried after a short wait instead of failing the badge.
const retryDelaysMs = [500, 1500] as const;
const maxRetryAfterMs = 3000;

// Stops early when `signal` aborts, so a wait never outlasts the request time limit.
export type Sleep = (
  ms: number,
  signal: AbortSignal | undefined
) => Promise<void>;

const isBusy = (status: number): boolean => status === 429 || status >= 500;

// Waits up to half a delay longer, so the parallel requests of one badge do not all return at the same moment.
const waitBeforeRetry = (response: Response, delayMs: number): number => {
  const retryAfterSeconds = Number(response.headers.get("retry-after"));
  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
    return Math.min(retryAfterSeconds * 1000, maxRetryAfterMs);
  }
  return Math.round(delayMs * (1 + Math.random() / 2));
};

export const retryingFetch = ({
  fetchJson,
  sleep,
}: {
  fetchJson: FetchJson;
  sleep: Sleep;
}): FetchJson => {
  const attempt = async (
    url: string,
    init: RequestInit,
    retry: number
  ): Promise<Response> => {
    const response = await fetchJson(url, init);
    const delayMs = retryDelaysMs.at(retry);
    if (!isBusy(response.status) || delayMs === undefined) {
      return response;
    }
    await response.body?.cancel();
    const waitMs = waitBeforeRetry(response, delayMs);
    logger.warn(
      "npm answered {status} for {url}, retry {retry} in {waitMs} ms ({event}, {source})",
      () => ({
        event: "npm.request.retry",
        source: "server",
        status: response.status,
        url,
        retry: retry + 1,
        waitMs,
      })
    );
    await sleep(waitMs, init.signal ?? undefined);
    return await attempt(url, init, retry + 1);
  };
  return async (url, init) => await attempt(url, init, 0);
};
