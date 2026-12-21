# Live odds API and MCP server

One Cloudflare Worker (`index.js`) that reads bitcoin.kheai.com's own daily closes and runs the same models as the app (`../models.js`). It answers:

| Route | What it gives |
|---|---|
| `GET /outlook` | Last close, record, halving countdown, forecast at 3, 6, 12 and 24 months |
| `GET /odds?price=100000&date=2027-12-31` | Chance of closing above that price on that date (up to 4 years ahead) |
| `GET /forecast?date=2027-12-31` | 80% range and middle for that date |
| `GET /halving` | Last halving and the estimated next one |
| `GET /events?year=2024&limit=20` | Dated events with the price 30 and 90 days later |
| `POST /mcp` | Model Context Protocol (Streamable HTTP, no sign-in): tools `get_outlook`, `get_odds`, `get_forecast`, `get_halving`, `list_events` |

Every answer carries a note that the figures are a study of past patterns, not financial advice.

## Setting it up (once)

1. Open a free Cloudflare account.
2. In Cloudflare, make an API token from the "Edit Cloudflare Workers" template, and copy your Account ID.
3. In this GitHub repository's settings, under Secrets and variables > Actions, add two repository secrets: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
4. Run the "Deploy the live API and MCP server" workflow once from the Actions tab (it also runs by itself whenever `worker/` or `models.js` changes). Its log shows the Worker's address, ending in `workers.dev`.
5. Optional: a nicer address such as `mcp.kheai.com` works only if kheai.com's DNS is managed in Cloudflare; then add it as a custom domain for the Worker (or uncomment the `routes` line in `wrangler.toml`).
6. Put the address in `site.json` as `liveApi` (for example `"liveApi": "https://mcp.kheai.com"`, no slash at the end), and the next refresh adds it to the API docs page and llms.txt.

To deploy from your own computer instead: `cd worker && npx wrangler login && npx wrangler deploy`.

## Limits

The free Workers plan caps the processing time of each request. Most answers here take a few milliseconds, but the first request after a quiet spell loads the price history and can take longer. If Cloudflare reports requests failing on CPU time, a paid Workers plan lifts that cap.
