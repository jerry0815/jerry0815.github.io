# Jerry's personal site

Static site built with [Astro](https://astro.build) + [Chart.js](https://www.chartjs.org), deployed to GitHub Pages.

| Page | Path | Source data |
| --- | --- | --- |
| Home | `/` | `src/data/tradebot.json` + `src/data/fire.json` |
| Trade Bot strategy | `/trade-bot/` | `src/data/tradebot.json` ([`jerry0815/trade_bot`](https://github.com/jerry0815/trade_bot)) |
| Trend strategy in 3 scenarios | `/trade-bot/scenarios/` | `src/data/tradebot.json` + `src/data/lowrisk.json` |
| Research: why SMA | `/trade-bot/research/` | `src/data/tradebot.json` |
| Risk dashboard & leverage | `/trade-bot/risk/` | `src/data/risk_dashboard.json` |
| Low-risk variant | `/trade-bot/low-risk/` | `src/data/lowrisk.json` |
| FIRE plan study | `/fire/` | `src/data/fire.json` + `src/data/fire_allocation.json` ([`jerry0815/fire_plan_simulation`](https://github.com/jerry0815/fire_plan_simulation)) |

## Develop

```bash
npm install
npm test         # runs sync-data unit tests
npm run dev      # http://localhost:4321
npm run build    # outputs to dist/
```

## Updating content & data sync

- Structured research numbers live in `src/data/{tradebot,lowrisk,risk_dashboard,fire,fire_allocation}.json` (committed snapshots serve as the fallback and schema reference; `src/data/sources.json` records the synced source commits at build time).
- At deploy time, `.github/workflows/deploy.yml` checks out `jerry0815/trade_bot` and `jerry0815/fire_plan_simulation`, runs each repo's `scripts/export_site_data.py`, and syncs the outputs with `npm run sync-data -- <dir1> <dir2>`. See [DATA_CONTRACT.md](DATA_CONTRACT.md) for the schema v1 contract.
- Chart colors are CSS variables (`--series-1..4`) in `src/styles/global.css`, with light & dark values.

## Deploy

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on:
- every push to `main`
- `repository_dispatch` (`source-updated`) triggered by `notify-site.yml` in `trade_bot` or `fire_plan_simulation`
- daily schedule (`17 3 * * *` UTC) and manual `workflow_dispatch`

In the repo: **Settings → Pages → Source: GitHub Actions**. The workflow sets the `base` path automatically, so it works both as a user site (`jerry0815.github.io`) and a project site.
