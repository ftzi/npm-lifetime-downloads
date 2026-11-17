import { expect } from "bun:test";

import { isValidPackageName } from "./package-name.js";
import { test } from "./test-reporter.js";

test("accepts plain, scoped, dotted, and legacy uppercase package names", () => {
  for (const name of [
    "react",
    "@types/node",
    "lodash.get",
    "JSONStream",
    "a".repeat(214),
  ]) {
    expect(isValidPackageName(name)).toBe(true);
  }
});

test("rejects names npm cannot have", () => {
  for (const name of [
    "",
    ".hidden",
    "_private",
    "../etc",
    "@scope",
    "@scope/",
    "a/b",
    "a b",
    "a?b",
    "a".repeat(215),
  ]) {
    expect(isValidPackageName(name)).toBe(false);
  }
});
