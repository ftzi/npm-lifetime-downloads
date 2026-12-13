import { getLogger } from "@logtape/logtape";

import { downloadsColor, formatMetric } from "./badge.js";
import type { EndpointBadge } from "./badge.js";
import { fetchLifetimeDownloads } from "./downloads.js";
import type { FetchJson } from "./downloads.js";
import { isValidPackageName } from "./package-name.js";

const logger = getLogger(["npm-lifetime-downloads", "badge"]);

const homepage = "https://github.com/ftzi/npm-lifetime-downloads";
const label = "downloads";
// npm updates its counts once a day, so every answer about a package, including "not found", is cached for a day.
const cacheSeconds = 86_400;
// While a fresh copy is fetched, or when npm fails, the last answer keeps being served for up to a week.
const staleSeconds = 604_800;
// max-age rather than s-maxage, because Cloudflare ignores stale-while-revalidate when s-maxage is set.
// https://developers.cloudflare.com/cache/concepts/cache-control/
const cacheControl = `public, max-age=${cacheSeconds}, stale-while-revalidate=${staleSeconds}, stale-if-error=${staleSeconds}`;

// The path is the package name, as in /react, /@types/node, or the percent-encoded /%40types%2Fnode.
const packageNameFromPath = (pathname: string): string => {
  try {
    return decodeURIComponent(pathname.slice(1));
  } catch {
    return "";
  }
};

const badgeResponse = (
  badge: Omit<EndpointBadge, "schemaVersion" | "label" | "cacheSeconds">
): Response =>
  Response.json(
    { schemaVersion: 1, label, cacheSeconds, ...badge } satisfies EndpointBadge,
    { headers: { "cache-control": cacheControl } }
  );

export const handleRequest = async ({
  request,
  now,
  fetchJson,
}: {
  request: Request;
  now: Date;
  fetchJson: FetchJson;
}): Promise<Response> => {
  const { pathname } = new URL(request.url);
  if (pathname === "/") {
    return Response.redirect(homepage, 302);
  }
  const packageName = packageNameFromPath(pathname);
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
    // Field redaction copies an Error without its stack, so the stack travels as its own property and gets pattern redaction.
    // https://logtape.org/manual/redaction
    logger.error(
      "Counting downloads of {packageName} failed ({event}, {source}, {errorId}): {error}\n{stack}",
      () => ({
        event: "npm.downloads.failed",
        source: "server",
        errorId: crypto.randomUUID(),
        packageName,
        error,
        stack: error instanceof Error ? error.stack : undefined,
      })
    );
    // A server error, unlike the 200 answers above, is never cached, so a failed refresh never replaces a cached badge.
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
