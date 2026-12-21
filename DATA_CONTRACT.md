# Site data contract (schema v1)

The site's numbers come from two research repos. At build time the deploy
workflow checks out each repo's default branch, runs its exporter, and
`scripts/sync-data.mjs` copies the result into `src/data/`. The JSON files
committed in `src/data/` are the last good snapshot and the fallback.

## Exporter

Each source repo provides `scripts/export_site_data.py`:

```bash
python scripts/export_site_data.py --out <dir>
```

- Run from the repo root. Needs only `numpy`, `pandas`, `pyyaml` (no network,
  no numba, no yfinance, no matplotlib). Must finish in under ~2 minutes.
- Reads committed data and generated outputs in the repo; never fetches.
- Writes one envelope file per dataset into `<dir>`, and nothing else.
- Exits non-zero if it cannot produce a dataset.

## Envelope

```json
{
  "schema_version": 1,
  "name": "lowrisk",
  "source": {
    "repo": "jerry0815/trade_bot",
    "commit": "<git rev-parse HEAD>",
    "generated_at": "2026-12-21T12:00:00Z"
  },
  "data": { "...": "same shape as src/data/<name>.json" }
}
```

## Datasets

| `name` | Exported by | Site file | Used by |
| :--- | :--- | :--- | :--- |
| `tradebot` | trade_bot | `src/data/tradebot.json` | `/trade-bot/`, `/trade-bot/research/` |
| `lowrisk` | trade_bot | `src/data/lowrisk.json` | `/trade-bot/low-risk/` |
| `fire` | fire_plan_simulation | `src/data/fire.json` | `/fire/` |
| `fire_allocation` | fire_plan_simulation | `src/data/fire_allocation.json` | `/fire/#allocation` |

`data` must have the same shape as the committed site file: every key the site
file has, with the same JSON type (number / string / boolean / array / object).
Extra keys are allowed and ignored. Arrays may change length; each element must
match the shape of the site file's first element. A dataset that fails this
check is skipped and the snapshot is kept, with a warning in the build summary.

Conventions inside `data`:

- Labels are Traditional Chinese, as shown on the site.
- Percent values follow the existing file: `tradebot.json` and `lowrisk.json`
  use percent numbers (`9.4` = 9.4%); `fire.json` uses fractions (`0.031`).
  `fire_allocation.json` uses percent numbers except `below` (fraction).
- Money is NTD as a plain number.
- Prose (explanations, conclusions) stays in the site pages, not in data.

## Triggering a rebuild

Each source repo has `.github/workflows/notify-site.yml`: on push to its
default branch it sends a `repository_dispatch` (`event_type: source-updated`)
to `jerry0815/jerry0815.github.io`. That needs a fine-grained token in the
source repo's secret `SITE_DISPATCH_TOKEN` with **Contents: read and write** on
`jerry0815/jerry0815.github.io` only (the dispatches API needs write access).
Without the secret the step is skipped,
and the site still picks up changes from its daily scheduled build.
