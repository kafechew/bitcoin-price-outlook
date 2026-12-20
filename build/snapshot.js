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
const y2011 = (() => { let s = 0, n = 0; for (let d = M.dayOf('2011-01-01'); d <= M.dayOf('2011-12-31'); d++) { s += P(d); n++; } const fx = Object.entries(RMI.fx).filter(([k]) => k.startsWith('2011-')).map(([, v]) => v); return RMI.plate['2011'] / (s / n * fx.reduce((a, b) => a + b) / fx.length) * 1e8; })();
const b365 = BT.horizons['365'], b90 = BT.horizons['90'];
const measured = EV.map((e) => { const d = M.dayOf(e.date); return d + 30 <= LAST ? { ...e, m: P(d + 30) / P(d) - 1 } : null; }).filter(Boolean).sort((a, b) => Math.abs(b.m) - Math.abs(a.m)).slice(0, 6);
const asof = fmt(LAST);
// headline (same wording as the app's headline(), at the last close, in US dollars)
const answer = `Most likely in a year: <b>${Q(f1.lo)} to ${Q(f1.hi)}</b>, middle ${Q(f1.mid)}.`;
const lead = `Bitcoin is ${usd(p)}, ${pc(1 - p / P(ath))} below its record, on day ${now} after the April 2024 halving. By this day each earlier cycle had already made its low, but three cycles are a thin basis, and the track record below shows how wide the misses can be.`;
const figs = [[usd(p), `Close on ${asof}`, true], [`\u2212${pc(1 - p / P(ath))}`, `Below the ${usd(P(ath))} record of ${fmt(ath)}`], [`Day ${now}`, 'Since the 20 Apr 2024 halving'], [`${toNext} days`, 'To the next halving, about Apr 2028'], [usd(Math.pow(10, pl.trend(LAST))), `Long-run trend; the price is further below it than on ${Math.round((1 - pl.resPct) * 100)}% of past days`]]
  .map(([b, t, a]) => `<div class="fig"><b${a ? ' class="acc"' : ''}>${esc(b)}</b><span>${esc(t)}</span></div>`).join('');
// questions and answers
const QA = [
  ['What is the bitcoin price forecast for the next year?', [`From the close of ${usd(p)} on ${asof}, the blend of three models puts bitcoin most likely between ${Q(f1.lo)} and ${Q(f1.hi)} a year later, with a middle of ${Q(f1.mid)}.`, `For three months ahead the range is ${Q(f3.lo)} to ${Q(f3.hi)}.`, `In the backtest since 2016, ${pc(b365.bl.coverage)} of the blend's one-year ranges held the real price, but its typical miss on the middle was ${Math.round(b365.bl.medianMissPct)}%.`]],
  ['When is the next bitcoin halving?', [`The fifth halving is expected around April 2028, at block 1,050,000, when the reward for each block falls from 3.125 to 1.5625 BTC.`, `That is about ${toNext} days after ${asof}, an estimate from the usual pace of one block every 10 minutes. The last halving was on 20 Apr 2024.`]],
  ['What happened to bitcoin after past halvings?', past.map((c) => `After the ${c.yr} halving, bitcoin peaked ${c.pk - c.hd} days later at ${usd(P(c.pk))}, ${(P(c.pk) / P(c.hd)).toFixed(1)}x its price on halving day, then fell ${pc(1 - P(c.tr) / P(c.pk))} to ${usd(P(c.tr))}.`).concat([`After the 2024 halving, it peaked ${cur.pk - cur.hd} days later at ${usd(P(cur.pk))}, ${(P(cur.pk) / P(cur.hd)).toFixed(1)}x, and closed ${pc(1 - p / P(cur.pk))} below that on ${asof}.`])],
  ['Has bitcoin hit bottom yet?', [`No one can know that in advance.`, `The last three bear markets bottomed ${Math.min(...lowDays)} to ${Math.max(...lowDays)} days after the peak, ${pc(Math.min(...lowFall))} to ${pc(Math.max(...lowFall))} below it.`, `This fall had lasted ${LAST - cur.pk} days on ${asof}, and its worst close so far was ${usd(P(cur.tr))} on ${fmt(cur.tr)}, ${pc(1 - P(cur.tr) / P(cur.pk))} below the peak. It has run longer than past bear markets but not as deep, and three examples can't settle which way it goes.`]],
  ['How much is one bitcoin in ringgit?', [`At the close on ${asof}, one bitcoin was about ${rm(p * fxNow)}, at ${fxNow.toFixed(2)} ringgit per US dollar (the average for ${fmt(M.dayOf(RMI.fxLast + '-01')).replace(/^1 /, '')}).`, 'The live page shows today\u2019s price in ringgit with the RM button.']],
  ['How accurate are bitcoin price predictions?', [`For one to three months ahead, none of this app's models beat simply assuming the price stays the same: the typical three-month miss was ${Math.round(b90.naive.medianMissPct)}% for "no change" and ${Math.round(b90.bl.medianMissPct)}% for the blend.`, `At one year the models help: the best typical miss was ${Math.round(Math.min(b365.pl.medianMissPct, b365.ca.medianMissPct))}%, against ${Math.round(b365.naive.medianMissPct)}% for "no change". Even then, missing by half the price is normal.`]],
  ['How many sats is a plate of nasi lemak?', [`About ${Math.round(sats).toLocaleString('en-US')} sats (hundred-millionths of a bitcoin) for a ${'RM' + plate.toFixed(2)} plate at the close on ${asof}.`, `In 2011 the same plate took about ${Math.round(y2011).toLocaleString('en-US')} sats at that year's average price.`]],
  ['Which events moved the bitcoin price most?', measured.map((e) => [e.title, `(${fmt(M.dayOf(e.date))}): the price was ${e.m >= 0 ? 'up' : 'down'} ${pc(Math.abs(e.m))} after 30 days.`])],
];
const faq = `<h2>Questions people ask</h2>\n    <p class="sub">Answers use the daily close of ${asof} and update every Sunday. Past patterns are not promises, and nothing here is financial advice.</p>\n` +
  QA.map(([q, a]) => `    <h3>${esc(q)}</h3>\n` + (a.length > 2 && q.startsWith('Which') ? `    <ul>${a.map(([t, x]) => `<li><b data-noi18n>${esc(t)}</b> ${esc(x)}</li>`).join('')}</ul>\n` : a.map((x) => `    <p>${esc(x)}</p>\n`).join(''))).join('');
