// Every checkout runs its own hooks. Worktrees share one Git config unless worktree config is on,
// so a hooks path set without it would point every worktree at this checkout's hooks.
await Bun.$`git config --local extensions.worktreeConfig true`;
await Bun.$`git config --worktree core.hooksPath scripts/git-hooks`;
