// The standalone pages, each in English, Malay and Chinese: weekly recaps, one page per event, the next halving,
// Bitcoin in 5 minutes, how it was made, and privacy. Called by build/snapshot.js, which passes the week's figures.
// Sentences are written in English and swapped for the lang/ms.json and lang/zh.json translations; numbers, prices and
// dates in a sentence become {0}, {1}... so one translation fits every week. A sentence with no translation stays in English.
const fs = require('fs'), path = require('path');

module.exports = function build(c) {
  const { CFG = {}, USD = null, BT, R, S, M, P, EV, RMI, LAST, cyc, past, cur, lowFall, now, p, asof, b365, measured, weeks, I18, fmt, usd, rm, pc, esc, SITE, missing } = c;
  const LANGS = ['en', 'ms', 'zh'], HTML_LANG = { en: 'en', ms: 'ms', zh: 'zh-Hans' };
  const DICT = { ms: JSON.parse(fs.readFileSync(path.join(R, 'lang/ms.json'), 'utf8')), zh: JSON.parse(fs.readFileSync(path.join(R, 'lang/zh.json'), 'utf8')) };
  const T = (l, s) => {
    if (l === 'en') return s;
    const { key, vals } = I18.template(s), t = DICT[l][key];
    if (t == null) { if (/[A-Za-z]{3}/.test(key)) missing[key] = 1; return s; }
    return I18.tidy(t.replace(/\{(\d+)\}/g, (m, i, at, str) => vals[+i] == null ? '' : I18.loc(/\S/.test(str.charAt(at + m.length)) ? vals[+i].replace(/,$/, '') : vals[+i], l)), l).replace(/,\s*([,，。])/g, '$1');
  };
  const base = (l) => SITE + (l === 'en' ? '' : l + '/');
  const out = (l, rel, html) => { const f = path.join(R, l === 'en' ? '' : l, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };
  const FD = (l, d) => l === 'en' ? fmt(d) : I18.locDate(fmt(d), l);
  const sgn = (x) => (x >= 0 ? '+' : '\u2212') + pc(Math.abs(x));
  const ord = ['', '1st', '2nd', '3rd', '4th', '5th'];
  const pages = [];   // [relative path] for the sitemap

  const OGS = [];   // share pictures for build/og.py to draw
  const ogFor = (l, name, spec) => { const file = `og/${l}/${name}.png`; OGS.push({ file, lang: l, ...spec }); return fs.existsSync(path.join(R, file)) ? SITE + file : SITE + (l === 'en' ? 'og.png' : `og-${l}.png`); };
  const isoAsof = M.isoOf(LAST);
  const ld = (l, title, desc, rel, meta) => {
    const pub = { '@type': 'Organization', name: 'kheai', url: 'https://kheai.com/' };
    const o = { '@context': 'https://schema.org', '@type': meta.type || 'WebPage', headline: title.split(' | ')[0], name: title.split(' | ')[0], description: desc, url: base(l) + rel, inLanguage: HTML_LANG[l], dateModified: meta.modified || isoAsof, author: pub, publisher: pub, isPartOf: { '@type': 'WebSite', name: 'Bitcoin price outlook', url: SITE } };
    if (meta.published) o.datePublished = meta.published;
    if (meta.about) o.about = meta.about;
    if (meta.image) o.image = meta.image;
    const fq = meta.faqs || (meta.faq ? [meta.faq] : null), extra = fq ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: HTML_LANG[l], mainEntity: fq.map(([qq, aa]) => ({ '@type': 'Question', name: qq, acceptedAnswer: { '@type': 'Answer', text: aa } })) }] : [];
    const crumbs = [{ '@type': 'ListItem', position: 1, name: T(l, 'Bitcoin price outlook'), item: base(l) }].concat(meta.crumb ? [{ '@type': 'ListItem', position: 2, name: meta.crumb[0], item: base(l) + meta.crumb[1] }] : []).concat([{ '@type': 'ListItem', position: meta.crumb ? 3 : 2, name: title.split(' | ')[0], item: base(l) + rel }]);
    return `<script type="application/ld+json">${JSON.stringify([o, { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs }].concat(extra)).replace(/</g, '\\u003c')}</script>`;
  };
  const shareRow = (l, title, url) => { const t = encodeURIComponent(title.split(' | ')[0]), u = encodeURIComponent(url), tu = encodeURIComponent(title.split(' | ')[0] + ' ' + url);
    return `<p class="wrap share">${esc(T(l, 'Share'))}: <a href="https://wa.me/?text=${tu}" rel="noopener" target="_blank">WhatsApp</a> \u00b7 <a href="https://t.me/share/url?url=${u}&amp;text=${t}" rel="noopener" target="_blank">Telegram</a> \u00b7 <a href="https://x.com/intent/post?text=${t}&amp;url=${u}" rel="noopener" target="_blank">X</a> \u00b7 <a href="https://www.facebook.com/sharer/sharer.php?u=${u}" rel="noopener" target="_blank">Facebook</a></p>`; };
  // A page that was merged into another (see data/merged.json): keeps its share picture tags, so links already shared
  // still preview, but tells search engines to use the target and forwards visitors there.
  const asMoved = (html, target, label) => html.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${target.split('#')[0]}">`).replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n?/g, '').replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, '').replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta name="robots" content="noindex">\n<meta http-equiv="refresh" content="0; url=${target}">`).replace(/<body([^>]*)>[\s\S]*<\/body>/, `<body$1><p style="padding:20px"><a href="${target}">${esc(label)}</a></p></body>`);
  const ASK = { en: [], ms: [], zh: [] };   // every answer page, for the app's Ask box (data/ask-<lang>.json)
  const page = (l, title, desc, rel, body0, meta = {}) => { if (!/^(week\/\d|wrapped\/\d{4}-|api\/|privacy|report-)/.test(rel) && ASK[l]) ASK[l].push({ t: title.split(' | ')[0], d: desc.length > 240 ? desc.slice(0, 237).replace(/\s+\S*$/, '') + '\u2026' : desc, u: base(l) + rel.replace(/^glossary\/([a-z0-9-]+)\.html$/, 'glossary/#$1'), ...(meta.ask ? { k: meta.ask } : {}) }); const img = meta.og ? ogFor(l, meta.og.name, meta.og) : SITE + (l === 'en' ? 'og.png' : `og-${l}.png`); meta.image = img;

    const body = body0.replace('</div></header>', `<p class="upd">${esc(T(l, `Updated ${fmt(LAST)}`))}${meta.published ? ' \u00b7 ' + esc(T(l, `First published ${fmt(M.dayOf(meta.published))}`)) : ''}</p></div></header>`).replace('<footer', shareRow(l, title, base(l) + rel) + '\n<footer');
    return `<!DOCTYPE html>
<html lang="${HTML_LANG[l]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${base(l)}${rel}">
${LANGS.map((x) => `<link rel="alternate" hreflang="${HTML_LANG[x]}" href="${base(x)}${rel}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${SITE}${rel}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${base(l)}${rel}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:site_name" content="${esc(T(l, 'Bitcoin price outlook'))}">
<meta property="og:locale" content="${{ en: 'en_US', ms: 'ms_MY', zh: 'zh_CN' }[l]}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${img}">
${ld(l, title, desc, rel, meta)}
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
.ans{font-size:19px;font-weight:600;line-height:1.4}
.verdict{display:inline-block;font-weight:700;padding:4px 10px;border:2px solid var(--acc);margin:6px 0 0}
.figs div{background:var(--bg);padding:10px 12px}.figs b{display:block;font-size:24px;line-height:1.2}.figs span{font-size:14px;color:var(--mute)}
a{color:var(--acc2)}
a:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
li{margin:6px 0}
table{border-collapse:collapse;width:100%;font-size:15px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}
.lang{float:right;font-size:14px}
.pic{width:100%;height:auto;display:block;margin:12px 0;color:var(--ink)}
footer{color:var(--mute);font-size:14px;padding:28px 0 40px}
footer a{color:var(--mute)}
.upd{font-size:14px;color:#a3a3a3;margin:6px 0 0}
.share{font-size:15px;margin-top:24px}
</style>
</head>
<body>
${body}
<script src="${SITE}count.js" defer></script>
</body>
</html>
`; };
  // the top bar and the footer, shared by every page
  const langLinks = (l, rel) => `<span class="lang">${LANGS.filter((x) => x !== l).map((x) => `<a href="${base(x)}${rel}" hreflang="${HTML_LANG[x]}" lang="${HTML_LANG[x]}">${{ en: 'English', ms: 'Bahasa Melayu', zh: '中文' }[x]}</a>`).join(' \u00b7 ')}</span>`;
  const top = (l, rel, extra = '') => `${langLinks(l, rel)}<a href="${base(l)}">\u2190 ${esc(T(l, 'Bitcoin price outlook'))}</a>${extra}`;
  const WY = Math.max(2026, +M.isoOf(LAST - 20).slice(0, 4));
  const foot = (l, lead) => `<footer class="wrap">${lead ? esc(T(l, lead)) + ' ' : ''}${esc(T(l, 'Nothing here is financial advice.'))}<br><a href="${base(l)}learn.html">${esc(T(l, 'Bitcoin in 5 minutes'))}</a> \u00b7 <a href="${base(l)}prediction-2027.html">${esc(T(l, 'Prediction for 2027'))}</a> \u00b7 <a href="${base(l)}prediction-2028.html">${esc(T(l, 'Prediction for 2028'))}</a> \u00b7 <a href="${base(l)}q/">${esc(T(l, 'Questions answered'))}</a> \u00b7 <a href="${base(l)}year/">${esc(T(l, 'Year by year'))}</a> \u00b7 <a href="${base(l)}myth/">${esc(T(l, 'Myth checks'))}</a> \u00b7 <a href="${base(l)}calls/">${esc(T(l, 'Famous predictions, scored'))}</a> \u00b7 <a href="${base(l)}glossary/">${esc(T(l, 'Glossary'))}</a> \u00b7 <a href="${base(l)}fees.html">${esc(T(l, 'Fees to buy in Malaysia'))}</a> \u00b7 <a href="${base(l)}savings.html">${esc(T(l, 'Bitcoin vs EPF and ASB'))}</a> \u00b7 <a href="${base(l)}zakat.html">${esc(T(l, 'Tax and zakat'))}</a> \u00b7 <a href="${base(l)}wrapped/${WY}.html">${esc(T(l, `Bitcoin ${WY} wrapped`))}</a> \u00b7 <a href="${base(l)}halving/">${esc(T(l, 'Next halving'))}</a> \u00b7 <a href="${base(l)}event/">${esc(T(l, 'All events'))}</a> \u00b7 <a href="${base(l)}week/">${esc(T(l, 'Weekly recaps'))}</a> \u00b7 <a href="${base(l)}how-it-was-made.html">${esc(T(l, 'How this was made'))}</a>${CFG.WORK && CFG.WORK.on ? ` \u00b7 <a href="${base(l)}work-with-kheai.html">${esc(T(l, 'Work with kheai'))}</a>` : ''} \u00b7 <a href="${SITE}api/">API</a> \u00b7 <a href="${base(l)}privacy.html">${esc(T(l, 'Privacy'))}</a>${l === 'en' ? '' : `<br>${esc(T(l, 'This translation was made with AI and has not been checked by a native speaker.'))}`}</footer>`;
  const fig = (b, t) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`;
  const cat = (l, k) => T(l, { adoption: 'adoption', 'hack/failure': 'hack or failure', 'leverage/liquidation': 'leverage and liquidations', macro: 'the wider economy', 'market structure': 'market structure', policy: 'policy', regulation: 'regulation' }[k] || k);

  // ----- a small static price chart: 90 days before to 180 days after a day, log scale -----
  function miniChart(d, label, a0, b0, mark = true) {
    const a = Math.max(S.day0, a0 == null ? d - 90 : a0), b = Math.min(LAST, b0 == null ? d + 180 : b0), W = 680, H = 220, L = 54, Rr = 10, Tt = 14, B = 24;
    let lo = Infinity, hi = -Infinity; for (let x = a; x <= b; x++) { const v = S.at(x); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    lo -= 0.03; hi += 0.03; const X = (x) => L + (x - a) / Math.max(1, b - a) * (W - L - Rr), Y = (v) => Tt + (hi - v) / (hi - lo) * (H - Tt - B);
    let pts = ''; for (let x = a; x <= b; x += Math.max(1, Math.floor((b - a) / 300))) pts += `${X(x).toFixed(1)},${Y(S.at(x)).toFixed(1)} `; pts += `${X(b).toFixed(1)},${Y(S.at(b)).toFixed(1)}`;
    const ticks = []; for (let e = Math.floor(lo); e <= Math.ceil(hi); e++) for (const m of (hi - lo > 2 ? [1] : [1, 2, 5])) { const v = Math.log10(m) + e; if (v > lo && v < hi) ticks.push(v); }
    const lab = (v) => { const q = Number(Math.pow(10, v).toPrecision(2)); return '$' + (q >= 1e6 ? q / 1e6 + 'M' : q >= 1000 ? q / 1000 + 'k' : q); };
    return `<svg class="pic" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">`
      + ticks.map((v) => `<line x1="${L}" x2="${W - Rr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="currentColor" stroke-opacity=".15"/><text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="currentColor" fill-opacity=".6">${lab(v)}</text>`).join('')
      + (mark ? '' : M.HALVINGS.slice(1, 5).filter((h) => h.day > a && h.day < b).map((h) => `<line x1="${X(h.day).toFixed(1)}" x2="${X(h.day).toFixed(1)}" y1="${Tt}" y2="${H - B}" stroke="#f7931a" stroke-dasharray="4 4"/><text x="${(X(h.day) + 4).toFixed(1)}" y="${Tt + 10}" font-size="12" fill="#f7931a">${h.date.slice(0, 4)}</text>`).join(''))
      + `<polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.8"/>`
      + (mark ? `<line x1="${X(d).toFixed(1)}" x2="${X(d).toFixed(1)}" y1="${Tt}" y2="${H - B}" stroke="#f7931a" stroke-width="2"/><circle cx="${X(d).toFixed(1)}" cy="${Y(S.at(d)).toFixed(1)}" r="5" fill="#f7931a"/>` : '')
      + `<text x="${L}" y="${H - 6}" font-size="12" fill="currentColor" fill-opacity=".6">${M.isoOf(a).slice(0, 4)}</text><text x="${W - Rr}" y="${H - 6}" text-anchor="end" font-size="12" fill="currentColor" fill-opacity=".6">${M.isoOf(b).slice(0, 4)}</text></svg>`;
  }

  // points for a share picture's small chart, each [x, y] from 0 to 1, and where to mark
  const ptsFor = (a, b, d) => { a = Math.max(S.day0, a); b = Math.min(LAST, b); let lo = Infinity, hi = -Infinity; for (let x = a; x <= b; x++) { lo = Math.min(lo, S.at(x)); hi = Math.max(hi, S.at(x)); } const st = Math.max(1, Math.floor((b - a) / 140)), out2 = []; for (let x = a; x <= b; x += st) out2.push([+((x - a) / (b - a)).toFixed(4), +((S.at(x) - lo) / (hi - lo || 1)).toFixed(4)]); return { pts: out2, mark: d == null ? null : [+((d - a) / (b - a)).toFixed(4), +((S.at(d) - lo) / (hi - lo || 1)).toFixed(4)] }; };

  // ----- weekly recaps -----
  const recapOf = (l, w, i) => {
    const d = M.dayOf(w.made), prevD = d - 7, p0 = P(prevD), chg = w.close / p0 - 1, prev = weeks[i - 1], nx = weeks[i + 1];
    let hiD = prevD + 1, loD = prevD + 1; for (let x = prevD + 1; x <= d; x++) { if (S.at(x) > S.at(hiD)) hiD = x; if (S.at(x) < S.at(loD)) loD = x; }
    let rec = S.day0; for (let x = S.day0; x <= d; x++) if (S.at(x) > S.at(rec)) rec = x;
    const evs = EV.filter((e) => { const x = M.dayOf(e.date); return x > prevD && x <= d; });
    const fxw = RMI.fx[w.made.slice(0, 7)] || RMI.fx[RMI.fxLast];
    const title = T(l, `Bitcoin week to ${fmt(d)}: ${usd(w.close)}, ${sgn(chg)} on the week`);
    const desc = T(l, `Bitcoin closed the week at ${usd(w.close)} on ${fmt(d)}. The blend of three models put it most likely between ${usd(w.l1)} and ${usd(w.h1)} a year later.`);
    const fc = prev ? T(l, `Last week the one-year range was ${usd(prev.l1)} to ${usd(prev.h1)} (middle ${usd(prev.m1)}); this week it is ${usd(w.l1)} to ${usd(w.h1)} (middle ${usd(w.m1)}).`) : T(l, `The one-year range is ${usd(w.l1)} to ${usd(w.h1)}, with a middle of ${usd(w.m1)}. This is the first saved week, so there is no earlier week to compare.`);
    const nav = [prev ? `<a href="${base(l)}week/${prev.made}.html">\u2190 ${esc(T(l, `Week to ${fmt(M.dayOf(prev.made))}`))}</a>` : '', nx ? `<a href="${base(l)}week/${nx.made}.html">${esc(T(l, `Week to ${fmt(M.dayOf(nx.made))}`))} \u2192</a>` : ''].filter(Boolean).join(' \u00b7 ');
    const rel = `week/${w.made}.html`;
    const body = `<header><div class="wrap">${top(l, rel, ` \u00b7 <a href="${base(l)}week/">${esc(T(l, 'All weeks'))}</a>`)}<h1>${esc(title)}</h1><p>${esc(desc)}</p></div></header>
<main class="wrap">
<div class="figs">${fig(usd(w.close), T(l, `close on ${fmt(d)}, about ${rm(w.close * fxw)}`))}${fig(sgn(chg), T(l, `from ${usd(p0)} a week earlier`))}${fig(`${usd(P(hiD))} / ${usd(P(loD))}`, T(l, 'highest and lowest close of the week'))}${fig('\u2212' + pc(1 - w.close / P(rec)), T(l, `below the ${usd(P(rec))} record of ${fmt(rec)}`))}</div>
<h2>${esc(T(l, 'The forecast'))}</h2>
<p>${esc(fc)} ${esc(T(l, `For three months ahead it is ${usd(w.l3)} to ${usd(w.h3)}. In tests since 2016, ranges like these held the real price about 9 times in 10.`))}</p>
<h2>${esc(T(l, 'The cycle'))}</h2>
<p>${esc(T(l, `Day ${d - M.HALVINGS[4].day} after the April 2024 halving, and about ${M.HALVINGS[5].day - d} days before the next one, expected around April 2028.`))}</p>
<h2>${esc(T(l, 'In the news'))}</h2>
${evs.length ? '<ul>' + evs.map((e) => `<li><b>${esc(FD(l, (M.dayOf(e.date))))}: <a href="${base(l)}event/${slugOf(e)}.html">${esc(T(l, e.title))}</a>.</b> ${esc(T(l, e.note || ''))}</li>`).join('') + '</ul>' : `<p>${esc(T(l, 'No event from the app\u2019s list fell in this week.'))}</p>`}
${nav ? `<p>${nav}</p>` : ''}
<p><a href="${base(l)}">${esc(T(l, 'Open the full forecast, odds and charts'))}</a></p>
</main>
${foot(l, 'Prices are daily closes in US dollars from Bitstamp. Past patterns are not promises.')}`;
    return { rel, title, html: page(l, title + ' | ' + T(l, 'Bitcoin price outlook'), desc, rel, body, { type: 'Article', published: w.made, crumb: [T(l, 'Weekly recaps'), 'week/'], og: { name: `week/${w.made}`, kicker: T(l, 'Weekly recap'), title: T(l, `Week to ${fmt(d)}`), big: usd(w.close), bigLabel: T(l, `${sgn(chg)} on the week`), line: T(l, `One-year range ${usd(w.l1)} to ${usd(w.h1)}`), chart: ptsFor(d - 120, d, d) } }) };
  };

  // ----- one page per event -----
  const slugOf = (e) => e.date + '-' + e.title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  const cycleText = (l, d) => { const k = M.cycleOf(d); return k === 0 ? T(l, `It came ${d - M.HALVINGS[0].day} days after the first block, before any halving.`) : T(l, `It came on day ${d - M.HALVINGS[k].day} after the ${M.HALVINGS[k].date.slice(0, 4)} halving.`); };
  const recBefore = (d) => { let r = S.day0; for (let x = S.day0; x <= d; x++) if (S.at(x) > S.at(r)) r = x; return r; };
  const EVS = EV.map((e) => ({ ...e, d: M.dayOf(e.date), slug: slugOf(e) })).filter((e) => e.d >= S.day0 && e.d <= LAST).sort((a, b) => a.d - b.d);
  const later = (d, n) => d + n <= LAST ? P(d + n) / P(d) - 1 : null;
  const eventPage = (l, e, i) => {
    const p0 = P(e.d), m7 = later(e.d, 7), m30 = later(e.d, 30), m90 = later(e.d, 90), m365 = later(e.d, 365), b30 = e.d - 30 >= S.day0 ? p0 / P(e.d - 30) - 1 : null;
    const rec = recBefore(e.d), below = 1 - p0 / P(rec), et = T(l, e.title), rel = `event/${e.slug}.html`;
    const ans = m30 == null ? T(l, `Bitcoin closed at ${usd(p0)} on ${fmt(e.d)}. It is too soon to say what came after: the 30-day mark falls on ${fmt(e.d + 30)}.`)
      : m90 == null ? T(l, `Bitcoin closed at ${usd(p0)} on ${fmt(e.d)}. Thirty days later it was ${usd(P(e.d + 30))} (${sgn(m30)}).`)
      : T(l, `Bitcoin closed at ${usd(p0)} on ${fmt(e.d)}. Thirty days later it was ${usd(P(e.d + 30))} (${sgn(m30)}), and after 90 days ${usd(P(e.d + 90))} (${sgn(m90)}).`);
    const title = T(l, '{title}: what bitcoin did next').replace('{title}', et);
    const desc = (T(l, e.note) + ' ' + ans).slice(0, 300);
    const same = EVS.filter((x) => x.cat === e.cat && x.slug !== e.slug).slice(-6), prev = EVS[i - 1], next = EVS[i + 1], nt = (v) => v == null ? T(l, 'not yet') : sgn(v);
    const body = `<header><div class="wrap">${top(l, rel, ` \u00b7 <a href="${base(l)}event/">${esc(T(l, 'All events'))}</a>`)}<h1>${esc(title)}</h1><p>${esc(ans)}</p></div></header>
<main class="wrap">
<p>${esc(T(l, e.note))} <a href="${esc(e.src)}" rel="noopener">${esc(T(l, 'Source'))}</a></p>
<div class="figs">${fig(usd(p0), T(l, `close on ${fmt(e.d)}`))}${fig(nt(m7), T(l, '7 days later'))}${fig(nt(m30), T(l, '30 days later'))}${fig(nt(m90), T(l, '90 days later'))}${fig(nt(m365), T(l, 'one year later'))}${fig(b30 == null ? '\u2013' : sgn(b30), T(l, 'in the 30 days before'))}</div>
${miniChart(e.d, T(l, `Bitcoin price from 90 days before to 180 days after ${fmt(e.d)}`))}
<h2>${esc(T(l, 'Where it fell in the cycle'))}</h2>
<p>${esc(cycleText(l, e.d))} ${esc(below < 0.005 ? T(l, 'The price was at a record high that day.') : T(l, `The price was ${pc(below)} below the record of ${usd(P(rec))} set on ${fmt(rec)}.`))} ${esc(T(l, 'The app files it under {cat}.').replace('{cat}', cat(l, e.cat)))}</p>
<p>${esc(T(l, `One event rarely explains a move by itself. Across all ${EVS.length} events in the app, where the halving cycle stood mattered more than the news.`))}</p>
${same.length ? `<h2>${esc(T(l, 'Related events'))}</h2><ul>${same.map((x) => `<li><a href="${base(l)}event/${x.slug}.html">${esc(T(l, x.title))}</a> (${esc(FD(l, (x.d)))})</li>`).join('')}</ul>` : ''}
<p>${[prev ? `<a href="${base(l)}event/${prev.slug}.html">\u2190 ${esc(T(l, prev.title))}</a>` : '', next ? `<a href="${base(l)}event/${next.slug}.html">${esc(T(l, next.title))} \u2192</a>` : ''].filter(Boolean).join(' \u00b7 ')}</p>
<p><a href="${base(l)}">${esc(T(l, 'Open the forecast and the average path after each kind of event'))}</a></p>
</main>
${foot(l, 'Prices are daily closes in US dollars from Bitstamp, updated every day. Past patterns are not promises.')}`;
    return page(l, title + ' | ' + T(l, 'Bitcoin price outlook'), desc, rel, body, { type: 'Article', crumb: [T(l, 'All events'), 'event/'], about: { '@type': 'Event', name: e.title, startDate: e.date }, og: { name: `event/${e.slug}`, kicker: T(l, 'Bitcoin event') + ' \u00b7 ' + FD(l, e.d), title: et, big: m30 == null ? usd(p0) : sgn(m30), bigLabel: m30 == null ? T(l, `close on ${fmt(e.d)}`) : T(l, '30 days later'), line: m30 == null ? T(l, 'Too soon to measure what came after') : m90 == null ? T(l, `close on ${fmt(e.d)}`) + ' ' + usd(p0) : T(l, `${sgn(m90)} after 90 days`), chart: ptsFor(e.d - 90, e.d + 180, e.d) } });
  };

  // ----- the next halving -----
  const halvingPage = (l) => {
    const H5 = M.HALVINGS[5], dTo = H5.day - LAST, rel = 'halving/';
    const rows = cyc.map((cc) => { const hp = P(cc.hd), pkP = P(cc.pk), trP = P(cc.tr), done = cc.k < 4; return `<tr><td>${esc(T(l, `${ord[cc.k]} halving, ${fmt(cc.hd)}`))}</td><td>${(cc.k * 210000).toLocaleString('en-US')}</td><td>${M.HALVINGS[cc.k].reward} BTC</td><td>${esc(usd(hp))}</td><td>${esc(T(l, `${usd(pkP)}, ${(pkP / hp).toFixed(1)}x, day ${cc.pk - cc.hd}`))}</td><td>${esc(done ? T(l, `${usd(trP)}, \u2212${pc(1 - trP / pkP)}, day ${cc.tr - cc.hd}`) : T(l, `${usd(trP)} so far, \u2212${pc(1 - trP / pkP)}`))}</td></tr>`; }).join('');
    const title = T(l, 'The next bitcoin halving: around April 2028');
    const lead = T(l, `The fifth halving is expected around April 2028, at block 1,050,000, when the new bitcoin paid for each block falls from 3.125 to 1.5625 BTC. On ${asof} that was about ${dTo} days away, at the usual pace of one block every 10 minutes.`);
    const liveTpl = T(l, 'Live: block {h}, so {left} blocks to go, around {date}.');
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(title)}</h1><p>${esc(lead)}</p><p id="hlive" hidden></p></div></header>
<main class="wrap">
<h2>${esc(T(l, 'What a halving is'))}</h2>
<p>${esc(T(l, 'Bitcoin pays the miner of each new block a set number of new coins. Every 210,000 blocks, about four years, that number halves. It started at 50 BTC in 2009 and is 3.125 BTC now. The halvings continue until about 2140, when the 21 million coins are all mined.'))}</p>
<h2>${esc(T(l, 'What happened after each halving'))}</h2>
<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Halving'))}</th><th>${esc(T(l, 'Block'))}</th><th>${esc(T(l, 'Reward after'))}</th><th>${esc(T(l, 'Price that day'))}</th><th>${esc(T(l, 'Peak after'))}</th><th>${esc(T(l, 'Low after the peak'))}</th></tr></thead><tbody>${rows}</tbody></table></div>
${miniChart(LAST, T(l, 'Bitcoin price since 2012 with each halving marked'), M.dayOf('2012-01-01'), LAST, false)}
<p>${esc(T(l, `Each past cycle peaked ${Math.min(...past.map((x) => x.pk - x.hd))} to ${Math.max(...past.map((x) => x.pk - x.hd))} days after its halving, then fell ${Math.round(Math.min(...lowFall) * 100)}% to ${Math.round(Math.max(...lowFall) * 100)}% to a low. The current cycle peaked at ${usd(P(cur.pk))} on ${fmt(cur.pk)}, day ${cur.pk - cur.hd}, and on ${asof}, day ${now}, the price was ${usd(p)}.`))}</p>
<h2>${esc(T(l, 'Why this is thin evidence'))}</h2>
<p>${esc(T(l, 'Three finished cycles are very few to learn from. Each peak was smaller than the one before, and big buyers such as funds now trade bitcoin, so the next cycle may not look like the last ones. The app\u2019s track record shows how wide forecasts miss.'))}</p>
<p><a href="${base(l)}">${esc(T(l, 'See the one-year forecast, the cycle chart and the live countdown'))}</a> \u00b7 <a href="${base(l)}learn.html">${esc(T(l, 'Bitcoin in 5 minutes'))}</a></p>
</main>
${foot(l, 'Block dates are estimates until the block is mined. Prices are daily closes in US dollars from Bitstamp, updated every day.')}
<script>(async()=>{try{const r=await fetch('https://mempool.space/api/blocks/tip/height');const h=+await r.text();if(!(h>0))return;const left=1050000-h,at=new Date(Date.now()+left*6e5),el=document.getElementById('hlive');el.hidden=false;el.textContent=${JSON.stringify(liveTpl)}.replace('{h}',h.toLocaleString('en-US')).replace('{left}',left.toLocaleString('en-US')).replace('{date}',at.toLocaleDateString(${JSON.stringify(HTML_LANG[l] === 'en' ? 'en-GB' : HTML_LANG[l])},{day:'numeric',month:'short',year:'numeric'}))}catch(e){}})()</script>`;
    return page(l, T(l, 'Next bitcoin halving: around April 2028') + ' | ' + T(l, 'Bitcoin price outlook'), T(l, 'The fifth bitcoin halving is expected around April 2028 at block 1,050,000, when the block reward falls to 1.5625 BTC. What happened after each past halving.'), rel, body, { ask: 'next halving when date countdown \u4e0b\u6b21\u51cf\u534a \u4e0b\u4e00\u6b21\u51cf\u534a \u4ec0\u4e48\u65f6\u5019\u51cf\u534a halving seterusnya bila', type: 'Article', og: { name: 'halving', kicker: T(l, 'Next halving'), title: T(l, 'Around April 2028'), big: T(l, `${dTo} days`), bigLabel: T(l, 'to block 1,050,000'), line: T(l, 'The reward falls from 3.125 to 1.5625 BTC'), chart: ptsFor(M.dayOf('2012-01-01'), LAST, null) } });
  };

  // ----- Bitcoin in 5 minutes -----
  const supplyAt = (h) => { let s = 0; for (let i = 0; i < 34; i++) { const n = Math.min(210000, Math.max(0, h + 1 - i * 210000)); s += n * 50 / Math.pow(2, i); } return s; };
  const learnPage = (l) => {
    const rel = 'learn.html', height = 840000 + Math.round((LAST - M.HALVINGS[4].day) * 144), mined = supplyAt(height) / 1e6;
    const blocks = `<svg class="pic" viewBox="0 0 680 120" role="img" aria-label="${esc(T(l, 'Four blocks in a row, each linked to the one before'))}">${[0, 1, 2, 3].map((i) => `<rect x="${10 + i * 170}" y="20" width="130" height="80" rx="8" fill="none" stroke="currentColor" stroke-width="2"/><text x="${75 + i * 170}" y="55" text-anchor="middle" font-size="15" fill="currentColor">${esc(T(l, 'Block'))}</text><text x="${75 + i * 170}" y="78" text-anchor="middle" font-size="14" fill="currentColor" fill-opacity=".7">${(height - 3 + i).toLocaleString('en-US')}</text>${i < 3 ? `<line x1="${140 + i * 170}" y1="60" x2="${180 + i * 170}" y2="60" stroke="#f7931a" stroke-width="3"/>` : ''}`).join('')}</svg>`;
    const steps = [[2009, 50], [2012, 25], [2016, 12.5], [2020, 6.25], [2024, 3.125], [2028, 1.5625]];
    const rew = `<svg class="pic" viewBox="0 0 680 200" role="img" aria-label="${esc(T(l, 'The new bitcoin per block: 50, 25, 12.5, 6.25, 3.125, then 1.5625 from about 2028'))}">${steps.map(([y, r], i) => { const x = 20 + i * 110, h = r / 50 * 140; return `<rect x="${x}" y="${170 - h}" width="80" height="${h}" fill="${i === 5 ? 'none' : '#f7931a'}" stroke="#f7931a" stroke-width="2"${i === 5 ? ' stroke-dasharray="4 4"' : ''}/><text x="${x + 40}" y="${160 - h}" text-anchor="middle" font-size="14" fill="currentColor">${r}</text><text x="${x + 40}" y="192" text-anchor="middle" font-size="13" fill="currentColor" fill-opacity=".7">${y}</text>`; }).join('')}</svg>`;
    const sec = (h, ...ps) => `<h2>${esc(T(l, h))}</h2>${ps.map((x) => x.startsWith('<') ? x : `<p>${esc(T(l, x))}</p>`).join('')}`;
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(T(l, 'Bitcoin in 5 minutes'))}</h1><p>${esc(T(l, 'What bitcoin is, how it works and why its price swings so much, in plain words. It explains; it doesn\u2019t tell you to buy.'))}</p></div></header>
<main class="wrap">
${sec('What bitcoin is', 'Bitcoin is digital money that no company or government runs. Thousands of computers around the world keep the same record of who owns which coins, and anyone can check it.')}
${sec('How a payment is recorded', 'Payments wait in a queue until a miner packs them into a block. A new block is added about every 10 minutes, and each one links to the one before, forming a chain. Changing an old payment would mean redoing every block after it, which is why the record is so hard to fake.', blocks)}
${sec('What miners do', 'Miners run machines that race to solve a number puzzle. The winner adds the next block and is paid in new bitcoin plus the fees of the payments inside it. Today that is 3.125 new BTC per block.')}
${sec('The halving', 'Every 210,000 blocks, about four years, the new bitcoin per block is cut in half. It started at 50 in 2009, and the next cut, around April 2028, takes it to 1.5625.', rew)}
${sec('Why there will only ever be 21 million', `Because the reward keeps halving, the total can never pass 21 million. About ${mined.toFixed(2)} million are already mined, and the last tiny fraction is due around 2140.`)}
${sec('Why the price swings so much', 'The supply of new bitcoin is fixed in advance, so every change in demand shows up in the price. In each past cycle it rose many times over, then fell 77% to 85%. Nobody knows whether the next cycle will look the same.', miniChart(LAST, T(l, 'Bitcoin price since 2012 with each halving marked'), M.dayOf('2012-01-01'), LAST, false))}
${sec('Staying safe', 'Never share your recovery phrase, the list of words that unlocks a wallet, with anyone, including people who say they are support staff. Anyone who promises a guaranteed return, or asks you to send bitcoin so they can send back double, is running a scam. Only put in money you can afford to lose.')}
<h2>${esc(T(l, 'Test yourself'))}</h2>
<p><a href="${base(l)}#quiz">${esc(T(l, 'Take the ten-question bitcoin history quiz'))}</a> \u00b7 <a href="${base(l)}halving/">${esc(T(l, 'Read about the next halving'))}</a> \u00b7 <a href="${base(l)}">${esc(T(l, 'See the price forecast'))}</a></p>
</main>
${foot(l, '')}`;
    return page(l, T(l, 'Bitcoin in 5 minutes') + ' | ' + T(l, 'Bitcoin price outlook'), T(l, 'What bitcoin is, how blocks, mining and the halving work, and why the price swings so much, explained in plain words.'), rel, body, { type: 'Article', og: { name: 'learn', kicker: T(l, 'Bitcoin price outlook'), title: T(l, 'Bitcoin in 5 minutes'), big: T(l, '21 million'), bigLabel: T(l, 'the most bitcoin there will ever be'), line: T(l, 'Blocks, mining, the halving and why the price swings'), chart: ptsFor(M.dayOf('2012-01-01'), LAST, null) } });
  };

  // ----- price prediction for a calendar year -----
  const predPage = (l, Y) => {
    const rel = `prediction-${Y}.html`, endD = M.dayOf(`${Y}-12-31`), k = endD - LAST, f = M.forecast(S, LAST, k, 0.6), Q = (v) => usd(Math.pow(10, v));
    let athD = S.day0; for (let x = S.day0; x <= LAST; x++) if (S.at(x) > S.at(athD)) athD = x;
    const oNow = M.odds(S, LAST, k, p).bl, oAth = M.odds(S, LAST, k, P(athD)).bl;
    const yr = (y) => P(M.dayOf(`${y}-12-31`)) / P(M.dayOf(`${y}-01-01`)) - 1;
    const bt = BT.horizons[k > 500 ? '730' : '365'], horizonWord = k > 500 ? 'two-year' : 'one-year';
    const title = T(l, `Bitcoin price prediction for ${Y}: what the models say`);
    const lead = T(l, `From the close of ${usd(p)} on ${asof}, the blend of three models puts bitcoin at the end of ${Y} most likely between ${Q(f.bl.at.lo)} and ${Q(f.bl.at.hi)}, with a middle of ${Q(f.bl.at.mid)}. That is a range from a study of past patterns, not a target or a promise.`);
    const cyc2 = Y === 2027 ? T(l, `${Y} is the year before the next halving, expected around April 2028. The same year in earlier cycles: 2015 ${sgn(yr(2015))}, 2019 ${sgn(yr(2019))} and 2023 ${sgn(yr(2023))}.`) : T(l, `${Y} is a halving year, with the halving expected around April. Earlier halving years: 2012 ${sgn(yr(2012))}, 2016 ${sgn(yr(2016))}, 2020 ${sgn(yr(2020))} and 2024 ${sgn(yr(2024))}.`);
    const row = (name, a) => `<tr><td>${esc(T(l, name))}</td><td>${esc(Q(a.lo))}</td><td>${esc(Q(a.mid))}</td><td>${esc(Q(a.hi))}</td></tr>`;
    const other = Y === 2027 ? 2028 : 2027;
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(title)}</h1><p>${esc(lead)}</p></div></header>
<main class="wrap">
<div class="figs">${fig(Q(f.bl.at.lo), T(l, 'low end of the 80% range'))}${fig(Q(f.bl.at.mid), T(l, 'middle'))}${fig(Q(f.bl.at.hi), T(l, 'high end of the 80% range'))}${fig(pc(oNow), T(l, `chance the models give of ending ${Y} above ${usd(p)}`))}${fig(pc(oAth), T(l, `chance of ending ${Y} above the ${usd(P(athD))} record`))}${fig(usd(p), T(l, `close on ${asof}`))}</div>
<h2>${esc(T(l, 'Each model\u2019s view'))}</h2>
<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Model'))}</th><th>${esc(T(l, 'Low'))}</th><th>${esc(T(l, 'Middle'))}</th><th>${esc(T(l, 'High'))}</th></tr></thead><tbody>${row('Power-law trend', f.pl.at)}${row('Halving-cycle analog', f.ca.at)}${row('Last 4 years of moves', f.rh.at)}${row('Blend of all three', f.bl.at)}</tbody></table></div>
<h2>${esc(T(l, `Where ${Y} sits in the halving cycle`))}</h2>
<p>${esc(cyc2)}</p>
<h2>${esc(T(l, 'How far to trust it'))}</h2>
<p>${esc(T(l, `In the backtest since 2016, ${pc(bt.bl.coverage)} of the blend's ${horizonWord} ranges held the real price, but its typical miss on the middle was ${Math.round(bt.bl.medianMissPct)}%. Missing by half the price is normal this far ahead.`))}</p>
<h2>${esc(T(l, 'Why no one can know'))}</h2>
<p>${esc(T(l, 'Bitcoin has had only four halvings, so every pattern here rests on a handful of examples, and news can push the price far outside any range. The figures update every day as new prices come in. Nothing here is financial advice.'))}</p>
<p><a href="${base(l)}">${esc(T(l, 'See the live forecast and change the horizon'))}</a> \u00b7 <a href="${base(l)}prediction-${other}.html">${esc(T(l, `Bitcoin price prediction for ${other}`))}</a> \u00b7 <a href="${base(l)}halving/">${esc(T(l, 'Next halving'))}</a></p>
</main>
${foot(l, 'Prices are daily closes in US dollars from Bitstamp, updated every day. Past patterns are not promises.')}`;
    return page(l, title + ' | ' + T(l, 'Bitcoin price outlook'), lead, rel, body, { type: 'Article', og: { name: `prediction-${Y}`, kicker: T(l, 'Bitcoin price prediction'), title: String(Y), big: `${Q(f.bl.at.lo)} \u2013 ${Q(f.bl.at.hi)}`, bigLabel: T(l, `most likely range at the end of ${Y}`), line: T(l, `middle ${Q(f.bl.at.mid)} \u00b7 not financial advice`), chart: ptsFor(LAST - 4 * 365, LAST, LAST) } });
  };

  // ----- how it was made, and privacy -----
  const howPage = (l) => {
    const rel = 'how-it-was-made.html', li = (s) => `<li>${esc(T(l, s))}</li>`;
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(T(l, 'How the Bitcoin price outlook was made'))}</h1><p>${esc(T(l, 'A small case study in building a forecast site that people, search engines and AI tools can all read.'))}</p></div></header>
<main class="wrap">
<h2>${esc(T(l, 'What it is'))}</h2>
<p>${esc(T(l, `An open forecast of where bitcoin may be in a year, built from ${Math.round((LAST - S.day0) / 365.25)} years of daily prices, the four halving cycles and ${EVS.length} dated events. It shows its own track record, so visitors can see how wide the misses are. It is a study of past patterns, not financial advice, with no ads and no buying links.`))}</p>
<h2>${esc(T(l, 'How the forecast works'))}</h2>
<p>${esc(T(l, `Three simple models are blended: a long-run power-law trend, the paths of earlier halving cycles shrunk toward each other, and the spread of the last four years of moves. A backtest made a forecast from the 1st of every month since 2016 using only prices known then. At one year, ${pc(b365.bl.coverage)} of the blend's ranges held the real price, but its typical miss on the middle was ${Math.round(b365.bl.medianMissPct)}%. A forecast diary saves each week's forecast so the real record builds up over time.`))}</p>
<h2>${esc(T(l, 'What makes it findable'))}</h2>
<ul>${li('The forecast, the figures and the answers are written into the HTML each day, so tools that don\u2019t run scripts can read them.')}${li('Every page comes in English, Malay and Chinese, each at its own address and linked to the others, with its own link preview picture.')}${li('A questions section answers what people search for, with the answer in the first sentence.')}${li(`Each of the ${EVS.length} events has its own page, there is a page for the next halving and a short guide for newcomers, and a recap page is added every week.`)}${li('A sitemap lists every page, and a feed carries the weekly outlook.')}${li('Visitors can share a picture or a short replay video of bitcoin since 2012.')}${li('Question pages answer what people search for, such as whether bitcoin will be above $100,000 at the end of 2027, with this week\u2019s figures in the first sentence.')}${li('Each page has structured data, its own share picture and one-tap share links, and Bing hears about changed pages within minutes through IndexNow.')}${li('An llms.txt file lists the main pages for AI tools, and the questions carry question-and-answer markup; both cost little, though neither has a confirmed effect on rankings.')}</ul>${CFG.SHOW ? `<h2>${esc(T(l, 'Built by kheai'))}</h2><p>${esc(T(l, 'kheai helps businesses get found on Google and in AI answers, and builds data apps like this one. Have a project in mind?'))} <a href="${esc(CFG.SHOW)}">${esc(T(l, 'Get in touch'))}</a></p>` : ''}
<h2>${esc(T(l, 'What was left out on purpose'))}</h2>
<p>${esc(T(l, (CFG.REF && Object.keys(CFG.REF).length) ? 'No promise of rankings, since nobody outside a search engine can promise that. No ads; referral links on the fee page are marked as paid.' : 'No promise of rankings, since nobody outside a search engine can promise that. No ads and no referral links.'))}${CFG.LN ? ' ' + esc(T(l, 'Tips in sats are welcome but never needed.')) : ''}</p>
<h2>${esc(T(l, 'Where the data comes from'))}</h2>
<p>${esc(T(l, 'Daily closes from Bitstamp minute data (CC BY-SA 4.0 and CC BY 4.0) since 1 January 2012, refreshed every day. Live prices from CoinGecko or Coinbase, network data from mempool.space, exchange rates from the European Central Bank through Frankfurter. Each event links to its own source.'))}</p>
<p><a href="https://kheai.com/"><b>${esc(T(l, 'See kheai.com'))}</b></a> \u00b7 <a href="https://kheai.com/blog/what-is-visibility-engineering">${esc(T(l, 'What is visibility engineering?'))}</a></p>
</main>
${foot(l, 'Bitcoin has had only four halvings, so every pattern rests on a handful of examples.')}`;
    return page(l, T(l, 'How the Bitcoin price outlook was made') + ' | ' + T(l, 'Bitcoin price outlook'), T(l, 'A small case study in building a forecast site that people, search engines and AI tools can all read.'), rel, body, { type: 'Article' });
  };
  // ----- Work with kheai (work-with-kheai.html): this site as a showcase, with an enquiry button. Services and prices
  // come only from site.json "services" (Kai's own words); until site.json "workPage" is true the page is built but
  // kept out of search, the sitemap and the footer menus, so it can be looked over first.
  const workPage = (l) => {
    const rel = 'work-with-kheai.html', on = CFG.WORK && CFG.WORK.on, svc = (CFG.WORK && CFG.WORK.services) || [], go = (CFG.WORK && CFG.WORK.url) || CFG.SHOW || 'https://kheai.com/';
    const n = pages.length * 3 + 3, li = (s) => `<li>${esc(T(l, s))}</li>`;
    const t = T(l, 'Work with kheai'), d = T(l, 'kheai built this bitcoin site to be found on Google and in AI answers. The same work can make your business easier to find.');
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(t)}</h1><p class="ans">${esc(d)}</p></div></header>
<main class="wrap">
<h2>${esc(T(l, 'What was built here'))}</h2>
<ul>${li(`About ${n} pages in English, Malay and Chinese, each linked to its other languages and with its own link preview picture.`)}${li('Structured data on every page, so search engines and AI tools can read what each page is about.')}${li('Short, direct answers to the questions people ask, plus a plain-text map for AI tools and a free data feed.')}${li('Figures and pages that rebuild themselves every day, with new pages sent to search engines straight away.')}${li('A fast first screen on phones, with the rest loaded only when needed.')}</ul>
${svc.length ? `<h2>${esc(T(l, 'What kheai can do for you'))}</h2>${svc.map((x0) => { const x = (l !== 'en' && x0[l]) || x0; return `<h3>${esc(x.name || '')}</h3>${x.what ? `<p>${esc(x.what)}</p>` : ''}${Array.isArray(x.includes) && x.includes.length ? `<ul>${x.includes.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}${x.price ? `<p><b>${esc(x.price)}</b></p>` : ''}${x.note ? `<p class="note">${esc(x.note)}</p>` : ''}`; }).join('')}` : ''}
<p><a href="${base(l)}brand-demo.html">${esc(T(l, 'See a demo in a client\u2019s own colours'))}</a></p>
<p><a class="btnlink" href="${esc(go)}" rel="noopener"><b>${esc(T(l, 'Tell kheai about your project'))}</b></a></p>
<p><a href="${base(l)}how-it-was-made.html">${esc(T(l, 'How the Bitcoin price outlook was made'))}</a> \u00b7 <a href="https://kheai.com/blog/what-is-visibility-engineering">${esc(T(l, 'What is visibility engineering?'))}</a></p>
</main>
${foot(l, '')}`;
    const html = page(l, t + ' | ' + T(l, 'Bitcoin price outlook'), d, rel, body, { og: { name: 'work-with-kheai', kicker: 'kheai', title: t, big: String(n), bigLabel: T(l, 'pages in three languages, built to be found'), line: 'kheai.com' } });
    return on ? html : html.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"');
  };
  // A demo of the card and a chart in a client's own colours, for the Work with kheai page. Contoh Capital is a
  // made-up brand; the page says so and stays out of search. No price is shown: pricing is Kai's to set.
  const brandDemo = (l) => {
    const rel = 'brand-demo.html', go = (CFG.WORK && CFG.WORK.url) || CFG.SHOW || 'https://kheai.com/', lq = l === 'en' ? '' : '&lang=' + l;
    const t = T(l, 'Your own branded bitcoin card and charts'), d = T(l, 'A demo of the forecast card and a chart in a client\u2019s own colours and name, updating by itself every day.');
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(t)}</h1><p class="ans">${esc(d)}</p></div></header>
<main class="wrap">
<p class="note"><b>${esc(T(l, 'Contoh Capital is a made-up brand for this demo (contoh is Malay for example). It is not a real company.'))}</b></p>
<div style="border:2px solid var(--ink);margin:14px 0"><div style="background:#0f766e;color:#fff;padding:10px 14px;font-weight:800">Contoh Capital <small style="font-weight:400;opacity:.85">\u00b7 ${esc(T(l, 'Learn'))}</small></div>
<div style="padding:14px"><iframe src="${SITE}embed.html?theme=demo${lq}" width="340" height="210" style="border:0;max-width:100%" title="${esc(T(l, 'Branded price card'))}" loading="lazy"></iframe>
<iframe src="${SITE}chart.html?c=range&amp;theme=demo${lq}" width="640" height="430" style="border:0;max-width:100%;width:640px" title="${esc(T(l, 'Branded forecast chart'))}" loading="lazy"></iframe></div></div>
<h2>${esc(T(l, 'What a branded version includes'))}</h2>
<ul><li>${esc(T(l, 'Your colours and name on the price card and the charts.'))}</li><li>${esc(T(l, 'The same daily refresh, live price and credit for the price data.'))}</li><li>${esc(T(l, 'English, Malay and Chinese.'))}</li></ul>
<p><a class="btnlink" href="${esc(go)}" rel="noopener"><b>${esc(T(l, 'Tell kheai about your project'))}</b></a> <a href="${base(l)}work-with-kheai.html">${esc(T(l, 'Work with kheai'))}</a></p>
</main>
${foot(l, '')}`;
    return page(l, t + ' | ' + T(l, 'Bitcoin price outlook'), d, rel, body, { og: { name: 'brand-demo', kicker: 'kheai', title: t, big: 'Demo', bigLabel: T(l, 'Contoh Capital is a made-up brand'), line: 'kheai.com' } }).replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"');
  };
  // The sales page for the paid report (report-2026.html, English only, like the report). It stays out of search,
  // the sitemap, the menus and the Ask box, and shows no price or buy link until site.json "report" has both a price
  // and an https buy link from Kai and "on" is true. The PDF itself is never in this public repo.
  const reportPage = () => {
    const R0 = CFG.REPORT || {}, live = !!(R0.on && R0.price && R0.url), rel = 'report-2026.html';
    const t = 'Bitcoin in Malaysia 2026: the report', d = 'An 11-page PDF on bitcoin\u2019s 2026 in ringgit: prices, the halving cycle, the year\u2019s events, savings compared, buying costs, tax and zakat, and what the forecast said.';
    const li = (x) => `<li>${esc(x)}</li>`, smp = [[2, 'The year at a glance'], [5, 'Where 2026 sits in the halving cycle'], [9, 'Tax and zakat']];
    const body = `<header><div class="wrap"><a href="${SITE}">\u2190 Bitcoin price outlook</a><h1>${esc(t)}</h1><p class="ans">${esc(d)}</p></div></header>