// write into the pages
function put(html, name, content) { const re = new RegExp(`(<!--snap:${name}-->)[\\s\\S]*?(<!--/snap:${name}-->)`); if (!re.test(html)) throw new Error('marker missing: ' + name); return html.replace(re, (m, a, b) => a + content + b); }
let idx = rd('index.html');
idx = put(idx, 'answer', answer); idx = put(idx, 'lead', esc(lead)); idx = put(idx, 'figs', figs); idx = put(idx, 'faq', '\n    ' + faq + '    ');
// weekly recap pages, one per diary row (each Sunday refresh adds a row)
const allDiary = rd('data/diary.csv').trim().split('\n').slice(1).map((l) => l.split(',')).filter((r) => r.length >= 8);
const wk = (r) => ({ made: r[0], close: +r[1], l3: +r[2], m3: +r[3], h3: +r[4], l1: +r[5], m1: +r[6], h1: +r[7] });
const weeks = allDiary.map(wk).filter((w) => M.dayOf(w.made) <= LAST);
const page = (title, desc, canon, body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canon}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canon}">
<meta property="og:image" content="${SITE}og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/rss+xml" title="Bitcoin price outlook, weekly" href="${SITE}feed.xml">
<link rel="icon" href="${SITE}icon-192.png">
<style>
:root{color-scheme:light dark;--bg:light-dark(#ffffff,#0e0e0e);--ink:light-dark(#111111,#f1f1f1);--mute:light-dark(#5f5f5f,#a3a3a3);--line:light-dark(#e2e2e2,#2b2b2b);--acc:#f7931a;--acc2:light-dark(#b85f00,#ffb257)}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
header{background:#111;color:#f4f4f4;border-top:6px solid var(--acc)}
.wrap{max-width:760px;margin:0 auto;padding:0 20px}
header .wrap{padding:22px 20px}
header a{color:#ffb257}
h1{font-size:clamp(26px,4.5vw,38px);line-height:1.15;margin:8px 0}
h2{font-size:22px;margin:28px 0 8px}
.figs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px;background:var(--line);border:2px solid var(--line);margin:16px 0}
.figs div{background:var(--bg);padding:10px 12px}.figs b{display:block;font-size:24px;line-height:1.2}.figs span{font-size:14px;color:var(--mute)}
a{color:var(--acc2)}
li{margin:6px 0}
footer{color:var(--mute);font-size:14px;padding:28px 0 40px}
</style>
</head>
<body>
${body}
<script src="${SITE}count.js" defer></script>
</body>
</html>
`;
const recapOf = (w, i) => {
  const d = M.dayOf(w.made), prevD = d - 7, p0 = P(prevD), chg = w.close / p0 - 1, prev = weeks[i - 1];
  let hiD = prevD + 1, loD = prevD + 1; for (let x = prevD + 1; x <= d; x++) { if (S.at(x) > S.at(hiD)) hiD = x; if (S.at(x) < S.at(loD)) loD = x; }
  let rec = S.day0; for (let x = S.day0; x <= d; x++) if (S.at(x) > S.at(rec)) rec = x;
  const evs = EV.filter((e) => { const x = M.dayOf(e.date); return x > prevD && x <= d; });
  const fxw = RMI.fx[w.made.slice(0, 7)] || RMI.fx[RMI.fxLast];
  const title = `Bitcoin week to ${fmt(d)}: ${usd(w.close)}, ${chg >= 0 ? 'up' : 'down'} ${pc(Math.abs(chg))} on the week`;
  const desc = `Bitcoin closed the week at ${usd(w.close)} on ${fmt(d)}. The blend of three models put it most likely between ${usd(w.l1)} and ${usd(w.h1)} a year later.`;
  const fc = prev ? `Last week the one-year range was ${usd(prev.l1)} to ${usd(prev.h1)} (middle ${usd(prev.m1)}); this week it is ${usd(w.l1)} to ${usd(w.h1)} (middle ${usd(w.m1)}).` : `The one-year range is ${usd(w.l1)} to ${usd(w.h1)}, with a middle of ${usd(w.m1)}. This is the first saved week, so there is no earlier week to compare.`;
  const nav = [prev ? `<a href="${SITE}week/${prev.made}.html">\u2190 Week to ${fmt(M.dayOf(prev.made))}</a>` : '', weeks[i + 1] ? `<a href="${SITE}week/${weeks[i + 1].made}.html">Week to ${fmt(M.dayOf(weeks[i + 1].made))} \u2192</a>` : ''].filter(Boolean).join(' \u00b7 ');
  const body = `<header><div class="wrap"><a href="${SITE}">\u2190 Bitcoin price outlook</a> \u00b7 <a href="${SITE}week/">All weeks</a><h1>${esc(title)}</h1><p>${esc(desc)}</p></div></header>
<main class="wrap">
<div class="figs"><div><b>${esc(usd(w.close))}</b><span>close on ${esc(fmt(d))}, about ${esc(rm(w.close * fxw))}</span></div><div><b>${esc((chg >= 0 ? '+' : '\u2212') + pc(Math.abs(chg)))}</b><span>from ${esc(usd(p0))} a week earlier</span></div><div><b>${esc(usd(P(hiD)))} / ${esc(usd(P(loD)))}</b><span>highest and lowest close of the week</span></div><div><b>\u2212${esc(pc(1 - w.close / P(rec)))}</b><span>below the ${esc(usd(P(rec)))} record of ${esc(fmt(rec))}</span></div></div>
<h2>The forecast</h2>
<p>${esc(fc)} For three months ahead it is ${esc(usd(w.l3))} to ${esc(usd(w.h3))}. Each range should hold the real price about four times in five.</p>
<h2>The cycle</h2>
<p>Day ${d - M.HALVINGS[4].day} after the April 2024 halving, and about ${M.HALVINGS[5].day - d} days before the next one, expected around April 2028.</p>
<h2>In the news</h2>
${evs.length ? '<ul>' + evs.map((e) => `<li><b>${esc(fmt(M.dayOf(e.date)))}: ${esc(e.title)}.</b> ${esc(e.note || '')} <a href="${esc(e.src)}" rel="noopener">Source</a></li>`).join('') + '</ul>' : '<p>No event from the app\u2019s list fell in this week.</p>'}
${nav ? `<p>${nav}</p>` : ''}
<p><a href="${SITE}">Open the full forecast, odds and charts</a></p>
</main>
<footer class="wrap">Prices are daily closes in US dollars from Coin Metrics and Bitstamp. Past patterns are not promises, and nothing here is financial advice.</footer>`;
  return { file: `week/${w.made}.html`, title, desc, html: page(title, desc, `${SITE}week/${w.made}.html`, body) };
};
fs.mkdirSync(path.join(R, 'week'), { recursive: true });
const recaps = weeks.map(recapOf);
for (const r of recaps) fs.writeFileSync(path.join(R, r.file), r.html);
fs.writeFileSync(path.join(R, 'week/index.html'), page('Bitcoin weekly recaps | Bitcoin price outlook', 'A short page each Sunday on bitcoin\u2019s price, the one-year forecast and the week\u2019s news.', `${SITE}week/`, `<header><div class="wrap"><a href="${SITE}">\u2190 Bitcoin price outlook</a><h1>Bitcoin weekly recaps</h1><p>A short page each Sunday on bitcoin\u2019s price, the one-year forecast and the week\u2019s news.</p></div></header>
<main class="wrap"><ul>${recaps.slice().reverse().map((r) => `<li><a href="${SITE}${r.file}">${esc(r.title)}</a></li>`).join('')}</ul></main>
<footer class="wrap">Past patterns are not promises, and nothing here is financial advice.</footer>`));
// the latest four in the app's Tools tab
idx = put(idx, 'recaps', recaps.slice(-4).reverse().map((r) => `<li><a href="${SITE}${r.file}" data-noi18n>${esc(r.title)}</a></li>`).join(''));
const stamp = M.isoOf(LAST).replace(/-/g, '');
idx = idx.replace(/og\.png(\?v=\d+)?"/g, `og.png?v=${stamp}"`);
fs.writeFileSync(path.join(R, 'index.html'), idx);
let st = rd('story.html'); st = put(st, 'steps', SC.build(S, LAST, EV).html); st = st.replace(/og\.png(\?v=\d+)?"/g, `og.png?v=${stamp}"`); fs.writeFileSync(path.join(R, 'story.html'), st);
// Malay and Chinese pages
// ----- one page per event, the next-halving page, how it was made and privacy -----
const slugOf = (e) => e.date + '-' + e.title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
const sgn = (x) => (x >= 0 ? '+' : '\u2212') + pc(Math.abs(x));
const ordH = ['', '1st', '2nd', '3rd', '4th', '5th'];
const cycleText = (d) => { const k = M.cycleOf(d); return k === 0 ? `${d - M.HALVINGS[0].day} days after the first block, before any halving` : `day ${d - M.HALVINGS[k].day} after the ${M.HALVINGS[k].date.slice(0, 4)} halving`; };
const recBefore = (d) => { let r = S.day0; for (let x = S.day0; x <= d; x++) if (S.at(x) > S.at(r)) r = x; return r; };
// a small static price chart: 90 days before to 180 days after a day, log scale
function miniChart(d, label) {
  const a = Math.max(S.day0, d - 90), b = Math.min(LAST, d + 180), W = 680, H = 220, L = 54, R = 10, T = 14, B = 24;
  let lo = Infinity, hi = -Infinity; for (let x = a; x <= b; x++) { const v = S.at(x); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  lo -= 0.03; hi += 0.03; const X = (x) => L + (x - a) / Math.max(1, b - a) * (W - L - R), Y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
  let pts = ''; for (let x = a; x <= b; x += Math.max(1, Math.floor((b - a) / 200))) pts += `${X(x).toFixed(1)},${Y(S.at(x)).toFixed(1)} `; pts += `${X(b).toFixed(1)},${Y(S.at(b)).toFixed(1)}`;
  const ticks = []; const e0 = Math.floor(lo), e1 = Math.ceil(hi); for (let e = e0; e <= e1; e++) for (const m of [1, 2, 5]) { const v = Math.log10(m) + e; if (v > lo && v < hi) ticks.push(v); }
  const tk = ticks.length > 5 ? ticks.filter((_, i) => i % 2 === 0) : ticks;
  const lab = (v) => { const p = Number(Math.pow(10, v).toPrecision(2)); return '$' + (p >= 1e6 ? p / 1e6 + 'M' : p >= 1000 ? p / 1000 + 'k' : p); };
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}" style="width:100%;height:auto;display:block;margin:12px 0">`
    + tk.map((v) => `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="currentColor" stroke-opacity=".15"/><text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="currentColor" fill-opacity=".6">${lab(v)}</text>`).join('')
    + `<polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.8"/>`
    + `<line x1="${X(d).toFixed(1)}" x2="${X(d).toFixed(1)}" y1="${T}" y2="${H - B}" stroke="#f7931a" stroke-width="2"/><circle cx="${X(d).toFixed(1)}" cy="${Y(S.at(d)).toFixed(1)}" r="5" fill="#f7931a"/>`
    + `<text x="${L}" y="${H - 6}" font-size="12" fill="currentColor" fill-opacity=".6">${esc(fmt(a))}</text><text x="${W - R}" y="${H - 6}" text-anchor="end" font-size="12" fill="currentColor" fill-opacity=".6">${esc(fmt(b))}</text></svg>`;
}
const EVS = EV.map((e) => ({ ...e, d: M.dayOf(e.date), slug: slugOf(e) })).filter((e) => e.d >= S.day0 && e.d <= LAST).sort((a, b) => a.d - b.d);
const later = (d, n) => d + n <= LAST ? P(d + n) / P(d) - 1 : null;
const eventPages = EVS.map((e, i) => {
  const p0 = P(e.d), m7 = later(e.d, 7), m30 = later(e.d, 30), m90 = later(e.d, 90), m365 = later(e.d, 365), b30 = e.d - 30 >= S.day0 ? p0 / P(e.d - 30) - 1 : null;
  const rec = recBefore(e.d), below = 1 - p0 / P(rec);
  const title = `${e.title} (${fmt(e.d)}): what bitcoin did next`;
  const ans = m30 == null ? `Bitcoin closed at ${usd(p0)} on ${fmt(e.d)}, the day of this event. It is too soon to say what came after: the 30-day mark falls on ${fmt(e.d + 30)}.`
    : `Bitcoin closed at ${usd(p0)} on ${fmt(e.d)}. Thirty days later it was ${usd(P(e.d + 30))}, ${m30 >= 0 ? 'up' : 'down'} ${pc(Math.abs(m30))}${m90 != null ? `, and after 90 days ${usd(P(e.d + 90))}, ${m90 >= 0 ? 'up' : 'down'} ${pc(Math.abs(m90))}` : ''}.`;
  const desc = `${e.note} ${ans}`.slice(0, 300);
  const same = EVS.filter((x) => x.cat === e.cat && x.slug !== e.slug).slice(-6);
  const prev = EVS[i - 1], next = EVS[i + 1];
  const fig = (b, t) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`;
  const body = `<header><div class="wrap"><a href="${SITE}">\u2190 Bitcoin price outlook</a> \u00b7 <a href="${SITE}event/">All events</a><h1>${esc(e.title)}: what bitcoin did next</h1><p>${esc(ans)}</p></div></header>
<main class="wrap">
<p>${esc(e.note)} <a href="${esc(e.src)}" rel="noopener">Source</a></p>
<div class="figs">${fig(usd(p0), `close on ${fmt(e.d)}`)}${fig(m7 == null ? 'not yet' : sgn(m7), '7 days later')}${fig(m30 == null ? 'not yet' : sgn(m30), '30 days later')}${fig(m90 == null ? 'not yet' : sgn(m90), '90 days later')}${fig(m365 == null ? 'not yet' : sgn(m365), 'one year later')}${fig(b30 == null ? '\u2013' : sgn(b30), 'in the 30 days before')}</div>
${miniChart(e.d, `Bitcoin price from 90 days before to 180 days after ${fmt(e.d)}`)}
<h2>Where it fell in the cycle</h2>
<p>It came on ${esc(cycleText(e.d))}. The price was ${below < 0.005 ? 'at a record high that day' : `${pc(below)} below the record of ${usd(P(rec))} set on ${fmt(rec)}`}. This is a ${esc(e.cat)} event, which the app tags as moving the price ${e.dir === 'up' ? 'up' : e.dir === 'down' ? 'down' : 'either way'}.</p>
<p>One event rarely explains a move by itself. Across all ${EVS.length} events in the app, where the halving cycle stood mattered more than the news.</p>
${same.length ? `<h2>Other ${esc(e.cat)} events</h2><ul>${same.map((x) => `<li><a href="${SITE}event/${x.slug}.html">${esc(x.title)}</a> (${esc(fmt(x.d))})</li>`).join('')}</ul>` : ''}
<p>${[prev ? `<a href="${SITE}event/${prev.slug}.html">\u2190 ${esc(prev.title)}</a>` : '', next ? `<a href="${SITE}event/${next.slug}.html">${esc(next.title)} \u2192</a>` : ''].filter(Boolean).join(' \u00b7 ')}</p>
<p><a href="${SITE}">Open the forecast and the average path after each kind of event</a></p>
</main>
<footer class="wrap">Prices are daily closes in US dollars from Coin Metrics and Bitstamp, updated every Sunday. Past patterns are not promises, and nothing here is financial advice. <a href="${SITE}how-it-was-made.html">How this was made</a> \u00b7 <a href="${SITE}privacy.html">Privacy</a></footer>`;
  return { file: `event/${e.slug}.html`, html: page(title + ' | Bitcoin price outlook', desc, `${SITE}event/${e.slug}.html`, body) };
});
fs.mkdirSync(path.join(R, 'event'), { recursive: true });
for (const f of fs.readdirSync(path.join(R, 'event'))) if (/\.html$/.test(f) && f !== 'index.html' && !eventPages.some((ep) => ep.file === 'event/' + f)) fs.unlinkSync(path.join(R, 'event', f));
for (const ep of eventPages) fs.writeFileSync(path.join(R, ep.file), ep.html);
{
  const years = [...new Set(EVS.map((e) => e.date.slice(0, 4)))].reverse();
  fs.writeFileSync(path.join(R, 'event/index.html'), page('Bitcoin events and what the price did next | Bitcoin price outlook', `${EVS.length} dated events since 2011, from hacks and bans to ETFs and rate rises, with bitcoin's price 30 and 90 days later.`, `${SITE}event/`, `<header><div class="wrap"><a href="${SITE}">\u2190 Bitcoin price outlook</a><h1>Bitcoin events and what the price did next</h1><p>${EVS.length} dated events since 2011, each with bitcoin's close that day and the move 30 days later. Of those old enough to measure, ${measured.filter((x) => x.m < 0).length} of ${measured.length} were followed by a lower price.</p></div></header>
<main class="wrap">${years.map((y) => `<h2>${y}</h2><ul>${EVS.filter((e) => e.date.startsWith(y)).reverse().map((e) => { const m = later(e.d, 30); return `<li><a href="${SITE}event/${e.slug}.html">${esc(e.title)}</a> (${esc(fmt(e.d))}): ${m == null ? 'too recent to measure' : `${sgn(m)} after 30 days`}</li>`; }).join('')}</ul>`).join('\n')}</main>
<footer class="wrap">Past patterns are not promises, and nothing here is financial advice. <a href="${SITE}how-it-was-made.html">How this was made</a> \u00b7 <a href="${SITE}privacy.html">Privacy</a></footer>`));
}
// the next halving
{
  const H5 = M.HALVINGS[5], dTo = H5.day - LAST, mon = new Date(M.GENESIS + H5.day * M.DAY).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const rows = cyc.map((c) => { const hp = P(c.hd), pkP = P(c.pk), trP = P(c.tr), done = c.k < 4; return `<tr><td>${ordH[c.k]}, ${esc(fmt(c.hd))}</td><td>${(c.k * 210000).toLocaleString('en-US')}</td><td>${M.HALVINGS[c.k].reward} BTC</td><td>${esc(usd(hp))}</td><td>${esc(usd(pkP))}, ${(pkP / hp).toFixed(1)}x, day ${c.pk - c.hd}</td><td>${done ? `${esc(usd(trP))}, \u2212${pc(1 - trP / pkP)}, day ${c.tr - c.hd}` : `${esc(usd(trP))} so far, \u2212${pc(1 - trP / pkP)}`}</td></tr>`; }).join('');
  const body = `<header><div class="wrap"><a href="${SITE}">\u2190 Bitcoin price outlook</a><h1>The next bitcoin halving: around ${esc(mon)}</h1><p>The fifth halving is expected around ${esc(mon)}, at block 1,050,000, when the new bitcoin paid for each block falls from 3.125 to 1.5625 BTC. On ${esc(asof)} that was about <b id="hdays">${dTo} days</b> away, at the usual pace of one block every 10 minutes.</p><p id="hlive" hidden></p></div></header>
<main class="wrap">
<h2>What a halving is</h2>
<p>Bitcoin pays the miner of each new block a set number of new coins. Every 210,000 blocks, about four years, that number halves. It started at 50 BTC in 2009 and is 3.125 BTC now. The halvings continue until about 2140, when the 21 million coins are all mined.</p>
<h2>What happened after each halving</h2>
<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%;font-size:15px"><thead><tr><th align="left">Halving</th><th align="left">Block</th><th align="left">Reward after</th><th align="left">Price that day</th><th align="left">Peak after</th><th align="left">Low after the peak</th></tr></thead><tbody>${rows}</tbody></table></div>
<p>Each past cycle peaked ${Math.min(...past.map((c) => c.pk - c.hd))} to ${Math.max(...past.map((c) => c.pk - c.hd))} days after its halving, then fell ${Math.round(Math.min(...lowFall) * 100)}% to ${Math.round(Math.max(...lowFall) * 100)}% to a low. The current cycle peaked at ${usd(P(cur.pk))} on ${fmt(cur.pk)}, day ${cur.pk - cur.hd}, and on ${asof}, day ${now}, the price was ${usd(p)}.</p>
<h2>Why this is thin evidence</h2>
<p>Three finished cycles are very few to learn from. Each peak was smaller than the one before, and big buyers such as funds now trade bitcoin, so the next cycle may not look like the last ones. The app's track record shows how wide forecasts miss.</p>
<p><a href="${SITE}">See the one-year forecast, the cycle chart and the live countdown</a> \u00b7 <a href="${SITE}story.html">The story of bitcoin since 2010</a></p>
</main>
<footer class="wrap">Block dates are estimates until the block is mined. Prices are daily closes in US dollars from Coin Metrics and Bitstamp, updated every Sunday. Nothing here is financial advice. <a href="${SITE}how-it-was-made.html">How this was made</a> \u00b7 <a href="${SITE}privacy.html">Privacy</a></footer>
<script>(async()=>{try{const r=await fetch('https://mempool.space/api/blocks/tip/height');const h=+await r.text();if(!(h>0))return;const left=1050000-h,at=new Date(Date.now()+left*6e5);document.getElementById('hlive').hidden=false;document.getElementById('hlive').textContent='Live: block '+h.toLocaleString('en-US')+', so '+left.toLocaleString('en-US')+' blocks to go, around '+at.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})+'.'}catch(e){}})()</script>`;
  fs.mkdirSync(path.join(R, 'halving'), { recursive: true });
  fs.writeFileSync(path.join(R, 'halving/index.html'), page(`Next bitcoin halving: around ${mon} | Bitcoin price outlook`, `The fifth bitcoin halving is expected around ${mon} at block 1,050,000, when the block reward falls to 1.5625 BTC. What happened after each past halving.`, `${SITE}halving/`, body));
}
// how it was made, and privacy
fs.writeFileSync(path.join(R, 'how-it-was-made.html'), page('How the Bitcoin price outlook was made | Bitcoin price outlook', 'A small case study in building a forecast site that people, search engines and AI tools can all read.', `${SITE}how-it-was-made.html`, `<header><div class="wrap"><a href="${SITE}">\u2190 Bitcoin price outlook</a><h1>How the Bitcoin price outlook was made</h1><p>A small case study in building a forecast site that people, search engines and AI tools can all read.</p></div></header>
<main class="wrap">
<h2>What it is</h2>
<p>An open forecast of where bitcoin may be in a year, built from ${Math.round((LAST - S.day0) / 365.25)} years of daily prices, the four halving cycles and ${EVS.length} dated events. It shows its own track record, so visitors can see how wide the misses are. It is a study of past patterns, not financial advice, with no ads and no buying links.</p>
<h2>How the forecast works</h2>
<p>Three simple models are blended: a long-run power-law trend, the paths of earlier halving cycles shrunk toward each other, and the spread of the last four years of moves. A backtest made a forecast from the 1st of every month since 2016 using only prices known then. At one year, ${pc(b365.bl.coverage)} of the blend's ranges held the real price, but its typical miss on the middle was ${Math.round(b365.bl.medianMissPct)}%. A forecast diary saves each week's forecast so the real record builds up over time.</p>
<h2>What makes it findable</h2>
<ul>
<li>The forecast, the figures and the answers are written into the HTML each week, so tools that don't run scripts can read them.</li>
<li>Malay and Chinese have their own pages at /ms/ and /zh/, linked to the English one, each with its own link preview picture.</li>
<li>A questions section answers what people search for, with the answer in the first sentence.</li>
<li>Each of the ${EVS.length} events has its own page, there is a page for the next halving, and a short recap page is added every week.</li>
<li>A sitemap lists every page, and a feed carries the weekly outlook.</li>
<li>Visitors can share a picture or a short replay video of bitcoin since 2010.</li>
</ul>
<h2>What was left out on purpose</h2>
<p>No llms.txt file and no FAQ markup, because neither has a confirmed effect on search or AI answers. No promise of rankings, since nobody outside a search engine can promise that. No ads, tips or referral links.</p>
<h2>Where the data comes from</h2>
<p>Daily closes from the Coin Metrics free data archive (CC BY-NC 4.0) to May 2026, then Bitstamp minute data, refreshed every Sunday. Live prices from CoinGecko or Coinbase, network data from mempool.space, exchange rates from the European Central Bank through Frankfurter. Each event links to its own source.</p>
<p><a href="https://kheai.com/"><b>See kheai.com</b></a> \u00b7 <a href="https://kheai.com/blog/what-is-visibility-engineering">What is visibility engineering?</a></p>
</main>
<footer class="wrap">Nothing here is financial advice. Bitcoin has had only four halvings, so every pattern rests on a handful of examples. <a href="${SITE}privacy.html">Privacy</a></footer>`));
fs.writeFileSync(path.join(R, 'privacy.html'), page('Privacy | Bitcoin price outlook', 'This site has no accounts and no sign-up. What you type stays in your browser.', `${SITE}privacy.html`, `<header><div class="wrap"><a href="${SITE}">\u2190 Bitcoin price outlook</a><h1>Privacy</h1><p>This site has no accounts and no sign-up. What you type stays in your browser.</p></div></header>
<main class="wrap">
<ul>
<li>Your language, your guesses in the game, your price alerts, the buys in My stack, your saved day, your best quiz score and whether you've seen the Start here cards are kept in your browser's local storage, on your own device only. Clearing the site's data removes them.</li>
<li>Your browser fetches live data straight from CoinGecko or Coinbase (price), mempool.space (blocks and fees) and Frankfurter or ExchangeRate-API (exchange rates). Like any website, those services can see that a request came from your device.</li>
<li>Visit counts use GoatCounter when switched on, which counts visits without cookies or personal data.</li>
<li>Share pictures and videos are made on your device and only go where you send them.</li>
<li>The site shows no ads.</li>
</ul>
</main>
<footer class="wrap">Nothing here is financial advice. <a href="${SITE}how-it-was-made.html">How this was made</a></footer>`));
const LANGS = { ms: { html: 'ms', note: 'Terjemahan ini dibuat dengan AI dan belum disemak oleh penutur asli. Sesetengah nota panjang masih dalam bahasa Inggeris.' }, zh: { html: 'zh-Hans', note: '此翻译由AI完成，尚待母语人士审阅。部分较长的说明仍为英文。' } };
const missing = {}; let inFaq = false; // the questions are written so no comma rides on a number
for (const [l, cfg] of Object.entries(LANGS)) {
  const D = JSON.parse(rd(`lang/${l}.json`)), tr = (s) => { const { key, vals } = I18.template(s); const t = D[key]; if (t == null) { if (/[A-Za-z]{3}/.test(key)) missing[key] = 1; return null; } return I18.tidy(t.replace(/\{(\d+)\}/g, (_, i) => vals[+i] == null ? '' : inFaq ? I18.locDate(vals[+i].replace(/,$/, ''), l) : I18.loc(vals[+i], l)), l); };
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
    .replace(/(href|src)="(manifest\.webmanifest|icon-192\.png|apple-touch-icon\.png|story\.html|models\.js|i18n\.js|embed\.html|feed\.xml|count\.js|sunday\.ics|halving\/|event\/|week\/|how-it-was-made\.html|privacy\.html)"/g, '$1="../$2"')
    .replace(`<link rel="canonical" href="${SITE}">`, `<link rel="canonical" href="${SITE}${l}/">`)
    .replace(/og\.png\?v=/g, `og-${l}.png?v=`)
    .replace(`<meta property="og:url" content="${SITE}">`, `<meta property="og:url" content="${SITE}${l}/">`)
    .replace(/<meta (name="description"|property="og:title"|property="og:description") content="([^"]*)">/g, (m, a, v) => { const o = tr(v.replace(/&amp;/g, '&')); return o == null ? m : `<meta ${a} content="${esc(o)}">`; })
    .replace(/<small id="langnote" hidden data-noi18n><\/small>/, `<small id="langnote" data-noi18n>${esc(cfg.note)}</small>`);
  fs.mkdirSync(path.join(R, l), { recursive: true }); fs.writeFileSync(path.join(R, l, 'index.html'), out);
}
// sitemap and snapshot data for the preview image
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(R, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
  ['', 'ms/', 'zh/'].map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod>${['', 'ms/', 'zh/'].map((h, i) => `<xhtml:link rel="alternate" hreflang="${['en', 'ms', 'zh-Hans'][i]}" href="${SITE}${h}"/>`).join('')}</url>\n`).join('') +
  `  <url><loc>${SITE}story.html</loc><lastmod>${today}</lastmod></url>\n  <url><loc>${SITE}week/</loc><lastmod>${today}</lastmod></url>\n` + ['halving/', 'event/', 'how-it-was-made.html', 'privacy.html'].map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>\n`).join('') + EVS.map((e) => `  <url><loc>${SITE}event/${e.slug}.html</loc></url>\n`).join('') + allDiary.map((r) => `  <url><loc>${SITE}week/${r[0]}.html</loc></url>\n`).join('') + '</urlset>\n');
const fan = []; for (let k = 10; k <= 365; k += 10) { const a = M.forecast(S, LAST, k, 0.6).bl.at; fan.push([LAST + k, a.lo, a.mid, a.hi]); }
const hist = []; for (let d = M.dayOf('2020-01-01'); d <= LAST; d += 3) hist.push([d, S.at(d)]);
fs.writeFileSync(path.join(R, 'data/snapshot.json'), JSON.stringify({ asof: M.isoOf(LAST), asofText: asof, price: Math.round(p), ath: Math.round(P(ath)), fall: Math.round((1 - p / P(ath)) * 100), lo: Math.round(Math.pow(10, f1.lo)), mid: Math.round(Math.pow(10, f1.mid)), hi: Math.round(Math.pow(10, f1.hi)), day: now, toNext, sats: Math.round(sats), fx: +fxNow.toFixed(4), hist, fan }));
// weekly feed from the forecast diary, newest first
const diary = rd('data/diary.csv').trim().split('\n').slice(1).map((l) => l.split(',')).filter((r) => r.length >= 8).reverse().slice(0, 52);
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
<description>${x(`From the close of ${usd(+close)} on ${d}, the blend of three models puts bitcoin most likely between ${usd(+l1)} and ${usd(+h1)} a year later (middle ${usd(+m1)}), and between ${usd(+l3)} and ${usd(+h3)} in three months (middle ${usd(+m3)}). The real price lands outside these ranges about one time in five.`)}</description>
</item>
`; }).join('') + '</channel>\n</rss>\n');
const miss = Object.keys(missing); if (process.env.MISSJSON) fs.writeFileSync(process.env.MISSJSON, JSON.stringify(miss, null, 1));
console.log(`snapshot: close ${asof}, ${usd(p)}; 1y ${Q(f1.lo)}-${Q(f1.hi)}; story ${SC.CH.length} chapters; pages en, ms, zh; sitemap ${today}` + (miss.length ? `\nnot yet translated (shown in English on the ms and zh pages): ${miss.length}\n  ` + miss.slice(0, 40).join('\n  ') : ''));
