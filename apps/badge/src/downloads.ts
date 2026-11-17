import { z } from "zod";

// The npm downloads API has no data before this day, and one request covers at most 18 months:
// a longer range silently moves its start forward. https://github.com/npm/registry/blob/main/docs/download-counts.md
const firstDataDay = Date.UTC(2015, 0, 10);
const maxDaysPerRequest = 500;
const dayMs = 86_400_000;
const requestTimeoutMs = 10_000;

const pointSchema = z.object({
  downloads: z.number().int().nonnegative(),
  start: z.string(),
});

export type FetchJson = (url: string, init: RequestInit) => Promise<Response>;

export type LifetimeDownloads =
  | { found: true; downloads: number }
  | { found: false };

export type DayRange = { start: string; end: string };

const isoDay = (time: number): string =>
  new Date(time).toISOString().slice(0, 10);

export const dayRanges = (now: Date): DayRange[] => {
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const ranges: DayRange[] = [];
  for (
    let start = firstDataDay;
    start <= today;
    start += maxDaysPerRequest * dayMs
  ) {
    const end = Math.min(start + (maxDaysPerRequest - 1) * dayMs, today);
    ranges.push({ start: isoDay(start), end: isoDay(end) });
  }
  return ranges;
};

const fetchRangeDownloads = async ({
  packageName,
  range,
  fetchJson,
}: {
  packageName: string;
  range: DayRange;
  fetchJson: FetchJson;
}): Promise<number | undefined> => {
  const period = `${range.start}:${range.end}`;
  const response = await fetchJson(
    `https://api.npmjs.org/downloads/point/${period}/${packageName}`,
    { signal: AbortSignal.timeout(requestTimeoutMs) }
  );
  if (response.status === 404) {
    return undefined;
  }
  if (!response.ok) {
    throw new Error(
      `npm downloads API answered ${response.status} for ${period}`
    );
  }
  const point = pointSchema.parse(await response.json());
  if (point.start !== range.start) {
    throw new Error(
      `npm downloads API moved the start of ${period} to ${point.start}`
    );
  }
  return point.downloads;
};

export const fetchLifetimeDownloads = async ({
  packageName,
  now,
  fetchJson,
}: {
  packageName: string;
  now: Date;
  fetchJson: FetchJson;
}): Promise<LifetimeDownloads> => {
  const counts = await Promise.all(
    dayRanges(now).map(
      async (range) =>
        await fetchRangeDownloads({ packageName, range, fetchJson })
    )
  );
  let downloads = 0;
  for (const count of counts) {
    // npm answers 404 for every range of a package that does not exist.
    if (count === undefined) {
      return { found: false };
    }
    downloads += count;
  }
  return { found: true, downloads };
};
