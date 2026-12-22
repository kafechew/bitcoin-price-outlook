// Bitcoin Wrapped: a swipeable year-end recap, one card per fact, for each year from 2026 on, in English, Malay and Chinese.
// wrapped/<year>.html holds every card; wrapped/<year>-<card>.html holds one card with its own share picture, so a card
// shared on WhatsApp or X shows that card. Until the year's last close is in, the figures read "so far".
// Called by build/pages.js, which passes its helpers; every sentence goes through T() for translation.
module.exports = function wrapped(h) {
  const { ONE_IN, T, page, top, foot, sgn, ptsFor, base, esc, usd, pc, fmt, FD, M, S, P, LAST, asof, EVS, RMI } = h;
  const yLast = +M.isoOf(LAST - 20).slice(0, 4), YEARS = [];
  for (let y = 2026; y <= yLast; y++) YEARS.push(y);
  const fxOf = (d) => RMI.fx[M.isoOf(d).slice(0, 7)] || RMI.fx[RMI.fxLast];
  const yearChg = (y) => { const a = M.dayOf(`${y}-01-01`) - 1, b = Math.min(LAST, M.dayOf(`${y}-12-31`)); return P(b) / P(a) - 1; };
  const H = M.HALVINGS.slice(1).filter((x) => !x.estimate);

  const build = (y) => {
    const a = M.dayOf(`${y}-01-01`), endD = M.dayOf(`${y}-12-31`), b = Math.min(LAST, endD), done = LAST >= endD, open = P(a - 1);
    let best = a, worst = a, hi = a, lo = a, up = 0, run = 0, runMax = 0, runEnd = a;
    for (let d = a; d <= b; d++) {
      const r = P(d) / P(d - 1) - 1;
      if (r > P(best) / P(best - 1) - 1) best = d;
      if (r < P(worst) / P(worst - 1) - 1) worst = d;
      if (P(d) > P(hi)) hi = d; if (P(d) < P(lo)) lo = d;
      if (r > 0) { up++; run++; if (run > runMax) { runMax = run; runEnd = d; } } else run = 0;
    }
    const days = b - a + 1, rb = P(best) / P(best - 1) - 1, rw = P(worst) / P(worst - 1) - 1;
    const evs = EVS.filter((e) => e.date.startsWith(String(y)) && e.d + 30 <= LAST).map((e) => ({ e, m: P(e.d + 30) / P(e.d) - 1 })).sort((p, q) => Math.abs(q.m) - Math.abs(p.m));
    const fc = M.forecast(S, a - 1, b - (a - 1), 0.6).bl.at, flo = Math.pow(10, fc.lo), fmid = Math.pow(10, fc.mid), fhi = Math.pow(10, fc.hi), inside = P(b) >= flo && P(b) <= fhi;
    const prevH = H.filter((x) => x.day < a).pop(), n = prevH ? y - +prevH.date.slice(0, 4) : 0;
    const same = H.filter((x) => x !== prevH && x.day < a).map((x) => +x.date.slice(0, 4) + n).filter((yy) => yy < y);
    const rmOpen = open * fxOf(a - 1), rmClose = P(b) * fxOf(b);
    const f1 = M.forecast(S, LAST, 365, 0.6).bl.at;
    const so = done ? '' : ' so far';
    const chart = (d0, d1, mark) => ptsFor(d0, d1, mark);
    const C = [];
    C.push({ id: 'year', kicker: `Bitcoin\u2019s ${y}, wrapped`, big: sgn(P(b) / open - 1), label: done ? `change over ${y}` : `change in ${y} so far`,
      say: done ? `Bitcoin started ${y} at ${usd(open)} and ended it at ${usd(P(b))}.` : `Bitcoin started ${y} at ${usd(open)} and closed at ${usd(P(b))} on ${asof}.`, chart: chart(a, b, b) });
    C.push({ id: 'best-day', kicker: `The best day of ${y}`, big: sgn(rb), label: `in one day, ${fmt(best)}`, say: `On ${fmt(best)} bitcoin rose from ${usd(P(best - 1))} to ${usd(P(best))}.`, chart: chart(best - 30, Math.min(b, best + 30), best) });
    C.push({ id: 'worst-day', kicker: `The worst day of ${y}`, big: sgn(rw), label: `in one day, ${fmt(worst)}`, say: `On ${fmt(worst)} bitcoin fell from ${usd(P(worst - 1))} to ${usd(P(worst))}.`, chart: chart(worst - 30, Math.min(b, worst + 30), worst) });
    C.push({ id: 'high-low', kicker: `The high and the low of ${y}`, big: usd(P(hi)), label: `highest close, ${fmt(hi)}`, say: `The lowest close was ${usd(P(lo))} on ${fmt(lo)}, ${pc(1 - P(lo) / P(hi))} below the high.`, chart: chart(a, b, hi) });
    C.push({ id: 'up-days', kicker: `Up days in ${y}`, big: `${up} / ${days}`, label: `days closed higher than the day before`, say: `The longest run of rises was ${runMax} days in a row, ending on ${fmt(runEnd)}.`, chart: chart(a, b, runEnd) });
    if (evs.length) { const x = evs[0]; C.push({ id: 'big-event', kicker: `The event that moved bitcoin most in ${y}`, big: sgn(x.m), label: `in the 30 days after ${fmt(x.e.d)}`, title: x.e.title, say: `Of the ${evs.length} dated events this year with a month of prices after them, this one was followed by the biggest move.`, link: `event/${x.e.slug}.html`, chart: chart(x.e.d - 30, x.e.d + 30, x.e.d) }); }
    C.push({ id: 'forecast', kicker: `How the forecast did in ${y}`, big: inside ? 'Inside the range' : (P(b) < flo ? 'Below the range' : 'Above the range'), label: `with only prices known on 31 Dec ${y - 1}`, line: `${usd(P(b))} against a range of ${usd(flo)} to ${usd(fhi)}`,
      say: [`The blend of three models, given only prices to 31 Dec ${y - 1}, put the close on ${asof} between ${usd(flo)} and ${usd(fhi)}, with a middle of ${usd(fmid)}. The real close was ${usd(P(b))}.`, (inside ? (Math.log(P(b) / flo) / Math.log(fhi / flo) < 1 / 3 ? 'That was in the lowest third of a range made wide on purpose.' : Math.log(P(b) / flo) / Math.log(fhi / flo) > 2 / 3 ? 'That was in the top third of a range made wide on purpose.' : 'That was near the middle of a range made wide on purpose.') : `In tests since 2016, one-year ranges like this missed about 1 time in ${ONE_IN}.`)], chart: chart(a - 365, b, b) });
    if (prevH && same.length) C.push({ id: 'cycle', kicker: `${y} in the halving cycle`, big: sgn(P(b) / open - 1), label: n >= 4 ? (done ? `change in ${y}, a halving year` : `change so far in ${y}, a halving year`) : done ? `change in ${y}, the ${['', 'first', 'second', 'third'][n]} year after the ${prevH.date.slice(0, 4)} halving` : `change so far in ${y}, the ${['', 'first', 'second', 'third'][n]} year after the ${prevH.date.slice(0, 4)} halving`,
      say: `The same year of earlier cycles: ${same.map((yy) => `${yy} ${sgn(yearChg(yy))}`).join(', ')}.`, chart: chart(prevH.day, b, b) });
    C.push({ id: 'ringgit', kicker: `${y} in ringgit`, big: sgn(rmClose / rmOpen - 1), label: `change in ringgit${so}`, say: `RM100 bought ${Math.round(1e10 / rmOpen).toLocaleString('en-US')} sats at the start of ${y} and ${Math.round(1e10 / rmClose).toLocaleString('en-US')} sats on ${fmt(b)}.`, chart: chart(a, b, b) });
    C.push({ id: 'next-year', kicker: `What ${y + 1} may bring`, big: usd(Math.pow(10, f1.mid)), label: `middle of the one-year forecast`, say: `From ${usd(P(LAST))} on ${asof}, the blend puts bitcoin most likely between ${usd(Math.pow(10, f1.lo))} and ${usd(Math.pow(10, f1.hi))} a year later. Misses of half the price are normal, so this is a study of past patterns, not advice.`, link: y + 1 <= 2028 ? `prediction-${y + 1}.html` : '', chart: chart(LAST - 365, LAST, LAST) });
    return { y, done, C };
  };
  const W = YEARS.map(build);

  const CSS = `<style>
.wr{scroll-snap-type:y proximity}
.card{min-height:88vh;box-sizing:border-box;scroll-snap-align:start;display:flex;flex-direction:column;justify-content:center;padding:28px 0;border-bottom:1px solid var(--line)}
.card .k{font-size:15px;text-transform:uppercase;letter-spacing:.06em;color:var(--acc2);font-weight:700;margin:0}
.card .big{font-size:clamp(48px,13vw,92px);line-height:1;font-weight:800;margin:14px 0 6px;color:var(--acc2)}
.card .lab{font-size:18px;color:var(--mute);margin:0 0 12px}
.card .t{font-size:24px;font-weight:700;margin:6px 0}
.card p.s{font-size:19px;line-height:1.45;margin:6px 0 12px}
.card svg{width:100%;height:110px;display:block;margin:6px 0 12px}
.card .n{font-size:14px;color:var(--mute)}
.card .sh{font-size:15px}
</style>`;
  const spark = (pts) => { if (!pts || !pts.pts || pts.pts.length < 2) return '';
    const X = (v) => (8 + v * 584).toFixed(1), Y = (v) => (100 - v * 92 - 4).toFixed(1), m = pts.mark;
    return `<svg viewBox="0 0 600 104" preserveAspectRatio="none" aria-hidden="true"><path d="M${pts.pts.map((p) => X(p[0]) + ' ' + Y(p[1])).join('L')}" fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke"/>${m ? `<circle cx="${X(m[0])}" cy="${Y(m[1])}" r="6" fill="#f7931a"/>` : ''}</svg>`; };
  const cardHtml = (l, w, c, i, solo) => {
    const url = `${base(l)}wrapped/${w.y}-${c.id}.html`;
    const bigT = c.big.includes('range') ? T(l, c.big) : c.big;
    const share = encodeURIComponent(T(l, c.kicker) + (l === 'zh' ? '：' : ': ') + bigT + ' ' + url);
    return `<section class="card" id="${c.id}"><p class="k">${esc(T(l, c.kicker))}</p>${c.title ? `<p class="t">${esc(T(l, c.title))}</p>` : ''}<div class="big">${esc(bigT)}</div><p class="lab">${esc(T(l, c.label))}</p>${spark(c.chart)}<p class="s">${esc([].concat(c.say).map((x) => T(l, x)).join(l === 'zh' ? '' : ' '))}</p>${c.link ? `<p><a href="${base(l)}${c.link}">${esc(T(l, 'Read more'))}</a></p>` : ''}<p class="sh">${solo ? `<a href="${base(l)}wrapped/${w.y}.html">${esc(T(l, `See all of bitcoin\u2019s ${w.y}`))}</a> \u00b7 ` : ''}${esc(T(l, 'Share this card'))}: <a href="https://wa.me/?text=${share}" rel="noopener" target="_blank">WhatsApp</a> \u00b7 <a href="https://x.com/intent/post?text=${share}" rel="noopener" target="_blank">X</a> \u00b7 <a href="https://t.me/share/url?url=${encodeURIComponent(url)}&amp;text=${encodeURIComponent(T(l, c.kicker))}" rel="noopener" target="_blank">Telegram</a></p><p class="n">${i + 1} / ${w.C.length}${!solo && i < w.C.length - 1 ? ' \u00b7 ' + esc(T(l, 'Swipe or scroll for the next card')) : ''}</p></section>`;
  };
  const ogOf = (l, w, c) => ({ kicker: T(l, c.kicker), title: c.title ? T(l, c.title) : String(w.y) + (w.done ? '' : ' ' + T(l, 'so far')), big: c.big.includes('range') ? T(l, c.big) : c.big, bigLabel: T(l, c.label), line: c.line ? T(l, c.line) : T(l, `Bitcoin ${w.y} wrapped`), chart: c.chart });
  const pageOf = (l, w) => {
    const rel = `wrapped/${w.y}.html`, t = w.done ? T(l, `Bitcoin ${w.y} wrapped: the year in ${w.C.length} cards`) : T(l, `Bitcoin ${w.y} wrapped: the year so far in ${w.C.length} cards`), d = T(l, w.C[0].say) + (l === 'zh' ? '' : ' ') + T(l, `Best day, worst day, the biggest event and how the forecast did, one card at a time.`);
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(t)}</h1><p>${esc(d)}</p></div></header>${CSS}
<main class="wrap wr">${w.C.map((c, i) => cardHtml(l, w, c, i, false)).join('\n')}
<p><a href="${base(l)}year/${w.y}.html">${esc(T(l, `Month by month figures for ${w.y}`))}</a> \u00b7 <a href="${base(l)}">${esc(T(l, 'See the live forecast and change the horizon'))}</a></p></main>
${foot(l, 'Prices are daily closes in US dollars from Bitstamp, updated every day. Past patterns are not promises.')}`;
    return page(l, t + ' | ' + T(l, 'Bitcoin price outlook'), d, rel, body, { type: 'Article', crumb: [T(l, 'Bitcoin year by year'), 'year/'], og: { name: `wrapped/${w.y}`, ...ogOf(l, w, w.C[0]) } });
  };
  const cardPage = (l, w, c, i) => {
    const rel = `wrapped/${w.y}-${c.id}.html`, t = T(l, c.kicker) + ': ' + (c.big.includes('range') ? T(l, c.big) : c.big), d = [].concat(c.say).map((x) => T(l, x)).join(l === 'zh' ? '' : ' ');
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(t)}</h1><p>${esc(T(l, c.label))}</p></div></header>${CSS}
<main class="wrap">${cardHtml(l, w, c, i, true)}
<p>${i > 0 ? `<a href="${base(l)}wrapped/${w.y}-${w.C[i - 1].id}.html">\u2190 ${esc(T(l, 'Previous card'))}</a> \u00b7 ` : ''}${i < w.C.length - 1 ? `<a href="${base(l)}wrapped/${w.y}-${w.C[i + 1].id}.html">${esc(T(l, 'Next card'))} \u2192</a>` : ''}</p></main>
${foot(l, 'Past patterns are not promises.')}`;
    return page(l, t + ' | ' + T(l, 'Bitcoin price outlook'), d, rel, body, { type: 'Article', crumb: [T(l, `Bitcoin ${w.y} wrapped`), `wrapped/${w.y}.html`], og: { name: `wrapped/${w.y}-${c.id}`, ...ogOf(l, w, c) } });
  };
  const rels = () => W.map((w) => `wrapped/${w.y}.html`);   // the card pages forward to their place on this page
  return { W, pageOf, cardPage, rels };
};
