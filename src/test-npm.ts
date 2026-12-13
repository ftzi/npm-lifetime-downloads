import type { FetchJson } from "./downloads.js";

const urlPattern =
  /\/downloads\/point\/(?<start>\d{4}-\d{2}-\d{2}):(?<end>\d{4}-\d{2}-\d{2})\/(?<packageName>.+)$/u;

export type NpmRequest = { start: string; end: string; packageName: string };

// A stand-in for the npm downloads API: `answer` decides the response for each requested range.
export const fakeNpm = (
  answer: (request: NpmRequest) => Response
): { fetchJson: FetchJson; requests: NpmRequest[] } => {
  const requests: NpmRequest[] = [];
  const fetchJson: FetchJson = async (url) => {
    const groups = urlPattern.exec(url)?.groups;
    if (
      groups?.start === undefined ||
      groups.end === undefined ||
      groups.packageName === undefined
    ) {
      throw new Error(`Unexpected npm URL ${url}`);
    }
    const request = {
      start: groups.start,
      end: groups.end,
      packageName: groups.packageName,
    };
    requests.push(request);
    // Like a real request, the answer arrives after the caller's synchronous work.
    await Promise.resolve();
    return answer(request);
  };
  return { fetchJson, requests };
};

export const pointResponse = (
  { start, end, packageName }: NpmRequest,
  downloads: number
): Response => Response.json({ downloads, start, end, package: packageName });

export const notFoundResponse = ({ packageName }: NpmRequest): Response =>
  Response.json({ error: `package ${packageName} not found` }, { status: 404 });
