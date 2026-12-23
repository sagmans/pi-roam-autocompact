# AGENTS.md

Guidance for coding agents in this repository. [README.md](README.md) is the
user-facing source of truth for behavior and installation; keep it true when
behavior changes.

`sagmans.autocompact` (package `sagmans-pi-roam-autocompact`) gives Durable a
fixed-token compaction policy for every session. It supports Pi Roam
`^1.10.0`, needs Node `>=26.15.1`, and is installed from GitHub; no npm
package is published.

| Path | Purpose |
| --- | --- |
| `plugin.ts` | Pi Roam plugin entry and name maker (`sagmans.autocompact`). |
| `worker.ts` | Worker facet contributing the `compaction` run setting. |
| `policy.ts` | Config parsing, validation, and trigger/reserve arithmetic. |
| `autocompact.json` | Plugin configuration loaded at runtime. |
| `test/policy.test.ts` | Trigger, reserve, override and config validation tests. |
| `test/worker.test.ts` | Worker registration tests on a test server. |
| `scripts/setup-hooks` | Enables the tracked Git hooks on a clone. |
| `scripts/check-release.mjs` | Verifies package, plugin, lockfile, changelog and README release metadata. |

## Checks

- Install locked dependencies with `npm install --ignore-scripts` (or
  `npm ci --ignore-scripts` on a fresh clone).
- `npm run check` runs TypeScript, Biome, `pi-roam plugin check` and the
  release metadata check (`scripts/check-release.mjs`); it needs Node 26.15.1
  or newer on `PATH`.
- `npm test` runs the policy and worker suites.
- Run `scripts/setup-hooks` once after cloning. Never use `--no-verify`.
  `pre-commit` runs staged Biome and shell lint; `pre-push` runs
  `npm run check`, `npm test`, shell lint, lockfile, audit, signature and pack
  gates plus the shared secret, dependency, SAST, complexity and duplication
  scanners.
- Commit with `git commit -s -S -m "<subject>" -m "<why>"` and follow
  `.githooks/GIT_CONVENTION.md`.

## Boundaries

- Keep the fixed-trigger arithmetic in `policy.ts` pure and in sync with
  README.md: `trigger = min(thresholdTokens, floor(contextWindow ×
  thresholdRatio))` and `reserve = max(0, contextWindow − trigger)`.
- Config validation must fail closed on unknown fields, wrong types or
  out-of-range values; a model not in `models` keeps Durable's default reserve
  (16,384).
- Match model overrides by model id alone across Durable's
  `"provider/modelId"` keys; never store or depend on a provider thing id.
- Do not add manual-compaction or resume handling that Durable already owns.
- Never track `.npmrc`: Pi Roam refuses a plugin source that carries one at
  its install top. Keep the local `min-release-age` guard ignored.
- Do not change the MIT-NC license or attribution.

## Releases

GitHub is the only distribution channel; do not publish to npm. Before
committing a release, keep `package.json`, `plugin.json` and
`package-lock.json` versions equal, update the README install pins, and add a
versioned entry to `CHANGELOG.md`. The release metadata check in
`npm run check` verifies these stay in sync. After pushing to `main`, create a
signed annotated tag (`git tag -s vX.Y.Z -m "..."`), verify it with
`git tag -v`, push only the tag, then publish a GitHub Release with the
changelog notes and pinned install command. Never rewrite a pushed tag.
