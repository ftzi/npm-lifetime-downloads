import { getLogger } from "@logtape/logtape";

import { downloadsColor, formatMetric } from "./badge.js";
import type { EndpointBadge } from "./badge.js";
import { fetchLifetimeDownloads } from "./downloads.js";
import type { FetchJson } from "./downloads.js";
import { isValidPackageName } from "./package-name.js";

const logger = getLogger(["npm-lifetime-downloads", "badge"]);

const label = "downloads";
// npm updates its counts once a day, so every answer about a package, including "not found", is cached for a day.
const cacheSeconds = 86_400;
// While a fresh copy is fetched, or when npm fails, the last answer keeps being served for up to a week.
const staleSeconds = 604_800;
const cacheControl = `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${staleSeconds}, stale-if-error=${staleSeconds}`;

const badgeResponse = (
  badge: Omit<EndpointBadge, "schemaVersion" | "label" | "cacheSeconds">
): Response =>
  Response.json(
    { schemaVersion: 1, label, cacheSeconds, ...badge } satisfies EndpointBadge,
    { headers: { "cache-control": cacheControl } }
  );

export const handleBadgeRequest = async ({
  request,
  now,
  fetchJson,
}: {
  request: Request;
  now: Date;
  fetchJson: FetchJson;
}): Promise<Response> => {
  const packageName = new URL(request.url).searchParams.get("package") ?? "";
  if (!isValidPackageName(packageName)) {
    return badgeResponse({
      message: "invalid package name",
      color: "lightgrey",
      isError: true,
    });
  }
  try {
    const result = await fetchLifetimeDownloads({
      packageName,
      now,
      fetchJson,
    });
    if (!result.found) {
      return badgeResponse({
        message: "package not found",
        color: "red",
        isError: true,
      });
    }
    return badgeResponse({
      message: formatMetric(result.downloads),
      color: downloadsColor(result.downloads),
    });
  } catch (error) {
    logger.error(
      "Counting downloads of {packageName} failed ({event}, {source}, {errorId}): {error}",
      () => ({
        event: "npm.downloads.failed",
        source: "server",
        errorId: crypto.randomUUID(),
        packageName,
        error,
      })
    );
    // A server error, unlike the 200 answers above, is never cached, and lets the CDN keep serving the last good badge.
    return Response.json(
      {
        schemaVersion: 1,
        label,
        message: "npm unavailable",
        color: "lightgrey",
        isError: true,
      } satisfies EndpointBadge,
      { status: 502, headers: { "cache-control": "no-store" } }
    );
  }
};
