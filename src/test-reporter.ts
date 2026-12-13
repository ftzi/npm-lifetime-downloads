import { getJsonLinesFormatter } from "@logtape/logtape";
import { createTest } from "@logtape/testing-bun";

// A failing test prints the LogTape records it produced, as JSON Lines; passing tests print nothing.
export const test = createTest({
  formatter: getJsonLinesFormatter(),
  lowestLevel: "debug",
  mode: "on-failure",
});
