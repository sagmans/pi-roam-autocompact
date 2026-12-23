# Changelog

## [0.1.1]

### Changed

- README.md now documents GitHub installation with a pinned release tag,
  Node 26.15.1, the participation policy and the license; configuration and
  manual-compaction wording were clarified.
- AGENTS.md now maps the source files, validation gates, policy and config
  boundaries, and GitHub-only release process.
- README.md now states the background and blocking thresholds accurately and
  clarifies `models` defaults.
- `npm run check` verifies release metadata (package, plugin, lockfile,
  changelog and README install pins); the package is marked private so
  distribution stays on GitHub.

## [0.1.0]

### Added

- First version: a worker facet giving Durable's `compaction` run settings at
  a fixed token limit, with per-model reserves and `backgroundTokens: 0` by
  default.
