// Worktree tools can write their own hooks path, so each commit sets this checkout's again.
import "./setup.ts";

// Git exports variables such as GIT_INDEX_FILE to hooks; the checks must see a plain environment.
const environment = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_"))
);
await Bun.$`bun run ok:ci`.env(environment);
