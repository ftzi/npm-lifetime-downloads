// Formatting and colors match the Shields.io npm downloads badge, so this badge looks like the one it replaces.
// https://github.com/badges/shields/blob/master/services/text-formatters.js
// https://github.com/badges/shields/blob/master/services/npm/npm-downloads.service.js

const metricPrefixes = ["k", "M", "G", "T", "P", "E"] as const;

export type EndpointBadge = {
  schemaVersion: 1;
  label: string;
  message: string;
  color: string;
  isError?: true;
  cacheSeconds?: number;
};

export const formatMetric = (count: number): string => {
  const unitIndex = metricPrefixes.findLastIndex(
    (_, index) => count >= 1000 ** (index + 1)
  );
  if (unitIndex === -1) {
    return String(count);
  }
  const scaled = count / 1000 ** (unitIndex + 1);
  const oneDecimal = scaled.toFixed(1);
  if (scaled < 10 && !oneDecimal.endsWith("0")) {
    return `${oneDecimal}${metricPrefixes[unitIndex]}`;
  }
  const rounded = Math.round(scaled);
  if (rounded < 1000) {
    return `${rounded}${metricPrefixes[unitIndex]}`;
  }
  return `1${metricPrefixes[unitIndex + 1]}`;
};

export const downloadsColor = (count: number): string =>
  count > 0 ? "brightgreen" : "red";