<main class="wrap">
<h2>What\u2019s inside</h2>
<ul>${li('The year at a glance: the change in dollars and ringgit, the best and worst days, and five things to take from the year.')}${li('Month by month, in US dollars and ringgit.')}${li('In ringgit and in sats, with the price of a plate of nasi lemak.')}${li('Where 2026 sits in the halving cycle, beside 2014, 2018 and 2022.')}${li('The events of 2026 and what the price did 30 and 90 days later.')}${li('RM1,000 in bitcoin against EPF, ASB and a fixed deposit since 2014.')}${li('What it costs to buy on each exchange registered with the Securities Commission.')}${li('Income tax and zakat on bitcoin in Malaysia, with a worked example.')}${li('How the forecast did in 2026, and its range for 2027.')}</ul>
<h2>Sample pages</h2>
<p class="note">From the December draft. The final edition uses the close of 31 December 2026.</p>
${smp.map(([n, c]) => `<figure style="margin:14px 0"><img src="${SITE}report/2026-sample-p${n}.png" alt="${esc('Sample page: ' + c)}" width="662" height="936" loading="lazy" style="max-width:100%;height:auto;border:1px solid var(--line)"><figcaption>${esc(c)}</figcaption></figure>`).join('')}
<h2>${live ? esc('Get the report') : 'Price and how to buy'}</h2>
${live ? `<p><b>${esc(R0.price)}</b> \u00b7 PDF, 11 pages, English.</p><p><a class="btnlink" href="${esc(R0.url)}" rel="noopener"><b>Buy the report</b></a></p>` : '<p>The final edition will be ready in early January 2027. Price and how to buy: coming soon.</p>'}
<h2>The small print</h2>
<ul>${li('A study of past prices, not financial, tax or religious advice. Bitcoin can lose most of its value.')}${li('Every chart and table built from bitcoin prices is shared under CC BY-SA 4.0, as the price data\u2019s licence requires, so you may share those freely. The written text is kheai\u2019s.')}${li('Everything in it also has a free version on this site, updated every day.')}</ul>
</main>
${foot('en', '')}`;
    return page('en', t + ' | Bitcoin price outlook', d, rel, body, { og: { name: 'report-2026', kicker: 'Bitcoin in Malaysia 2026', title: 'The report', big: '11 pages', bigLabel: 'PDF, in ringgit', line: 'bitcoin.kheai.com' } }).replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n?/g, '').replace('<meta name="viewport"', live ? '<meta name="viewport"' : '<meta name="robots" content="noindex">\n<meta name="viewport"');
  };
  const privacyPage = (l) => {
    const rel = 'privacy.html', li = (s) => `<li>${esc(T(l, s))}</li>`;
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(T(l, 'Privacy'))}</h1><p>${esc(T(l, 'This site has no accounts and no sign-up. What you type stays in your browser.'))}</p></div></header>
<main class="wrap"><ul>${li('Your language, your guesses in the game, your price alerts, the buys in My stack, your saved day, your best quiz score, the figures from your last visit and whether you\u2019ve seen the Start here cards are kept in your browser\u2019s local storage, on your own device only. Clearing the site\u2019s data removes them.')}${li('Your browser fetches live data straight from CoinGecko or Coinbase (price), mempool.space (blocks and fees) and Frankfurter or ExchangeRate-API (exchange rates). Like any website, those services can see that a request came from your device.')}${li('Visit counts use GoatCounter when switched on, which counts visits without cookies or personal data.')}${li('Share pictures, videos and sounds are made on your device and only go where you send them.')}${CFG.BD ? li('If you sign up for the Sunday email, your email address goes to Buttondown, which sends the emails; each one has a link to leave.') : ''}${CFG.LN ? li('A Lightning tip goes from your wallet to the Lightning address shown; this site never sees your wallet.') : ''}${li('The site shows no ads.')}</ul></main>
${foot(l, '')}`;
    return page(l, T(l, 'Privacy') + ' | ' + T(l, 'Bitcoin price outlook'), T(l, 'This site has no accounts and no sign-up. What you type stays in your browser.'), rel, body);
  };



  // ----- year pages (build/years.js) -----
  const YR = require(path.join(R, 'build/years.js'))({ T, page, top, foot, fig, sgn, ptsFor, base, esc, usd, rm, pc, fmt, FD, M, S, P, LAST, asof, EVS, RMI });

  // ----- Bitcoin Wrapped, the year-end recap (build/wrapped.js) -----
  const WR = require(path.join(R, 'build/wrapped.js'))({ ONE_IN: CFG.ONE_IN || 13, T, page, top, foot, sgn, ptsFor, base, esc, usd, pc, fmt, FD, M, S, P, LAST, asof, EVS, RMI });

  // ----- glossary (build/glossary.js) -----
  const GL = require(path.join(R, 'build/glossary.js'))({ T, page, top, foot, fig, sgn, base, esc, usd, rm, pc, fmt, M, S, P, LAST, asof, RMI, R });

  // ----- exchange fees in Malaysia (build/fees.js) -----
  const FE = require(path.join(R, 'build/fees.js'))({ T, page, top, foot, fig, base, esc, M, R, CFG });

  // ----- prediction tracker (build/calls.js) and bitcoin against Malaysian savings (build/savings.js) -----
  const SV = require(path.join(R, 'build/savings.js'))({ T, page, top, foot, fig, esc, sgn, pc, fmt, base, M, P, LAST, asof, RMI, R });
  const ZK = require(path.join(R, 'build/zakat.js'))({ T, page, top, foot, esc, usd, fmt, base, M, P, LAST, asof, RMI });
  const CA = require(path.join(R, 'build/calls.js'))({ T, page, top, foot, fig, esc, usd, pc, fmt, base, M, S, P, LAST, asof, R });

  // ----- myth checks (build/myths.js) -----
  const MY = require(path.join(R, 'build/myths.js'))({ T, fig, sgn, ptsFor, esc, usd, pc, fmt, FD, M, S, P, LAST, asof, past, cur, USD });
  const mythPage = (l, x) => {
    const rel = `myth/${x.slug}.html`, claim = T(l, x.claim), verdict = T(l, { yes: 'True so far', mostly: 'Mostly true', mixed: 'Partly true', no: 'Not supported by the data' }[x.v]), ans = x.answer(l);
    const others = MY.filter((y) => y !== x).map((y) => `<li><a href="${base(l)}myth/${y.slug}.html">${esc(T(l, y.claim))}</a></li>`).join('');
    const t = T(l, 'Myth check') + ': ' + claim;
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(t)}</h1><p class="verdict v-${x.v}">${esc(T(l, 'Verdict'))}: ${esc(verdict)}</p><p class="ans">${esc(ans)}</p></div></header>
<main class="wrap">
${x.body(l)}
<h2>${esc(T(l, 'Why no one can know'))}</h2>
<p>${esc(T(l, 'Bitcoin has had only four halvings, so every pattern here rests on a handful of examples, and news can push the price far outside any range. The figures update every day as new prices come in. Nothing here is financial advice.'))}</p>
<h2>${esc(T(l, 'More myth checks'))}</h2>
<ul>${others}</ul>
</main>
${foot(l, 'Prices are daily closes in US dollars from Bitstamp, updated every day. Past patterns are not promises.')}`;
    return page(l, t + ' | ' + T(l, 'Bitcoin price outlook'), verdict + '. ' + ans, rel, body, { type: 'Article', crumb: [T(l, 'Myth checks'), 'myth/'], faq: [claim + '?', verdict + '. ' + ans], og: { name: `myth/${x.slug}`, kicker: T(l, 'Myth check') + ' \u00b7 ' + verdict, title: claim, line: T(l, `checked against daily closes to ${asof}`), ...x.og(l) } });
  };
  const mythIndex = (l) => { const t = T(l, 'Bitcoin myth checks'), d = T(l, 'Common claims about bitcoin\u2019s price, tested against every daily close since 2012 and checked again every day.');
    return page(l, t + ' | ' + T(l, 'Bitcoin price outlook'), d, 'myth/', `<header><div class="wrap">${top(l, 'myth/')}<h1>${esc(t)}</h1><p>${esc(d)}</p></div></header>
