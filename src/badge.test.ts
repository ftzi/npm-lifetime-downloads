import { expect } from "bun:test";

import { downloadsColor, formatMetric } from "./badge.js";
import { test } from "./test-reporter.js";

test("formats counts like the Shields.io downloads badge", () => {
  const cases: [number, string][] = [
    [0, "0"],
    [999, "999"],
    [1000, "1k"],
    [1500, "1.5k"],
    [9960, "10k"],
    [12_345, "12k"],
    [999_499, "999k"],
    [999_500, "1M"],
    [3_965_062, "4M"],
    [7_239_993, "7.2M"],
    [2_500_000_000, "2.5G"],
  ];
  for (const [count, expected] of cases) {
    expect(formatMetric(count)).toBe(expected);
  }
});

test("colors counts like the Shields.io downloads badge", () => {
  const cases: [number, string][] = [
    [0, "red"],
    [1, "brightgreen"],
    [999, "brightgreen"],
    [7_239_993, "brightgreen"],
  ];
  for (const [count, expected] of cases) {
    expect(downloadsColor(count)).toBe(expected);
  }
});
