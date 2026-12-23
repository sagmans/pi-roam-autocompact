# Auto-compact

A Pi Roam plugin that compacts a session's context at a **fixed token limit**
instead of a share of the model's window, so a model with a million-token
window does not run to a million tokens before anything happens.

It is the Pi Roam counterpart of the Pi CLI auto-compact extension, with the
same trigger arithmetic:

```text
trigger  = min(thresholdTokens, floor(contextWindow × thresholdRatio))
reserve  = max(0, contextWindow − trigger)
```

Pi Roam runs Durable's compaction policy, whose blocking threshold is
`contextWindow − reserveTokens`. The plugin gives a reserve per model, so each
model's threshold lands at the trigger above.

## Install

Requires Pi Roam `^1.10.0` and `git` on the machine running Pi Roam.
No npm package is published; install the pinned GitHub release (omit
`@v0.1.1` to follow `main`):

```sh
pi-roam plugin install git:github.com/sagmans/pi-roam-autocompact@v0.1.1 --yes
```

The same source can be added on the Plugins page.

## Configure

`autocompact.json`, in this folder:

| Field | Default | Meaning |
| --- | --- | --- |
| `thresholdTokens` | `250000` | The hard limit. Compaction starts above it. |
| `thresholdRatio` | `0.8` | A cap for small windows: the trigger is never above this share of the window. |
| `keepRecentTokens` | `20000` | Approximate size of the recent context a summary keeps verbatim. |
| `backgroundTokens` | `0` | How far below the threshold background compaction starts. |
| `models` | `{}` | Each model's context window, by model id (`deepseek-v4-pro`); the shipped file lists known models and `{}` applies when the field is omitted. |

`backgroundTokens: 0` compacts at the threshold, blocking the turn: the
hardest reading of the limit. `backgroundTokens: 32768` starts the summary in
the background 32k below the blocking threshold and blocks at the threshold,
as the Pi CLI extension did.

A model not in `models` keeps Durable's default reserve (16,384), so it
compacts late rather than at a negative threshold. Add its id and window when
you use a new model.

The model ids and windows are the values returned by
`pi__providers__model_provider__models` in a session (each row's
`models[].model` and `models[].contextWindow`). The provider id in that answer
is a thing id and is deliberately not part of the configuration: Durable keys
overrides `"provider/modelId"`, and the plugin matches on the model id alone,
so remaking a provider thing does not stop the policy from matching.

## What it does not do

- It does not disable manual compaction (`/compact`, **Compact context…**):
  Durable's `enabled` only governs threshold and overflow compaction. Avoid
  the manual command if you need the fixed limit to be the only trigger.
- The plugin adds no resume logic of its own. A blocking compaction is owned
  by the generation that needed it, so the run continues by itself once the
  summary is in; a background compaction runs outside the run; and the
  session's start pass resumes a pending compaction after a restart.
- Its token count is Durable's estimate, not the provider's tokenizer, so the
  limit is approximate.
- `reserveTokens` also caps the summary request's `max_tokens` (0.8 × reserve,
  limited by the model's maximum output), so a large reserve gives the
  summarizer a generous cap.

## Develop

`npm run check` needs Node 26.15.1 or newer (Pi Roam's `plugin check`). Run
`scripts/setup-hooks` once after cloning to enable the Git hooks.

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
```

## Contributing

Public bug reports are welcome; external contributions are not accepted. See
[CONTRIBUTING.md](CONTRIBUTING.md). Report security issues privately per
[SECURITY.md](SECURITY.md).

## License

MIT No-Claude License (MIT-NC), see [LICENSE](LICENSE).
