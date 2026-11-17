import path from "node:path";

// Vercel runs install and build commands with the Bun release in its build container.
// This runs each step with the Bun version package.json pins instead; scripts called from it inherit that Bun.
// https://vercel.com/docs/package-managers#pinning-a-bun-version

const root = path.resolve(import.meta.dir, "..");
const steps: Record<string, string[]> = {
  install: ["install", "--frozen-lockfile"],
  build: ["run", "ok:ci"],
};

const stepName = process.argv[2] ?? "";
const step = steps[stepName];
if (step === undefined) {
  throw new Error(
    `Expected a step name, one of ${Object.keys(steps).join(", ")}`
  );
}

const manifest: unknown = await Bun.file(
  path.join(root, "package.json")
).json();
const packageManager =
  typeof manifest === "object" &&
  manifest !== null &&
  "packageManager" in manifest
    ? manifest.packageManager
    : undefined;
const version =
  typeof packageManager === "string"
    ? /^bun@(?<version>\d+\.\d+\.\d+)$/u.exec(packageManager)?.groups?.version
    : undefined;
if (version === undefined) {
  throw new Error(
    "package.json must pin Bun as packageManager, such as bun@1.4.4"
  );
}

const result = Bun.spawnSync(
  [process.execPath, "x", `bun@${version}`, ...step],
  {
    cwd: root,
    stdio: ["inherit", "inherit", "inherit"],
  }
);
process.exit(result.exitCode);
