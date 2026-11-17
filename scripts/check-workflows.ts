import path from "node:path";

import {
  NoOperationTraceWriter,
  parseWorkflow,
} from "@actions/workflow-parser";

const directory = path.resolve(import.meta.dir, "..", ".github", "workflows");
const files = [
  ...new Bun.Glob("**/*.{yml,yaml}").scanSync({ cwd: directory, dot: true }),
].toSorted();

const messages = await Promise.all(
  files.map(async (file) => {
    const content = await Bun.file(path.join(directory, file)).text();
    const result = parseWorkflow(
      { name: file, content },
      new NoOperationTraceWriter()
    );
    return result.context.errors
      .getErrors()
      .map((error) => `${file}: ${error.message}`);
  })
);

const errors = messages.flat();
if (errors.length > 0) {
  throw new Error(
    `GitHub Actions workflow validation failed:\n${errors.join("\n")}`
  );
}
process.stdout.write(
  `Validated ${files.length} GitHub workflow${files.length === 1 ? "" : "s"}.\n`
);
