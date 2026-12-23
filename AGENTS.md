# AGENTS.md

Guidance for coding agents in this repository. Keep [README.md](README.md)
true when behavior changes.

| Path | Purpose |
| --- | --- |
| `plugin.ts` | Pi Roam plugin entry. |
| `worker.ts` | Worker facet that contributes Durable compaction settings. |
| `policy.ts` | Config loading and trigger arithmetic. |
| `autocompact.json` | Plugin configuration. |
| `test/` | Policy and worker tests. |

## Checks

Run `scripts/setup-hooks` once after cloning. Never use `--no-verify`.
`pre-commit` runs staged Biome and shell lint; `pre-push` runs
`npm run check`, `npm test` and the lockfile, audit, signature and pack gates
plus the shared secret, dependency, SAST, complexity and duplication scanners.
`npm run check` needs Node 26.15.1 or newer. Commit with
`git commit -s -S -m "<subject>" -m "<why>"` and follow
`.githooks/GIT_CONVENTION.md`.
