// Weekly snapshot: writes this week's forecast, facts and story into the HTML as plain text, so search engines and
// AI crawlers (which mostly don't run scripts) can read them. Also builds the Malay and Chinese pages, the sitemap
// and data/snapshot.json for the preview image.
// Usage (from the repo root): node build/snapshot.js
'use strict';
const fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '..');
const M = require(path.join(R, 'models.js')), I18 = require(path.join(R, 'i18n.js')), SC = require(path.join(R, 'story-core.js'))(M);
const rd = (f) => fs.readFileSync(path.join(R, f), 'utf8');
const rows = rd('data/btc_daily.csv').trim().split('\n').slice(1).map((l) => { const p = l.split(','); return [p[0], +p[1]]; }).filter((r) => r[1] > 0);
const S = M.makeSeries(rows), LAST = S.day0 + S.n - 1, EV = JSON.parse(rd('data/events.json')), BT = JSON.parse(rd('data/backtest.json')), RMI = JSON.parse(rd('data/rm_index.json'));
const SITE = 'https://bitcoin.kheai.com/';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = (d) => Math.pow(10, S.at(d));
const usd = (v) => '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
const rm = (v) => 'RM' + Math.round(v).toLocaleString('en-US');
const fmt = (d) => new Date(M.GENESIS + d * M.DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const pc = (x) => Math.round(x * 100) + '%';
// facts
let ath = S.day0; for (let d = S.day0; d <= LAST; d++) if (S.at(d) > S.at(ath)) ath = d;
const p = P(LAST), now = LAST - M.HALVINGS[4].day, toNext = M.HALVINGS[5].day - LAST, pl = M.powerLaw(S, LAST, 1);
const f1 = M.forecast(S, LAST, 365, 0.6).bl.at, f3 = M.forecast(S, LAST, 90, 0.6).bl.at, Q = (v) => usd(Math.pow(10, v));
const cyc = []; for (let k = 1; k <= 4; k++) { const hd = M.HALVINGS[k].day, endD = Math.min(M.HALVINGS[k + 1].day - 1, LAST); let pk = hd; for (let d = hd; d <= Math.min(endD, hd + 800); d++) if (S.at(d) > S.at(pk)) pk = d; let tr = pk; for (let d = pk; d <= endD; d++) if (S.at(d) < S.at(tr)) tr = d; cyc.push({ k, hd, pk, tr, yr: M.HALVINGS[k].date.slice(0, 4) }); }
const past = cyc.slice(0, 3), cur = cyc[3];
const lowDays = past.map((c) => c.tr - c.pk), lowFall = past.map((c) => 1 - P(c.tr) / P(c.pk));
const fxNow = RMI.fx[RMI.fxLast], plate = RMI.plate[String(+M.isoOf(LAST).slice(0, 4))] || 3.7, sats = plate / (p * fxNow) * 1e8;
const y2012 = (() => { let s = 0, n = 0; for (let d = M.dayOf('2012-01-01'); d <= M.dayOf('2012-12-31'); d++) { s += P(d); n++; } const fx = Object.entries(RMI.fx).filter(([k]) => k.startsWith('2012-')).map(([, v]) => v); return RMI.plate['2012'] / (s / n * fx.reduce((a, b) => a + b) / fx.length) * 1e8; })();
const b365 = BT.horizons['365'], b90 = BT.horizons['90'];
const measured = EV.map((e) => { const d = M.dayOf(e.date); return d + 30 <= LAST ? { ...e, m: P(d + 30) / P(d) - 1 } : null; }).filter(Boolean).sort((a, b) => Math.abs(b.m) - Math.abs(a.m)).slice(0, 6);
const asof = fmt(LAST);
// headline (same wording as the app's headline(), at the last close, in US dollars)
const answer = `Most likely in a year: <b>${Q(f1.lo)} to ${Q(f1.hi)}</b>, middle ${Q(f1.mid)}.`;
const lead = `Bitcoin is ${usd(p)}, ${pc(1 - p / P(ath))} below its record, on day ${now} after the April 2024 halving. By this day each earlier cycle had already made its low, but three cycles are a thin basis, and the track record below shows how wide the misses can be.`;
const figs = [[usd(p), `Close on ${asof}`, true], [`\u2212${pc(1 - p / P(ath))}`, `Below the ${usd(P(ath))} record of ${fmt(ath)}`], [`Day ${now}`, 'Since the 20 Apr 2024 halving'], [`${toNext} days`, 'To the next halving, about Apr 2028'], [usd(Math.pow(10, pl.trend(LAST))), `Long-run trend; the price is further below it than on ${(1 - pl.resPct) * 100 >= 99.5 ? ((1 - pl.resPct) * 100).toFixed(1) : Math.round((1 - pl.resPct) * 100)}% of past days`]]
  .map(([b, t, a]) => `<div class="fig"><b${a ? ' class="acc"' : ''}>${esc(b)}</b><span>${esc(t)}</span></div>`).join('');
// questions and answers
const QA = [
  ['What is the bitcoin price forecast for the next year?', [`From the close of ${usd(p)} on ${asof}, the blend of three models puts bitcoin most likely between ${Q(f1.lo)} and ${Q(f1.hi)} a year later, with a middle of ${Q(f1.mid)}.`, `For three months ahead the range is ${Q(f3.lo)} to ${Q(f3.hi)}.`, `In the backtest since 2016, ${pc(b365.bl.coverage)} of the blend's one-year ranges held the real price, but its typical miss on the middle was ${Math.round(b365.bl.medianMissPct)}%.`]],
  ['When is the next bitcoin halving?', [`The fifth halving is expected around April 2028, at block 1,050,000, when the reward for each block falls from 3.125 to 1.5625 BTC.`, `That is about ${toNext} days after ${asof}, an estimate from the usual pace of one block every 10 minutes. The last halving was on 20 Apr 2024.`]],
  ['What happened to bitcoin after past halvings?', past.map((c) => `After the ${c.yr} halving, bitcoin peaked ${c.pk - c.hd} days later at ${usd(P(c.pk))}, ${(P(c.pk) / P(c.hd)).toFixed(1)}x its price on halving day, then fell ${pc(1 - P(c.tr) / P(c.pk))} to ${usd(P(c.tr))}.`).concat([`After the 2024 halving, it peaked ${cur.pk - cur.hd} days later at ${usd(P(cur.pk))}, ${(P(cur.pk) / P(cur.hd)).toFixed(1)}x, and closed ${pc(1 - p / P(cur.pk))} below that on ${asof}.`])],
  ['Has bitcoin hit bottom yet?', [`No one can know that in advance.`, `The last three bear markets bottomed ${Math.min(...lowDays)} to ${Math.max(...lowDays)} days after the peak, ${pc(Math.min(...lowFall))} to ${pc(Math.max(...lowFall))} below it.`, `This fall had lasted ${LAST - cur.pk} days on ${asof}, and its worst close so far was ${usd(P(cur.tr))} on ${fmt(cur.tr)}, ${pc(1 - P(cur.tr) / P(cur.pk))} below the peak. It has run longer than past bear markets but not as deep, and three examples can't settle which way it goes.`]],
  ['How much is one bitcoin in ringgit?', [`At the close on ${asof}, one bitcoin was about ${rm(p * fxNow)}, at ${fxNow.toFixed(2)} ringgit per US dollar (the average for ${fmt(M.dayOf(RMI.fxLast + '-01')).replace(/^1 /, '')}).`, 'The live page shows today\u2019s price in ringgit with the RM button.']],
  ['How accurate are bitcoin price predictions?', [`For one to three months ahead, none of this app's models beat simply assuming the price stays the same: the typical three-month miss was ${Math.round(b90.naive.medianMissPct)}% for "no change" and ${Math.round(b90.bl.medianMissPct)}% for the blend.`, `At one year the models help: the best typical miss was ${Math.round(Math.min(b365.pl.medianMissPct, b365.ca.medianMissPct))}%, against ${Math.round(b365.naive.medianMissPct)}% for "no change". Even then, missing by half the price is normal.`]],
  ['How many sats is a plate of nasi lemak?', [`About ${Math.round(sats).toLocaleString('en-US')} sats (hundred-millionths of a bitcoin) for a ${'RM' + plate.toFixed(2)} plate at the close on ${asof}.`, `In 2012 the same plate took about ${Math.round(y2012).toLocaleString('en-US')} sats at that year's average price.`]],
  ['Which events moved the bitcoin price most?', measured.map((e) => [e.title, `(${fmt(M.dayOf(e.date))}): the price was ${e.m >= 0 ? 'up' : 'down'} ${pc(Math.abs(e.m))} after 30 days.`])],
];
const faq = `<h2>Questions people ask</h2>\n    <p class="sub">Answers use the daily close of ${asof} and update every day. Past patterns are not promises, and nothing here is financial advice.</p>\n` +
  QA.map(([q, a]) => `    <h3>${esc(q)}</h3>\n` + (a.length > 2 && q.startsWith('Which') ? `    <ul>${a.map(([t, x]) => `<li><b>${esc(t)}</b> ${esc(x)}</li>`).join('')}</ul>\n` : a.map((x) => `    <p>${esc(x)}</p>\n`).join(''))).join('');
// write into the pages
function put(html, name, content) { const re = new RegExp(`(<!--snap:${name}-->)[\\s\\S]*?(<!--/snap:${name}-->)`); if (!re.test(html)) throw new Error('marker missing: ' + name); return html.replace(re, (m, a, b) => a + content + b); }
const CFG0 = (() => { try { return JSON.parse(rd('site.json')); } catch (e) { return {}; } })();
let idx = rd('index.html');
// search-engine ownership tags, switched on in site.json (googleVerify, bingVerify): the code each tool shows for its HTML tag
{ const tok = (v) => /^[A-Za-z0-9_-]{10,100}$/.test(v || '') ? v : '';
  const g = tok(CFG0.googleVerify), b = tok(CFG0.bingVerify);
  if (CFG0.googleVerify && !g) console.log('site.json: googleVerify should be only the code from the content="..." part of Google\'s tag; left out');
  if (CFG0.bingVerify && !b) console.log('site.json: bingVerify should be only the code from the content="..." part of Bing\'s tag; left out');
  idx = idx.replace(/\n<meta name="(google-site-verification|msvalidate\.01)" content="[^"]*">/g, '');
  const tags = (g ? `\n<meta name="google-site-verification" content="${g}">` : '') + (b ? `\n<meta name="msvalidate.01" content="${b}">` : '');
  if (tags) idx = idx.replace('<meta charset="utf-8">', '<meta charset="utf-8">' + tags); }
{ const wy = Math.max(2026, +M.isoOf(LAST - 20).slice(0, 4)); idx = idx.replace(/wrapped\/\d{4}\.html">Bitcoin \d{4} wrapped/g, `wrapped/${wy}.html">Bitcoin ${wy} wrapped`); }
idx = put(idx, 'answer', answer); idx = put(idx, 'lead', esc(lead)); idx = put(idx, 'figs', figs); idx = put(idx, 'faq', '\n    ' + faq + '    '); idx = put(idx, 'upd', esc(`Updated ${fmt(LAST)}`));
// structured data for the app page: the site, who makes it, the app, the price data and the questions (read back from the page so each language gets its own words)
const unesc = (t) => t.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
function ldFor(html, l) {
  const url = SITE + (l === 'en' ? '' : l + '/'), lang = { en: 'en', ms: 'ms', zh: 'zh-Hans' }[l];
  const pub = { '@type': 'Organization', '@id': 'https://kheai.com/#org', name: 'kheai', url: 'https://kheai.com/' };
  const desc = unesc((html.match(/<meta name="description" content="([^"]*)"/) || [, ''])[1]);
  const fq = (html.match(/<!--snap:faq-->([\s\S]*?)<!--\/snap:faq-->/) || [, ''])[1];
  const qa = []; fq.replace(/<h3>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3>|$)/g, (m, q, a) => { qa.push({ '@type': 'Question', name: unesc(q), acceptedAnswer: { '@type': 'Answer', text: unesc(a.replace(/<\/(p|li)>/g, ' ')) } }); return m; });
  const g = [
    { '@type': 'WebSite', '@id': SITE + '#site', name: 'Bitcoin price outlook', url: SITE, inLanguage: ['en', 'ms', 'zh-Hans'], publisher: { '@id': pub['@id'] } },
    pub,
    { '@type': 'WebApplication', name: 'Bitcoin price outlook', url, inLanguage: lang, description: desc, applicationCategory: 'FinanceApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, dateModified: M.isoOf(LAST), author: { '@id': pub['@id'] }, publisher: { '@id': pub['@id'] }, image: SITE + (l === 'en' ? 'og.png' : `og-${l}.png`) },
    { '@type': 'Dataset', name: 'Bitcoin daily closing price in US dollars, since 2012', description: 'One closing price per day from January 2012, from Bitstamp (CC BY-SA 4.0), used by the app\u2019s models and refreshed every day.', url: SITE + 'data/btc_daily.csv', creditText: 'Zielak (mczielinski), Bitcoin Historical Data, Kaggle (CC BY-SA 4.0) and Bitstamp BTC/USD minute data, github.com/ff137/bitstamp-btcusd-minute-data (CC BY 4.0)', license: 'https://creativecommons.org/licenses/by-sa/4.0/', isAccessibleForFree: true, creator: { '@id': pub['@id'] }, temporalCoverage: `${M.isoOf(S.day0)}/${M.isoOf(LAST)}`, dateModified: M.isoOf(LAST), distribution: { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: SITE + 'data/btc_daily.csv' } },
  ];
  if (qa.length) g.push({ '@type': 'FAQPage', url, inLanguage: lang, mainEntity: qa });
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': g }).replace(/</g, '\\u003c')}</script>`;
}
idx = put(idx, 'ld', ldFor(idx, 'en'));
// weekly recap pages, one per diary row (each Sunday refresh adds a row)
const allDiary = rd('data/diary.csv').trim().split('\n').slice(1).map((l) => l.split(',')).filter((r) => r.length >= 8);
const wk = (r) => ({ made: r[0], close: +r[1], l3: +r[2], m3: +r[3], h3: +r[4], l1: +r[5], m1: +r[6], h1: +r[7] });
const weeks = allDiary.map(wk).filter((w) => M.dayOf(w.made) <= LAST);
const missing = {};
// the standalone pages in English, Malay and Chinese (recaps, events, halving, learn, how it was made, privacy)
// the parts that need one of Kai's own accounts, switched on in site.json (each stays hidden while its value is empty)
const CFG = (() => { try { return JSON.parse(rd('site.json')); } catch (e) { return {}; } })();
const BD = /^[A-Za-z0-9_-]{1,64}$/.test(CFG.buttondown || '') ? CFG.buttondown : '';
const LN = /^[a-z0-9._+-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(CFG.lightning || '') ? CFG.lightning.toLowerCase() : '';
const SHOW = CFG.showcase === true && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[\w\-./?=&#%]*)?$/i.test(CFG.showcaseLink || '') ? CFG.showcaseLink : '';
const REF = {}; for (const [k, v] of Object.entries(CFG.referrals || {})) { if (/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s"<>]*)?$/i.test(String(v))) REF[k] = v; else console.log(`site.json: referral link for ${k} should start with https://; left out`); }
if (CFG.buttondown && !BD) console.log('site.json: buttondown should be a Buttondown username (letters, digits, _ or -); the email box stays off');
if (CFG.lightning && !LN) console.log('site.json: lightning should be a Lightning address like name@example.com; the tip jar stays off');
if (CFG.showcase === true && !SHOW) console.log('site.json: showcaseLink should be an https link; the kheai panel stays off');
const USD = require(path.join(R, 'build/us.js'))(R);   // data/us.json from the weekly FRED download, if there is one
const LIVE = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(CFG.liveApi || '') ? CFG.liveApi : '';
const ONE_IN = (() => { try { const c = JSON.parse(require('fs').readFileSync(require('path').join(R, 'data/backtest.json'), 'utf8')).horizons['365'].bl.coverage; return Math.max(2, Math.round(1 / Math.max(0.01, 1 - c))); } catch (e) { return 13; } })();
const PG = require(path.join(R, 'build/pages.js'))({ CFG: { ONE_IN, BD, LN, SHOW, LIVE, REF, REPORT: { on: !!(CFG.report && CFG.report.on === true), price: (CFG.report && typeof CFG.report.price === 'string') ? CFG.report.price.slice(0, 40) : '', url: (CFG.report && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s"<>]*)?$/i.test(CFG.report.url || '')) ? CFG.report.url : '' }, WORK: { on: CFG.workPage === true, url: /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s"<>]*)?$/i.test(CFG.enquiryUrl || '') ? CFG.enquiryUrl : '', services: Array.isArray(CFG.services) ? CFG.services.filter((x) => x && typeof x.name === 'string').slice(0, 8) : [] } }, USD, BT, R, S, M, P, EV, RMI, LAST, cyc, past, cur, lowFall, now, p, asof, b365, measured, weeks, I18, fmt, usd, rm, pc, esc, SITE, missing });
require(path.join(R, 'build/api.js'))({ R, S, M, P, LAST, EV: PG.EVS, SITE });
// llms.txt: a short plain-text map of the site for AI tools, with this week's answers
fs.writeFileSync(path.join(R, 'llms.txt'), `# Bitcoin price outlook

> An open forecast of where bitcoin's price may be in a year, from daily closes since January 2012, the four halving cycles and ${PG.EVS.length} dated market events. Updated every day. It shows its own track record. It is a study of past patterns, not financial advice. Pages come in English, Malay (/ms/) and Chinese (/zh/).

As of the close on ${asof}: bitcoin was ${usd(p)}. ${answer.replace(/<[^>]+>/g, '')}

## Main pages

- [The app](${SITE}): the forecast, odds for any price and date, the halving cycles, bottom signals, events and tools
- [Bitcoin price prediction for 2027](${SITE}prediction-2027.html)
- [Bitcoin price prediction for 2028](${SITE}prediction-2028.html)
- [Next halving](${SITE}halving/): expected around April 2028 at block 1,050,000
- [Bitcoin in 5 minutes](${SITE}learn.html): a plain guide for newcomers
- [All events](${SITE}event/): ${PG.EVS.length} events with the price 30 and 90 days later
- [Weekly recaps](${SITE}week/)
- [How it was made](${SITE}how-it-was-made.html): the models and the backtest
- [Year by year](${SITE}year/): start, end, high, low and worst fall for every year since 2012
- [Myth checks](${SITE}myth/): common claims tested against the data
- [Famous predictions, scored](${SITE}calls/): well-known bitcoin price calls checked against what happened
- [Bitcoin vs EPF, ASB and fixed deposits](${SITE}savings.html): RM1,000 in each, year by year since 2014
- [Bitcoin, tax and zakat in Malaysia](${SITE}zakat.html): what LHDN and the zakat bodies say, with a zakat estimate
- [Glossary](${SITE}glossary/): bitcoin terms in plain words, with live figures
- [Fees to buy bitcoin in Malaysia](${SITE}fees.html): published fees on the exchanges registered with the Securities Commission
- [Bitcoin ${Math.max(2026, +M.isoOf(LAST - 20).slice(0, 4))} wrapped](${SITE}wrapped/${Math.max(2026, +M.isoOf(LAST - 20).slice(0, 4))}.html): the year in shareable cards

## Questions

` + PG.QS.map((q) => `- [${q.title}](${SITE}${q.rel}): ${q.answer}`).join('\n') + `

## API

- [API docs](${SITE}api/): free read-only JSON, rebuilt every day
- [latest.json](${SITE}api/v1/latest.json): price, record, halving countdown and the forecast at 3, 6, 12 and 24 months
- [odds.json](${SITE}api/v1/odds.json): chance of closing above round prices at quarter ends
- [OpenAPI description](${SITE}api/v1/openapi.json)
` + (LIVE ? `- [Live odds](${LIVE}/odds?price=100000&date=2027-12-31): the chance for any price and date\n- MCP server (Streamable HTTP): ${LIVE}/mcp\n` : '') + `
## Data

- [Daily closes in US dollars](${SITE}data/btc_daily.csv): Bitstamp, from 1 Jan 2012 (CC BY-SA 4.0); see data/LICENSE-prices.md
- [Weekly feed](${SITE}feed.xml)
`);
const recaps = PG.recaps.map((r) => ({ file: r.rel, title: r.title }));
// the latest four in the app's Tools tab
idx = put(idx, 'recaps', recaps.slice(-4).reverse().map((r) => `<li><a href="${SITE}${r.file}" data-noi18n>${esc(r.title)}</a></li>`).join(''));
idx = idx.replace(/<div id="mailbox" class="xbox"( hidden)?>/, `<div id="mailbox" class="xbox"${BD ? '' : ' hidden'}>`).replace(/<form id="mailform" method="post" target="_blank" action="[^"]*">/, `<form id="mailform" method="post" target="_blank" action="${BD ? 'https://buttondown.com/api/emails/embed-subscribe/' + BD : ''}">`)
  .replace(/<div id="tipbox" class="xbox"( hidden)?>/, `<div id="tipbox" class="xbox"${LN ? '' : ' hidden'}>`).replace(/<img id="tipqr" src="[^"]*"/, `<img id="tipqr" src="${LN ? 'tipqr.svg' : ''}"`).replace(/<code id="tipaddr" data-noi18n>[^<]*<\/code>/, `<code id="tipaddr" data-noi18n>${esc(LN)}</code>`).replace(/<a id="tiplink" href="[^"]*">/, `<a id="tiplink" href="${LN ? 'lightning:' + LN : ''}">`)
  .replace(/<div id="showcase" class="xbox"( hidden)?>/, `<div id="showcase" class="xbox"${SHOW ? '' : ' hidden'}>`).replace(/<a id="showlink" href="[^"]*">/, `<a id="showlink" href="${esc(SHOW)}">`)
  .replace(/<!--work-->(?: · <a href="work-with-kheai\.html">Work with kheai<\/a>)?/, CFG.workPage === true ? '<!--work--> · <a href="work-with-kheai.html">Work with kheai</a>' : '<!--work-->');
fs.writeFileSync(path.join(R, 'data/site_on.json'), JSON.stringify({ lightning: LN }));
const stamp = M.isoOf(LAST).replace(/-/g, '');
// cache-bust the page script so a new index.html never runs an old app.js
const appv = require('crypto').createHash('sha1').update(rd('app.js')).digest('hex').slice(0, 10);
idx = idx.replace(/app\.js\?v=[0-9a-f]+/, `app.js?v=${appv}`);
const morev = require('crypto').createHash('sha1').update(rd('app-more.js')).digest('hex').slice(0, 10);
idx = idx.replace(/<meta name="more-v" content="[0-9a-f]*">/, `<meta name="more-v" content="${morev}">`);
idx = idx.replace(/og\.png(\?v=\d+)?"/g, `og.png?v=${stamp}"`);
fs.writeFileSync(path.join(R, 'index.html'), idx);
let st = rd('story.html'); st = put(st, 'steps', SC.build(S, LAST, EV).html); st = st.replace(/og\.png(\?v=\d+)?"/g, `og.png?v=${stamp}"`); fs.writeFileSync(path.join(R, 'story.html'), st);
// Malay and Chinese pages
const LANGS = { ms: { html: 'ms', note: 'Terjemahan ini dibuat dengan AI dan belum disemak oleh penutur asli. Sesetengah nota panjang masih dalam bahasa Inggeris.' }, zh: { html: 'zh-Hans', note: '此翻译由AI完成，尚待母语人士审阅。部分较长的说明仍为英文。' } };
let inFaq = false; // the questions are written so no comma rides on a number
for (const [l, cfg] of Object.entries(LANGS)) {
  const D = JSON.parse(rd(`lang/${l}.json`)), tr = (s) => { const { key, vals } = I18.template(s); const t = D[key]; if (t == null) { if (/[A-Za-z]{3}/.test(key)) missing[key] = 1; return null; } return I18.tidy(t.replace(/\{(\d+)\}/g, (m, i, at, str) => { if (vals[+i] == null) return ''; const v = /\S/.test(str.charAt(at + m.length)) ? vals[+i].replace(/,$/, '') : vals[+i]; return inFaq ? I18.locDate(v.replace(/,$/, ''), l) : I18.loc(v, l); }), l); };
  const trText = (raw) => { if (!/[A-Za-z]{2}/.test(raw)) return raw; const dec = raw.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'); const o = tr(dec.trim()); return o == null ? raw : raw.match(/^\s*/)[0] + esc(o) + raw.match(/\s*$/)[0]; };
  // split head/body; translate body text nodes outside scripts and styles, plus a few attributes
  let out = '', inSkip = false, keep = false; inFaq = false; const parts = idx.split(/(<[^>]+>)/);
  for (const part of parts) {
    if (part.startsWith('<')) {
      if (part === '<!--snap:faq-->') inFaq = true; else if (part === '<!--/snap:faq-->') inFaq = false;
      if (/^<(script|style)\b/i.test(part)) inSkip = true; else if (/^<\/(script|style)>/i.test(part)) inSkip = false;
      if (/data-noi18n/.test(part)) { out += part; keep = !part.startsWith('</'); continue; }
      out += inSkip ? part : part.replace(/\b(aria-label|title|alt|placeholder)="([^"]*)"/g, (m, a, v) => { const o = /[A-Za-z]{2}/.test(v) ? tr(v.replace(/&amp;/g, '&')) : null; return o == null ? m : `${a}="${esc(o)}"`; });
    } else { out += inSkip || keep ? part : trText(part); keep = false; }
  }
  out = out.replace('<html lang="en">', `<html lang="${cfg.html}" data-root="../" data-pagelang="${l}">`)
    .replace(/(href|src)="(manifest\.webmanifest|icon-192\.png|apple-touch-icon\.png|story\.html|models\.js|i18n\.js|embed\.html|feed\.xml|count\.js|sunday\.ics|tipqr\.svg|chart\.html|api\/|app\.js\?v=[0-9a-f]+)"/g, '$1="../$2"')
    .replace(`<link rel="canonical" href="${SITE}">`, `<link rel="canonical" href="${SITE}${l}/">`)
    .replace(/og\.png\?v=/g, `og-${l}.png?v=`)
    .replace(/text=Bitcoin%20price%20outlook/g, 'text=' + encodeURIComponent(tr('Bitcoin price outlook') || 'Bitcoin price outlook'))
    .replace(`<meta property="og:url" content="${SITE}">`, `<meta property="og:url" content="${SITE}${l}/">`)
    .replace(/<meta (name="description"|property="og:title"|property="og:description") content="([^"]*)">/g, (m, a, v) => { const o = tr(v.replace(/&amp;/g, '&')); return o == null ? m : `<meta ${a} content="${esc(o)}">`; })
    .replace(/<small id="langnote" hidden data-noi18n><\/small>/, `<small id="langnote" data-noi18n>${esc(cfg.note)}</small>`);
  if (l === 'zh') out = out.replace(/<\/b> （/g, '</b>（');
  out = out.replace(/(<button type="button" data-lang="(en|ms|zh)" aria-pressed=")(true|false)"/g, (m, a1, bl) => a1 + (bl === l ? 'true' : 'false') + '"');
  out = put(out, 'recaps', (PG.recapsBy[l] || []).slice(-4).reverse().map((r) => `<li><a href="${SITE}${l}/${r.rel}" data-noi18n>${esc(r.title)}</a></li>`).join('')).replace(/<a href="https:\/\/bitcoin\.kheai\.com\/week\/" data-noi18n>All weekly recaps<\/a>/, `<a href="${SITE}${l}/week/" data-noi18n>${esc(tr('All weekly recaps') || 'All weekly recaps')}</a>`);
  out = put(out, 'ld', ldFor(out, l)).replace(/(id="sh(?:wa|tg|x|fb)" data-noi18n href="[^"]*?)https%3A%2F%2Fbitcoin\.kheai\.com%2F/g, `$1https%3A%2F%2Fbitcoin.kheai.com%2F${l}%2F`);
  fs.mkdirSync(path.join(R, l), { recursive: true }); fs.writeFileSync(path.join(R, l, 'index.html'), out);
}
// sitemap and snapshot data for the preview image
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(R, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
  ['', 'ms/', 'zh/'].map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod>${['', 'ms/', 'zh/'].map((h, i) => `<xhtml:link rel="alternate" hreflang="${['en', 'ms', 'zh-Hans'][i]}" href="${SITE}${h}"/>`).join('')}</url>\n`).join('') +
  `  <url><loc>${SITE}story.html</loc><lastmod>${today}</lastmod></url>\n  <url><loc>${SITE}api/</loc><lastmod>${today}</lastmod></url>\n` + PG.pages.map((u) => `  <url><loc>${SITE}${u}</loc>${['', 'ms/', 'zh/'].map((h, k) => `<xhtml:link rel="alternate" hreflang="${['en', 'ms', 'zh-Hans'][k]}" href="${SITE}${h}${u}"/>`).join('')}</url>\n` + ['ms/', 'zh/'].map((h) => `  <url><loc>${SITE}${h}${u}</loc></url>\n`).join('')).join('') + '</urlset>\n');
const fan = []; for (let k = 10; k <= 365; k += 10) { const a = M.forecast(S, LAST, k, 0.6).bl.at; fan.push([LAST + k, a.lo, a.mid, a.hi]); }
const hist = []; for (let d = M.dayOf('2020-01-01'); d <= LAST; d += 3) hist.push([d, S.at(d)]);
fs.writeFileSync(path.join(R, 'data/snapshot.json'), JSON.stringify({ asof: M.isoOf(LAST), asofText: asof, price: Math.round(p), ath: Math.round(P(ath)), fall: Math.round((1 - p / P(ath)) * 100), lo: Math.round(Math.pow(10, f1.lo)), mid: Math.round(Math.pow(10, f1.mid)), hi: Math.round(Math.pow(10, f1.hi)), day: now, toNext, sats: Math.round(sats), fx: +fxNow.toFixed(4), hist, fan }));
// weekly feed from the forecast diary, newest first
const diary = rd('data/diary.csv').trim().split('\n').slice(1).map((l) => l.split(',')).filter((r) => r.length >= 8).reverse().slice(0, 52);
// the weekly Telegram post, which .github/workflows/telegram.yml sends once site.json has "telegramPost": true
if (diary.length) { const [made, close, , , , l1, m1, h1] = diary[0], d = M.dayOf(made), wk = P(d) / P(d - 7) - 1;
  fs.writeFileSync(path.join(R, 'data/telegram.json'), JSON.stringify({ made, photo: `${SITE}og/en/week/${made}.png`, text: `Bitcoin, week to ${fmt(d)}: ${usd(+close)}, ${wk >= 0 ? '+' : '\u2212'}${pc(Math.abs(wk))} on the week.\nMost likely in a year: ${usd(+l1)} to ${usd(+h1)}, middle ${usd(+m1)}.\nIn tests since 2016 the real price landed outside the one-year range about 1 time in ${ONE_IN}. Not financial advice.\n${SITE}week/${made}.html` }, null, 1) + '\n'); }
const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rfc = (iso) => new Date(iso + 'T12:00:00Z').toUTCString();
fs.writeFileSync(path.join(R, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Bitcoin price outlook, weekly</title>
<link>${SITE}</link>
<atom:link href="${SITE}feed.xml" rel="self" type="application/rss+xml"/>
<description>Each Sunday: where bitcoin may be in three months and a year, from the halving cycles, the long-run trend and the last four years of moves. Past patterns, not promises, and not financial advice.</description>
<language>en</language>
<lastBuildDate>${rfc(M.isoOf(LAST))}</lastBuildDate>
` + diary.map(([made, close, l3, m3, h3, l1, m1, h1]) => { const d = fmt(M.dayOf(made)); return `<item>
<title>${x(`Bitcoin outlook from ${d}: most likely ${usd(+l1)} to ${usd(+h1)} in a year`)}</title>
<link>${SITE}week/${made}.html</link>
<guid isPermaLink="false">bitcoin-outlook-${made}</guid>
<pubDate>${rfc(made)}</pubDate>
<description>${x(`From the close of ${usd(+close)} on ${d}, the blend of three models puts bitcoin most likely between ${usd(+l1)} and ${usd(+h1)} a year later (middle ${usd(+m1)}), and between ${usd(+l3)} and ${usd(+h3)} in three months (middle ${usd(+m3)}). In tests since 2016 the real price landed outside the one-year range about 1 time in ${ONE_IN}.`)}</description>
</item>
`; }).join('') + '</channel>\n</rss>\n');
const miss = Object.keys(missing); if (process.env.MISSJSON) fs.writeFileSync(process.env.MISSJSON, JSON.stringify(miss, null, 1));
console.log((USD ? `us data: ${Object.entries(USD.last).map(([k, v]) => k + ' ' + (v || 'none')).join(', ')}\n` : 'us data: none yet\n') + `snapshot: close ${asof}, ${usd(p)}; 1y ${Q(f1.lo)}-${Q(f1.hi)}; story ${SC.CH.length} chapters; pages en, ms, zh; sitemap ${today}` + (miss.length ? `\nnot yet translated (shown in English on the ms and zh pages): ${miss.length}\n  ` + miss.slice(0, 40).join('\n  ') : ''));
