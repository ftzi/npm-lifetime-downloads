import path from "node:path";

import { z } from "zod";

// The root tsconfig.json only lists projects, so `bun check -b` checks each with its own options.
// A project missing from that list is never type checked and nothing reports it, so this check fails instead.

const tsconfigSchema = z.object({
  references: z.array(z.object({ path: z.string() })).optional(),
});

const root = path.resolve(import.meta.dir, "..");

const configFile = (reference: string): string =>
  reference.endsWith(".json")
    ? reference
    : path.join(reference, "tsconfig.json");

const collectReferenced = async (
  file: string,
  referenced: Set<string>
): Promise<void> => {
  if (referenced.has(file)) {
    return;
  }
  referenced.add(file);
  // tsconfig files are JSONC: comments and trailing commas are valid.
  const config = tsconfigSchema.parse(
    Bun.JSONC.parse(await Bun.file(file).text())
  );
  await Promise.all(
    (config.references ?? []).map(async (reference) => {
      await collectReferenced(
        configFile(path.resolve(path.dirname(file), reference.path)),
        referenced
      );
    })
  );
};

const referenced = new Set<string>();
await collectReferenced(path.join(root, "tsconfig.json"), referenced);

const projects = [...new Bun.Glob("**/tsconfig.json").scanSync({ cwd: root })]
  .filter((file) => !file.split(path.sep).includes("node_modules"))
  .map((file) => path.join(root, file));
const missing = projects.filter((file) => !referenced.has(file)).toSorted();

if (missing.length > 0) {
  throw new Error(
    `Root tsconfig.json does not reference these projects, so \`bun check -b\` skips them:\n${missing.map((file) => `  ${path.relative(root, file)}`).join("\n")}`
  );
}
