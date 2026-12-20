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
    .replace(/(href|src)="(manifest\.webmanifest|icon-192\.png|apple-touch-icon\.png|story\.html|models\.js|i18n\.js|embed\.html|feed\.xml|count\.js|sunday\.ics)"/g, '$1="../$2"')
    .replace(`<link rel="canonical" href="${SITE}">`, `<link rel="canonical" href="${SITE}${l}/">`)
    .replace(`<meta property="og:url" content="${SITE}">`, `<meta property="og:url" content="${SITE}${l}/">`)
    .replace(/<meta (name="description"|property="og:title"|property="og:description") content="([^"]*)">/g, (m, a, v) => { const o = tr(v.replace(/&amp;/g, '&')); return o == null ? m : `<meta ${a} content="${esc(o)}">`; })
    .replace(/<small id="langnote" hidden data-noi18n><\/small>/, `<small id="langnote" data-noi18n>${esc(cfg.note)}</small>`);
  fs.mkdirSync(path.join(R, l), { recursive: true }); fs.writeFileSync(path.join(R, l, 'index.html'), out);
}
// sitemap and snapshot data for the preview image
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(R, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
  ['', 'ms/', 'zh/'].map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod>${['', 'ms/', 'zh/'].map((h, i) => `<xhtml:link rel="alternate" hreflang="${['en', 'ms', 'zh-Hans'][i]}" href="${SITE}${h}"/>`).join('')}</url>\n`).join('') +
  `  <url><loc>${SITE}story.html</loc><lastmod>${today}</lastmod></url>\n  <url><loc>${SITE}week/</loc><lastmod>${today}</lastmod></url>\n` + allDiary.map((r) => `  <url><loc>${SITE}week/${r[0]}.html</loc></url>\n`).join('') + '</urlset>\n');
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