<main class="wrap"><ul>${MY.map((x) => `<li><a href="${base(l)}myth/${x.slug}.html">${esc(T(l, x.claim))}</a>: <b>${esc(T(l, { yes: 'True so far', mostly: 'Mostly true', mixed: 'Partly true', no: 'Not supported by the data' }[x.v]))}</b></li>`).join('')}</ul></main>
${foot(l, 'Past patterns are not promises.')}`, { crumb: null }); };
  // ----- question pages (build/questions.js) and their list -----
  const FX = (() => { try { return JSON.parse(fs.readFileSync(path.join(R, 'data/fx_monthly.json'), 'utf8')); } catch (e) { return null; } })();
  const QS = require(path.join(R, 'build/questions.js'))({ T, page, top, foot, fig, sgn, ptsFor, base, esc, usd, rm, pc, fmt, FD, M, S, P, LAST, p, asof, cyc, past, cur, RMI, FX });
  const qPage = (l, q) => {
    const rel = `q/${q.slug}.html`, title = q.title(l), ans = q.answer(l);
    const others = QS.filter((x) => x !== q).map((x) => `<li><a href="${base(l)}q/${x.slug}.html">${esc(x.title(l))}</a></li>`).join('');
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(title)}</h1><p class="ans">${esc(ans)}</p></div></header>
<main class="wrap">
${q.body(l)}
<p><a href="${base(l)}">${esc(T(l, 'See the live forecast and change the horizon'))}</a></p>
<h2>${esc(T(l, 'More questions'))}</h2>
<ul>${others}</ul>
</main>
${foot(l, 'Prices are daily closes in US dollars from Bitstamp, updated every day. Past patterns are not promises.')}`;
    return page(l, title + ' | ' + T(l, 'Bitcoin price outlook'), ans, rel, body, { type: 'Article', crumb: [T(l, 'Bitcoin questions'), 'q/'], faq: [title, ans], og: { name: `q/${q.slug}`, kicker: T(l, q.kicker), title, ...q.og(l) } });
  };
  const qIndex = (l) => page(l, T(l, 'Bitcoin questions, answered with figures') + ' | ' + T(l, 'Bitcoin price outlook'), T(l, 'Short answers to what people ask about bitcoin\u2019s price, from 15 years of daily prices, updated every day.'), 'q/', `<header><div class="wrap">${top(l, 'q/')}<h1>${esc(T(l, 'Bitcoin questions, answered with figures'))}</h1><p>${esc(T(l, 'Short answers to what people ask about bitcoin\u2019s price, from 16 years of daily prices, updated every day.'))}</p></div></header>
<main class="wrap"><ul>${QS.map((x) => `<li><a href="${base(l)}q/${x.slug}.html">${esc(x.title(l))}</a><br><small>${esc(x.answer(l))}</small></li>`).join('')}</ul></main>
${foot(l, 'Past patterns are not promises.')}`, { crumb: null });


  // ----- the API docs page (English only, like most developer docs) -----
  const apiPage = () => {
    const l = 'en', rel = 'api/', A = SITE + 'api/v1/', code = (t) => `<pre><code>${esc(t)}</code></pre>`;
    const live = CFG.LIVE || '';
    const body = `<header><div class="wrap">${top(l, rel)}<h1>Bitcoin price outlook API</h1><p class="ans">Free, read-only JSON with the same figures as the app, rebuilt every day. No key and no sign-up.</p></div></header>
<main class="wrap">
<h2>Files</h2>
<ul><li><a href="${A}latest.json">latest.json</a>: the last daily close, the record, the halving countdown and the forecast at 3, 6, 12 and 24 months from each of the three models and their blend.</li>
<li><a href="${A}odds.json">odds.json</a>: the chance of closing above round prices from $20,000 to $300,000 at each of the next nine quarter ends.</li>
<li><a href="${A}forecast.json">forecast.json</a>: the blend forecast week by week for two years, as an 80% range and its middle.</li>
<li><a href="${A}events.json">events.json</a>: ${EVS.length} dated market events with the price 30 and 90 days later.</li>
<li><a href="${SITE}data/btc_daily.csv">btc_daily.csv</a>: one close a day since 1 January 2012.</li>
<li><a href="${A}openapi.json">openapi.json</a>: an OpenAPI 3.1 description of the files.</li></ul>
<h2>Example</h2>
${code(`curl ${A}latest.json`)}
<p>Every file starts with a <code>meta</code> block giving the date of the last close it uses. Prices are in US dollars, and chances are between 0 and 1.</p>
${live ? `<h2>Live odds and MCP</h2>
<p>For any price and date, ask the live API: <code>${esc(live)}/odds?price=100000&amp;date=2027-12-31</code>. AI apps that speak the Model Context Protocol can connect to <code>${esc(live)}/mcp</code>, which offers the outlook, the odds for any price and date, the halving countdown and the events.</p>` : ''}
<h2>Terms</h2>
<p>Use it freely, and link to bitcoin.kheai.com where you show the figures. The daily prices come from Bitstamp data shared under CC BY-SA 4.0: credit the source, and share any changed copy of the price file under the same licence. These are ranges from a study of past patterns, not predictions anyone can rely on, and nothing here is financial advice. Files can change shape between versions; this is version 1.</p>
</main>
${foot(l, 'Prices are daily closes in US dollars from Bitstamp, updated every day. Past patterns are not promises.')}`;
    return page(l, 'Bitcoin price outlook API | Bitcoin price outlook', 'Free, read-only JSON with the bitcoin forecast, odds for round prices, the halving countdown and dated events, rebuilt every day.', rel, body, { type: 'WebPage' });
  };
  // ----- write everything -----
  let recapsEn = []; const recapsBy = {};
  for (const l of LANGS) {
    const recaps = weeks.map((w, i) => recapOf(l, w, i));
    for (const r of recaps) { out(l, r.rel, r.html); }
    if (l === 'en') recapsEn = recaps;
    recapsBy[l] = recaps.map((r) => ({ rel: r.rel, title: r.title }));
    out(l, 'week/index.html', page(l, T(l, 'Bitcoin weekly recaps') + ' | ' + T(l, 'Bitcoin price outlook'), T(l, 'A short page each Sunday on bitcoin\u2019s price, the one-year forecast and the week\u2019s news.'), 'week/', `<header><div class="wrap">${top(l, 'week/')}<h1>${esc(T(l, 'Bitcoin weekly recaps'))}</h1><p>${esc(T(l, 'A short page each Sunday on bitcoin\u2019s price, the one-year forecast and the week\u2019s news.'))}</p></div></header>
<main class="wrap"><ul>${recaps.slice().reverse().map((r) => `<li><a href="${base(l)}${r.rel}">${esc(r.title)}</a></li>`).join('')}</ul></main>
${foot(l, 'Past patterns are not promises.')}`));
    const evDir = path.join(R, l === 'en' ? '' : l, 'event');
    if (fs.existsSync(evDir)) for (const f of fs.readdirSync(evDir)) if (/\.html$/.test(f) && f !== 'index.html' && !EVS.some((e) => e.slug + '.html' === f) && !fs.readFileSync(path.join(evDir, f), 'utf8').includes('http-equiv="refresh"')) fs.unlinkSync(path.join(evDir, f));
    EVS.forEach((e, i) => out(l, `event/${e.slug}.html`, eventPage(l, e, i)));
    const years = [...new Set(EVS.map((e) => e.date.slice(0, 4)))].reverse();
    out(l, 'event/index.html', page(l, T(l, 'Bitcoin events and what the price did next') + ' | ' + T(l, 'Bitcoin price outlook'), T(l, `${EVS.length} dated events since ${EVS.map((e) => e.date).sort()[0].slice(0, 4)}, from hacks and bans to ETFs and rate rises, with bitcoin's price 30 and 90 days later.`), 'event/', `<header><div class="wrap">${top(l, 'event/')}<h1>${esc(T(l, 'Bitcoin events and what the price did next'))}</h1><p>${esc(T(l, `${EVS.length} dated events since ${EVS.map((e) => e.date).sort()[0].slice(0, 4)}, each with bitcoin's close that day and the move 30 days later. Of those old enough to measure, ${measured.filter((x) => x.m < 0).length} of ${measured.length} were followed by a lower price.`))}</p></div></header>
<main class="wrap">${years.map((y) => `<h2>${y}</h2><ul>${EVS.filter((e) => e.date.startsWith(y)).reverse().map((e) => { const m = later(e.d, 30); return `<li><a href="${base(l)}event/${e.slug}.html">${esc(T(l, e.title))}</a> (${esc(FD(l, (e.d)))}): ${esc(m == null ? T(l, 'too recent to measure') : T(l, `${sgn(m)} after 30 days`))}</li>`; }).join('')}</ul>`).join('\n')}</main>
${foot(l, 'Past patterns are not promises.')}`));
    out(l, 'halving/index.html', halvingPage(l));
    out(l, 'learn.html', learnPage(l));
    out(l, 'prediction-2027.html', predPage(l, 2027));
    out(l, 'prediction-2028.html', predPage(l, 2028));
    out(l, 'how-it-was-made.html', howPage(l));
    out(l, 'privacy.html', privacyPage(l));
    QS.forEach((q) => out(l, `q/${q.slug}.html`, qPage(l, q)));
    out(l, 'q/index.html', qIndex(l));
    YR.Y.forEach((x, i) => out(l, `year/${x.y}.html`, YR.pageOf(l, x, i)));
    out(l, 'year/index.html', YR.index(l));
    MY.forEach((x) => out(l, `myth/${x.slug}.html`, mythPage(l, x)));
    out(l, 'myth/index.html', mythIndex(l));
    out(l, 'fees.html', FE.pageOf(l));
    out(l, 'calls/index.html', CA.pageOf(l));
    out(l, 'savings.html', SV.pageOf(l));
    out(l, 'zakat.html', ZK.pageOf(l));
    GL.G.forEach((g) => out(l, `glossary/${g.s}.html`, asMoved(GL.pageOf(l, g), `${SITE}${base(l).replace(SITE, '')}glossary/#${g.s}`, T(l, 'Bitcoin glossary'))));
    out(l, 'glossary/index.html', GL.index(l));
    WR.W.forEach((w) => { out(l, `wrapped/${w.y}.html`, WR.pageOf(l, w)); w.C.forEach((c, i) => out(l, `wrapped/${w.y}-${c.id}.html`, asMoved(WR.cardPage(l, w, c, i), `${SITE}${base(l).replace(SITE, '')}wrapped/${w.y}.html#${c.id}`, T(l, `Bitcoin ${w.y} wrapped`)))); });
  }
  out('en', 'api/index.html', apiPage().replace(/<link rel="alternate" hreflang="(ms|zh-Hans|x-default)"[^>]*>\n?/g, '').replace(/<span class="lang">[\s\S]*?<\/span>/, ''));
  pages.push('week/', ...weeks.map((w) => `week/${w.made}.html`), 'event/', ...EVS.map((e) => `event/${e.slug}.html`), 'halving/', 'learn.html', 'prediction-2027.html', 'prediction-2028.html', 'how-it-was-made.html', 'privacy.html', 'q/', ...QS.map((q) => `q/${q.slug}.html`), 'year/', ...YR.Y.map((x) => `year/${x.y}.html`), 'myth/', ...MY.map((x) => `myth/${x.slug}.html`), ...WR.rels(), 'fees.html', 'calls/', 'savings.html', 'zakat.html', 'glossary/');
  if (CFG.WORK && CFG.WORK.on) pages.push('work-with-kheai.html');
  for (const l of LANGS) out(l, 'work-with-kheai.html', workPage(l));
  for (const l of LANGS) out(l, 'brand-demo.html', brandDemo(l));
  out('en', 'report-2026.html', reportPage());
  fs.writeFileSync(path.join(R, 'data/og_pages.json'), JSON.stringify(OGS));
  for (const l of LANGS) fs.writeFileSync(path.join(R, `data/ask-${l}.json`), JSON.stringify(ASK[l].filter((x, i, a) => a.findIndex((y) => y.u === x.u) === i)));
  return { recaps: recapsEn, recapsBy, pages, EVS, QS: QS.map((q) => ({ rel: `q/${q.slug}.html`, title: q.title('en'), answer: q.answer('en') })) };
};
