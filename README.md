# Bitcoin price outlook

A one-page app that forecasts Bitcoin's price from its daily history since 2012, the four halving cycles and 48 dated market events, and shows how well each forecast method would have done in the past.

Open `index.html` through any web server (for example GitHub Pages, or `python3 -m http.server`). Everything runs in the browser; there is no backend.

## What it shows

- A plain one-line forecast for a year ahead at the top, then a 30-second summary (bottom signals, odds of another 20% fall, the halving day, and how good the forecasts have been), each tile linking to its section.
- Six sections: Forecast, Odds, Cycle and signals, Events (with month patterns), Buy calculator, and How good is this? (backtest and forecast diary). Small ? buttons explain terms in plain words.
- Today's live price from CoinGecko (or Coinbase if that fails) where the browser can reach them; the days since the last weekly close are filled in as a straight line on the log scale. If neither service answers, the page uses the last daily close.
- Copy link: every view (horizon, model, time-machine date, target odds, buy calculator, currency) is kept in the address, for example `#v-h730-pl-z2020` or `#v-h365-bl-z2020-p500m20220101-myr`.
- Prices in US dollars or Malaysian ringgit. The ringgit rate comes from Frankfurter (ECB) or open.er-api.com, with a stored rate as fallback; past prices are converted at today's rate.
- Opens straight away from the daily closes, then adds the live price and ringgit rate when they arrive. If the daily prices are more than 9 days old, a note under the headline says so.
- On phones the back button steps back through the four screens. Charts can be read by keyboard: focus a chart and use the arrow keys, and a screen reader hears each value. Shared links show a title, summary and picture (`og.png`).
- Installable: on Android, open the page in Chrome and choose Add to home screen; it opens full screen and works offline (`manifest.webmanifest`, `sw.js`).

- Price history on a log scale with halvings, events, the long-run power-law trend band and a forecast fan.
- Low / middle / high forecasts for 3 months to 2 years from three models and their blend:
  - **Power-law trend:** log price against log days since the genesis block, with today's distance from the trend fading at its historical rate.
  - **Halving-cycle analog:** the move earlier cycles made from the same day after their halving sets the middle; older cycles shrunk to 60% per cycle back (adjustable). Its range is the spread of the last four years of moves around that middle.
  - **Last 4 years of moves:** the 10th to 90th percentile of every move of the same length in the last four years.
