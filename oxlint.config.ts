import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
  extends: [core],
  // Oxlint does not carry `env` through `extends`.
  env: core.env,
  options: { typeAware: true, typeCheck: true },
  jsPlugins: [
    { name: "@logtape", specifier: "@logtape/lint/eslint" },
    "eslint-plugin-turbo",
  ],
  rules: {
    "typescript/consistent-type-definitions": ["error", "type"],
    "@logtape/no-dynamic-message": "error",
    "@logtape/no-message-interpolation": "error",
    "@logtape/no-unawaited-log": "error",
    "@logtape/no-unrendered-properties": "error",
    "@logtape/prefer-lazy-evaluation": "error",
    "@logtape/require-meta-sink": "error",
    "turbo/no-undeclared-env-vars": "error",
  },
  overrides: [
    {
      files: ["**/*.test.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "bun:test",
                importNames: ["test", "it"],
                message:
                  "Import `test` from ./test-reporter.js so a failing test prints its LogTape records. Only tests that assert on the log sink itself use the raw `bun:test` functions.",
              },
            ],
          },
        ],
      },
    },
    {
      files: [
        "apps/badge/src/observe.test.ts",
        "apps/badge/src/handler-log.test.ts",
      ],
      rules: { "no-restricted-imports": "off" },
    },
  ],
});
