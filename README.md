# Jerry's personal site

Static site built with [Astro](https://astro.build) + [Chart.js](https://www.chartjs.org), deployed to GitHub Pages.

| Page | Path | Source data |
| --- | --- | --- |
| Home | `/` | — |
| Trade Bot strategy | `/trade-bot/` | [`jerry0815/trade_bot`](https://github.com/jerry0815/trade_bot) docs |
| Research: why SMA | `/trade-bot/research/` | trade_bot research docs & out-of-sample validation |
| Trend strategy in 3 scenarios | `/trade-bot/scenarios/` | trade_bot README, QQQ 1x & low-risk docs |
| FIRE plan study | `/fire/` | [`jerry0815/fire_plan_simulation`](https://github.com/jerry0815/fire_plan_simulation) `run_wr_analysis.py` output |

## Develop

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # outputs to dist/
```

## Updating content

- Numbers live in `src/data/tradebot.json` and `src/data/fire.json`; pages read from them.
- `fire.json` was generated from `fire_plan_simulation/output/wr_summary.csv` + `config/scenarios.yaml`
  (rerun `python run_wr_analysis.py` there, then regenerate).
- Chart colors are CSS variables (`--series-1..4`) in `src/styles/global.css`, with light & dark values.

## Deploy

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main`.
In the repo: **Settings → Pages → Source: GitHub Actions**. The workflow sets the `base` path
automatically, so it works both as a user site (`jerry0815.github.io`) and a project site.