- Price target odds: each model's chance of closing at or above a price on a date up to two years ahead, with how reliable such odds were in the backtest.
- A time machine to rerun the models as of any day since 2016 and compare with what happened.
- All four halving cycles lined up from day 0.
- Where are we: today's fall from the last peak against the earlier bear markets (days since the peak, depth so far, and the price if this fall matched the mildest past one).
- Events with the price move 30 and 90 days after, plus the median path from 90 days before to 180 days after each kind of event.
- Bottom signals (worked out from the last daily close, so the count changes with the weekly refresh): five readings that showed at the 2015, 2018 and 2022 lows (price against its 200-week and 200-day averages, against the long-run trend, how long and how deep the fall is), with how long before each low they first showed.
- Odds of a further fall: how often the price dipped another 10%, 20% or 30% within 3, 6 and 12 months, from every starting day in the four years before, plus the usual worst dip.
- Month patterns: each calendar month's middle change since 2012, with a shuffle test showing the spread may well be chance.
- Forecast diary: each weekly refresh saves the blend forecast for 3 months and 1 year (`data/diary.csv`), shown later next to what happened.
- On phones, a bottom tab bar splits the page into Outlook, Live, Odds, History and Tools.
- Bitcoin right now: the latest blocks, fees, mining power, the next difficulty change, the halving countdown and coins mined so far, live from the [mempool.space](https://mempool.space/docs/api/rest) public API (checked every minute while the page is open). Some networks block it, and then the page says so.
- Beat the model: guess the next Saturday close and see later whether you or the model came closer. Guesses stay in the browser (localStorage); there is no account, leaderboard or prize.
- Nasi lemak index: what a plate costs in sats each year, and RM1,000 kept as cash, gold or bitcoin from 1 January of a chosen year. Always in ringgit.
- Share picture: today's outlook as a 1080×1350 image, shared from the phone or saved.
- `story.html`: the story so far, twelve chapters from 2012 to today, with a chart that follows the scroll.
- History replay: a button under the main chart animates 2012 to today in about 22 seconds, with halvings and events appearing as it passes them.
- Daily moves: every day since 2013 as a green or red square, with the share of up days, the best and worst days and how many days moved 10% or more.
- Bitcoin against gold, US shares (S&P 500, price only) and cash, from RM1,000 on 1 January of a chosen year, with the worst fall along the way. The KLCI and fixed deposits are left out: no free data with a clear licence was found.
- Price alerts: above or below a price, checked every minute while the page or installed app is open (no server, so not when it is closed). Alerts stay in the browser.
- Language switch: English, Bahasa Melayu and Chinese (`i18n.js`, `lang/ms.json`, `lang/zh.json`). Translations were made with AI and have not been checked by a native speaker; some long notes stay in English. A new English sentence shows in English until its translation is added to both files (numbers in a sentence become {0}, {1} ...; `i18n.js` shows how).
- Draw your own path (Odds tab): sketch the next year by dragging, or pick a preset, and see the blend model's odds for your end price, how often past stretches since 2013 moved that far, and the three most similar past stretches. It can be shared as a picture.
- 21 million supply clock (Live tab): mined, probably lost (Chainalysis's 2.8 to 3.8 million estimate) and unmined coins as 2,100 squares, with a live countdown to the 2028 halving. It uses the live block height from mempool.space, or an estimate when that can't be reached.
- Malaysian prices in bitcoin (Tools tab): median monthly pay (DOSM Salaries & Wages Survey), the cheapest new Perodua Myvi (The Star, paultan.org), teh tarik (DOSM average prices) and an average KL terrace house (NAPIC), in bitcoin at each year's average price. Only years with a published price are shown. These prices are typed into `index.html` (`PLIST`); add a new year by hand when DOSM, NAPIC or Perodua publishes one.
- Bitcoin on your day (History tab): the price on any date since January 2012, what RM100 then is worth now, where it fell in the halving cycle and the events nearby, with a share picture. The date and label stay in the browser.
- Put it on your site: `embed.html` is a small card (price, distance from the record, one-year range) for an iframe on other sites, with `?lang=ms`, `?lang=zh` and `?cur=rm`. `feed.xml` is an RSS feed with one entry per weekly forecast, built by `build/snapshot.js` from the forecast diary.
- Five screens on every device (Outlook, Live, Odds, History, Tools), each opening with a short list of its sections. The track record now sits on the Outlook screen.
- Sats converter (Live): RM, US$, sats and BTC at the live price, or the last close when there is none.
- Who mines bitcoin (Live): the mining pools behind the last seven days of blocks, live from mempool.space.
- Bitcoin history quiz (History): ten random questions built from the app's prices and events, with the best score kept in the browser and a share picture.
- Weekly recaps: `build/snapshot.js` writes `week/<date>.html` for each forecast-diary row and `week/index.html`, lists the latest four on the Tools screen, links them from the feed and adds them to the sitemap.
- Start here: three cards on a first visit (forecast, track record, the fun parts), shown once per browser.
- Find anything: a search box at the top of every screen that jumps to a section or one of the questions.
- Lighter first load: each screen's charts are drawn the first time it is opened, and again after new data.
- Calendar: "Add the halving to my calendar" makes a calendar file from the current block estimate, and `sunday.ics` is a weekly Sunday reminder.
- Chart zoom: a "Last year" range, Zoom in and Zoom out buttons, drag across the main chart to zoom (mouse), pinch and one-finger pan on phones, double-tap or "Show the whole range" to go back.
- More currencies: S$, Rp, ฿ and ₱ under "More" beside US$ and RM. Live rates come from the same Frankfurter (ECB) call as the ringgit, with ExchangeRate-API as the fallback and stored rates in `index.html` (`FX.rates`) if both fail. Past prices use today's rate. Ringgit-only sections (nasi lemak, gold and shares, converter, prices in bitcoin) stay in ringgit.
- My stack: buys noted in the browser's local storage (`btc-stack`), never sent anywhere; value now, average price, gain or loss and the one-year forecast range.
- Goal planner: monthly amount to reach a bitcoin goal by a date within two years if prices tracked the low, middle or high end of the blend forecast; shown as an illustration with a not-financial-advice note.
- Big screen: a full-screen view for a TV or spare monitor (button on Today and Live, or open `/#big`) with the live price, next halving countdown, latest block, one-year outlook and sats per unit; keeps the screen awake where the browser allows.
- Replay video: "Make a replay video to share" records about 12 seconds of bitcoin since 2012 (vertical, 720x1280) in the browser with MediaRecorder, then offers Share or Save. Browsers that can't record get a picture instead.
- Event pages: `snapshot.js` writes `event/<date>-<title>.html` for every event (price that day and 7, 30, 90 and 365 days later, a small chart, where it fell in the cycle, related events) and `event/index.html`; the app's event list links to them.
- Next halving page: `halving/index.html`, with what happened after each halving and a live block count from mempool.space.
- `how-it-was-made.html` (with a kheai.com credit) and `privacy.html`, linked from the footer of every page.
- Link previews per language: `og.py` draws `og.png`, `og-ms.png` and `og-zh.png` (Chinese needs a CJK font such as WenQuanYi Zen Hei); the /ms/ and /zh/ pages point to their own picture.
- Every standalone page (weekly recaps, event pages, the halving page, Bitcoin in 5 minutes, how it was made, privacy) is built by `build/pages.js` in English, Malay and Chinese, under `/`, `/ms/` and `/zh/`, linked to each other with hreflang. Sentences come from `lang/ms.json` and `lang/zh.json`; a sentence with no translation stays in English and `snapshot.js` lists it.
- Year pages (`year/`, also /ms/ and /zh/): start and end price, high, low, worst fall, month by month and that year's events for every year since 2012; the current year says "so far" until its last close, so the 2026 page becomes the year's review on the first refresh of 2027. Built by `build/years.js`.
- Myth checks (`myth/`): six common claims tested against the daily closes with a verdict worked out on every refresh (`build/myths.js`).
- Prices in Singapore dollars, rupiah, baht and pesos (`q/bitcoin-price-in-*.html`), from the European Central Bank's euro reference rates: the Saturday job (`fred.yml`) downloads them and `build/ecb.py` writes `data/fx_monthly.json`; each page appears once that file exists.
- The mining picture (History screen): mining power since 2014, worked out from the blockchain's difficulty changes (`data/hashrate.csv`, written weekly by `build/hashfacts.py` in `.github/workflows/hashrate.yml`) with "miner stress" stretches, when the 30-day average falls below the 60-day one.
- Faster start: the code for the Live, Odds, History and Tools screens is in `app-more.js`, which loads the first time one of those screens opens or once the page is idle; screens that aren't open are no longer drawn at start. `snapshot.js` stamps its version in a `more-v` meta tag.
- Free JSON API (`api/v1/`, docs at `/api/`): `latest.json`, `odds.json`, `forecast.json`, `events.json` and an OpenAPI description, rewritten by `build/api.js` on every refresh.
- Live odds API and MCP server (`worker/`): a Cloudflare Worker running the same models on request, with tools for AI apps. Deployed by `.github/workflows/worker.yml` once the Cloudflare secrets are added; setup steps in `worker/README.md`. Its address goes in `site.json` as `liveApi`.
- Bitcoin and the US economy (History screen) and the Macro weather card (Outlook screen): bitcoin's month-end price next to the Fed funds rate and money supply, the Philadelphia and New York Fed factory surveys (free stand-ins for the national PMI, which FRED dropped in 2016), US inflation and the broad dollar index, with how bitcoin did over the next year in past months like now (since 2014, counted in separate stretches). Figures come from FRED: `.github/workflows/fred.yml` runs `build/fred.sh` every Saturday and commits `data/us/`; `build/us.js` (called by `snapshot.js`) turns them into `data/us.json`. FRED turns away quick repeat requests, so the job fetches one series at a time with pauses; a series that fails keeps last week's file, and a panel with no data says so.
- Question pages (`q/`, also in /ms/ and /zh/): eight questions people search for, such as whether bitcoin will be above $100,000 at the end of 2027, when it could set a new record or what RM1,000 bought years ago is worth now, each answered in the first sentence with that week's figures. Written by `build/questions.js`. `llms.txt` lists the main pages and these answers for AI tools.
- The halving spiral (History screen): one lap per four-year cycle, price on a log scale from the centre, with a play button and a share picture.
- Switches in `site.json` for the parts that need one of Kai's own accounts, all off while empty: `buttondown` (a Buttondown username: shows the Sunday email box), `lightning` (a Lightning address: shows the tip jar, and `og.py` draws `tipqr.svg`, which needs `pip install qrcode`), and `showcase` with `showcaseLink` (shows the Built by kheai panel). `snapshot.js` reads it each week.
- Forecast pages for the end of 2027 and of 2028 (`prediction-2027.html`, `prediction-2028.html`, also in /ms/ and /zh/): the most likely range from each model, the odds of ending above today's price and above the record, what bitcoin did in the same year of past cycles, how far off the models were at that distance, and why no one can know.
- Search engines and AI answer tools: every page carries structured data (schema.org JSON-LD: the app, the site, its maker, the price data set, the eight questions and answers, and an article with a breadcrumb trail for each standalone page) and a visible "Updated" date.
- A share picture for each page: `og.py` reads `data/og_pages.json` (written by `pages.js`) and draws one picture per page and language into `og/` (about 170, 2.7 MB), only rewriting a file when it changed. A link to an event, a weekly recap or a forecast page then shows its own headline and chart in WhatsApp, Telegram, X and Facebook.
- One-tap share links for WhatsApp, Telegram, X and Facebook under the forecast and at the foot of every page, filled with the forecast line and the link to the view you are looking at.
- Instant Bing updates: after each push to main, `.github/workflows/indexnow.yml` waits three minutes for GitHub Pages and then sends the changed pages to IndexNow (Bing, Yandex, Seznam, Naver, Yep) with `build/indexnow.js`. The key is the 32-character file in the repository root; keep it there. A failed ping never stops anything.
- Bitcoin in 5 minutes (`learn.html`): what bitcoin is, blocks, mining, the halving, the 21 million cap, why the price swings and how to stay safe from scams, with simple pictures.
- The page script lives in `app.js` (shared by the three language pages and cached once); `snapshot.js` stamps its address with a hash so a new page never runs an old script.
- Hear bitcoin's history: a button that plays the history replay as sound, pitch following the price, with a ping at each halving. Off until pressed.
- App shortcuts: long-press the installed app's icon for Big screen, My stack, Goal planner or the quiz (`/#big`, `/#stack`, `/#goal`, `/#quiz` work as links too). Offline, the app opens with the saved prices and says so.
- Private visit counts: `count.js` loads GoatCounter (no cookies) only on bitcoin.kheai.com and only once its site code is filled in. It counts page views plus events such as screen changes, quiz starts, share pictures and calendar downloads.
- Easy to find and share: the weekly refresh writes the forecast, the headline figures, eight questions and answers and the whole story into the HTML, so search engines and AI answer tools can read them without running the page. Bahasa Melayu and Chinese have their own pages at `/ms/` and `/zh/`, there is a `robots.txt` and `sitemap.xml`, the link-preview picture `og.png` is redrawn each week, and the nasi lemak index and the guessing game have their own share pictures.
- Regular-buy calculator: a fixed amount every week or month from a start date, compared with putting the same total in on day one (daily closes, no fees).
- The backtest: a forecast from the 1st of every month since January 2016.

## Honest limits

For 1 to 3 months ahead no model beat "the price stays the same". At one year the best model still typically missed by about half the price. Every cycle pattern rests on three or four examples. This is a learning tool, not financial advice.

## Data

| File | Contents | Source |
| --- | --- | --- |
| `data/btc_daily.csv` | Daily close in USD, 2012-01-01 onward | Bitstamp minute data via [ff137/bitstamp-btcusd-minute-data](https://github.com/ff137/bitstamp-btcusd-minute-data): to 2025-01-06 from Zielak (mczielinski), Bitcoin Historical Data, Kaggle ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)), later [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); the file is shared under CC BY-SA 4.0, see `data/LICENSE-prices.md` |
| `data/events.csv`, `data/events.json` | Dated events, each with the page it came from | Wikipedia's History of bitcoin and news reports |
| `data/backtest.json` | Backtest results | `build/backtest.js` |
| `data/rm_index.json` | Monthly ringgit per US dollar, monthly gold in USD, monthly S&P 500 (price only), Malaysia's yearly consumer prices and a plate price per year | `build/rmindex.py` from [datasets/exchange-rates](https://github.com/datasets/exchange-rates) (US Federal Reserve H.10), [datasets/gold-prices](https://github.com/datasets/gold-prices), [datasets/s-and-p-500](https://github.com/datasets/s-and-p-500) (ODC-PDDL) and [datasets/cpi](https://github.com/datasets/cpi) (World Bank). Plate prices of RM2.81 (2019) and RM3.70 (2025) are DOSM averages reported by The Star; other years are scaled by consumer prices. |

Prices before 2012 (Coin Metrics, CC BY-NC 4.0) were removed on 22 Dec 2026 so that every price can be used commercially. The old 2010 and 2011 year pages and the two 2011 event pages are now noindex redirects to the year and event lists; `build/pages.js` keeps event files that hold a redirect.

## Refresh the data

Since 22 Dec 2026 this runs by itself every day: `.github/workflows/daily.yml` (06:23 UTC) downloads the Bitstamp file, adds new full days, runs `build/check_daily.py`, rebuilds the pages and pushes. When the newest close is a Saturday it also reruns the backtest and adds the week's line to the forecast diary, so the weekly recaps stay weekly. The source publishes its daily file shortly after midnight UTC. The manual steps below are the fallback.

```
curl -L -o /tmp/bs.csv https://raw.githubusercontent.com/ff137/bitstamp-btcusd-minute-data/main/data/updates/btcusd_bitstamp_1min_latest.csv
python3 build/daily.py - /tmp/bs.csv data/btc_daily.csv   # appends new full days; the first argument is no longer read
node build/backtest.js "$PWD/models.js" data/btc_daily.csv > data/backtest.json
node build/diary.js "$PWD/models.js" data/btc_daily.csv data/diary.csv
```

Then put that week's figures into the pages:

```
node build/snapshot.js
python3 -I build/og.py
```

`snapshot.js` fills the forecast, figures, questions and story in `index.html` and `story.html`, rebuilds `ms/index.html`, `zh/index.html`, `sitemap.xml`, `feed.xml` and `data/snapshot.json`, and lists any English sentence that has no Malay or Chinese yet. `og.py` redraws the preview pictures (the main three and one per page) and needs Pillow (`pip install pillow`); without it the old picture stays.

The diary line saves that week's forecast to the forecast diary; running it twice for the same date adds nothing. Commit the data files, `index.html`, `story.html`, `ms/`, `zh/`, `sitemap.xml`, `feed.xml`, `week/`, `event/`, `halving/`, `learn.html`, `prediction-2027.html`, `prediction-2028.html`, `how-it-was-made.html`, `privacy.html`, `og/`, `q/`, `llms.txt`, `data/og_pages.json`, `data/site_on.json`, `data/us.json`, `api/`, `year/`, `myth/`, `app-more.js`, `og.png`, `og-ms.png` and `og-zh.png`. Simplest: `git add -A` after both commands. Each push to main also tells Bing about the changed pages by itself (IndexNow workflow), so the refresh has nothing extra to do for that.

Checks before pushing (push nothing if any fails): `data/btc_daily.csv` has one row for every day with no gaps, its last row is yesterday in UTC, it has more rows than before the refresh, and the newest close is within about 30% of the one a week earlier. `snapshot.js` must finish without an error; if only `og.py` fails, keep last week's picture.

Pushing needs write access to this repository. A scheduled run that starts in a fresh cloud session has none unless the repository is attached to that session first (in Claude Code on the web, `add_repo` for `kafechew/bitcoin-price-outlook`); without it, GitHub refuses the push and nothing changes on the site.

Optional, for the nasi lemak index and the comparison with gold and US shares (if it is skipped, both keep using the last saved figures):

```
curl -L -o /tmp/fx.csv https://raw.githubusercontent.com/datasets/exchange-rates/main/data/daily.csv
curl -L -o /tmp/gold.csv https://raw.githubusercontent.com/datasets/gold-prices/main/data/monthly.csv
curl -L -o /tmp/cpi.csv https://raw.githubusercontent.com/datasets/cpi/main/data/cpi.csv
curl -L -o /tmp/sp500.csv https://raw.githubusercontent.com/datasets/s-and-p-500/main/data/data.csv
python3 -I build/rmindex.py /tmp/fx.csv /tmp/gold.csv /tmp/cpi.csv /tmp/sp500.csv data/rm_index.json
```

Once a year, when DOSM publishes a new average nasi lemak price, add it to `ANCHORS` in `build/rmindex.py`.

To add an event, add a line to `data/events.csv` and regenerate `data/events.json` (fields: date, title, note, cat, dir, src).

## Round 22 (21 Dec 2026)
- **Bitcoin Wrapped** (build/wrapped.js): wrapped/<year>.html, a swipeable year recap in 10 cards, plus one page per card (wrapped/<year>-<card>.html) with its own share picture. Built for every year from 2026; reads "so far" until 31 December's close.
- **Simple view** (app.js, viewInit): first-time visitors see the price, the forecast chart and three plain sentences; "Show everything" switches back and is remembered. ?view=simple or ?view=full sets it.
- **Glossary** (build/glossary.js): 31 terms under glossary/, with live figures where the data allows.
- **Fees to buy in Malaysia** (build/fees.js, data/exchange_fees.json): published fees on the exchanges registered with the Securities Commission, read by hand; re-check before changing "checked". Referral links appear only if site.json "referrals" maps an exchange name to an https link, with a paid-link notice.
- **Telegram** (build/telegram.py, .github/workflows/telegram.yml): posts data/telegram.json to a channel once a week, only with site.json "telegramPost": true and the secrets TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID.
- Translations: a number's trailing comma is dropped when the translated sentence carries on without a space after it (fixes "2009，年" in Chinese). Chinese share pictures use a hyphen for the minus sign.

## Round 23 (21 Dec 2026)
- **Prediction tracker** (build/calls.js, data/calls.json): calls/, 20 famous dated calls scored against daily closes, each beside the app's own range from the same day. Add a call only with a dated source you have read; describe it in your own words.
- **Bitcoin vs Malaysian savings** (build/savings.js, data/my_savings.json): savings.html. Add each year's EPF dividend (about February), ASB payout (late December) and the December 12-month FD rate when they come out.
- **Search tools**: site.json googleVerify and bingVerify take only the code from each tool's HTML tag; snapshot.js puts the tags on the home page.
- **Weekly short video** (build/video.py, .github/workflows/video.yml): video/week.mp4, its poster and video/index.html, made after each Sunday refresh.
- **Ask box** (app.js askRun): matches a question against data/ask-<lang>.json, which build/pages.js writes from every answer page's title and description, plus a page's own `ask` keywords.

## Round 24 (22 Dec 2026)
- Prices: Bitstamp minute data (build/bsdaily.py made the history; build/daily.py appends new full UTC days from the Bitstamp latest file and ignores its first argument, so the old Sunday command still works). See data/LICENSE-prices.md.
- Mining power: build/hashfacts.py from the mempool.space difficulty list, run by .github/workflows/hashrate.yml on Saturdays.
- Your bitcoin year (Tools, #mine), zakat.html (sources read 22 Dec 2026: re-read them before changing a rule, and update the nisab each year), tidier screens (section.lesser plus a More on this screen button; go, secGo, Find and the section list reveal hidden ones).
- work-with-kheai.html: live since 22 Dec 2026 (site.json workPage true): in the sitemap, no noindex, and linked from every footer. Setting workPage false hides it again. Services come from site.json services [{name, what, includes, price, note, ms:{...}, zh:{...}}], the button from enquiryUrl (https) or showcaseLink.

- 22 Dec 2026: prices now start on 2012-01-01 (Kai chose this over keeping the non-commercial 2010-2011 closes). story.html also had leftover duplicate text after the chapters, cleaned out.
- 22 Dec 2026, visitors round: Challenge a friend (quiz link `?beat=SCORE-SEED-ENDDAY#quiz` replays the same seeded questions), simple view led by one live chart (`drawPlainChart`), `chart.html?c=history|cycles|range&lang=` for other sites (credits the CC BY-SA price data), `brand-demo.html` (noindex; Contoh Capital is a made-up brand; `theme=demo` on embed.html and chart.html). The launch kit is a Claude Doc, not in the repo.

## Round 26 (22 Dec 2026)
- **Beat holding** (History, #hold; app-more.js holdNew/drawHold/holdCard): pretend RM1,000 at a hidden date, 52 weeks of real closes, buy or sell each week against holding. Challenge link `?hold=START.RET#hold`. No real money, prizes or trading prompts.
- **Daily refresh** (.github/workflows/daily.yml, build/check_daily.py): see Refresh the data.
- **Fewer pages** (build/pages.js asMoved): glossary terms are sections of glossary/ and Wrapped cards are sections of wrapped/<year>.html. The old files stay as noindex forwards with their share pictures. Undo list: data/merged.json. The four currency question pages were kept on purpose.
- **Check-up**: snapshot.js translates the recap list, the event names in the questions and share text on the Malay and Chinese home pages, and fixes a stray comma after numbers in Chinese.

## Round 27 (22 Dec 2026)
- **Since your last visit** (app.js sinceNote, localStorage `btc-lastvisit`): on a newer close, the header shows how price, the one-year middle and range, the bottom-signal count, a new record and new events changed since the close this browser last saw. Hide clears it.
- **Sales page** (report-2026.html, build/pages.js reportPage, site.json `report`): English only, noindex, out of the sitemap, menus and Ask box, no price or buy link until `report.on`, `report.price` and an https `report.url` are all set. Sample pages are in report/. The PDF itself stays private, never in this repo.
- **1 January:** the daily job's 06:23 UTC run adds the 31 Dec close and the 2026 Wrapped and year pages turn final by themselves (tested with made-up closes).
- **Language polish:** about 160 Malay and 160 Chinese strings reworded; still not checked by a native speaker.
- **Bottom signals:** since prices start in 2012 the 2015 low has no 200-week average; it shows as "too early" and the threshold uses the 2018 and 2022 lows.
- **Google Play:** the site is TWA-ready (.nojekyll serves /.well-known/). assetlinks.json goes in .well-known/ once Kai sends the app signing key's SHA-256 from Play Console. Signing keys are git-ignored.

## Round 28 (22 Dec 2026)
- **Range wording:** the ranges are 80% ranges by design, but in tests since 2016 the one-year range missed about 1 time in 13 (snapshot.js, api.js and wrapped.js read the rate from data/backtest.json). A narrower one-year range (0.8 of the half-width) held about 80% when fitted on one half of the years and tested on the other, but only about ten separate years exist, January-started forecasts held 7 of 10 either way, and the narrower range would have missed 2026, so the model is unchanged.
- **Safety checks** (build/check_site.js, run by daily.yml before publishing and by checks.yml on every push): prices without gaps or future dates, forecasts in order and near the price, each bottom-signal reading real today and at 2 or more past lows, snapshot and backtest sane, every sitemap page present, no NaN or undefined on any page, internal links, API files, and missing translations. A failure stops the daily publish and opens a GitHub issue titled "Daily update stopped by a safety check".

## Round 29 (22 Dec 2026)
- Work with kheai page live with one offer (done-for-you local AEO, RM500 to RM1,500 a month), in English, Malay and Chinese, enquiries to kheai.com/local. Footer link on every page while workPage is true. Service worker cache v29.
