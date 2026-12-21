// Year pages: one page for each calendar year of bitcoin's price since 2010, in English, Malay and Chinese, under year/.
// The current year reads "so far" until its last close is in, so the 2026 page becomes the year's review by itself.
// Called by build/pages.js, which passes its helpers; every sentence goes through T() for translation.
module.exports = function years(h) {
  const { T, page, top, foot, fig, sgn, ptsFor, base, esc, usd, rm, pc, fmt, FD, M, S, P, LAST, asof, EVS, RMI } = h;
  const fxOf = (d) => { const k = M.isoOf(d).slice(0, 7); return RMI.fx[k] || RMI.fx[RMI.fxLast]; };
  const y0 = +M.isoOf(S.day0).slice(0, 4), y1 = +M.isoOf(LAST).slice(0, 4);
  const H = M.HALVINGS.slice(1);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const Y = [];
  for (let y = y0; y <= y1; y++) {
    const a = Math.max(S.day0, M.dayOf(`${y}-01-01`)), endD = M.dayOf(`${y}-12-31`), b = Math.min(LAST, endD), done = LAST >= endD;
    const open = a > S.day0 ? P(a - 1) : P(a);   // the year starts from the close before 1 January (first close for 2010)
    let hi = a, lo = a, pk = a, dd = 0, ddPk = a, ddTr = a;
    for (let d = a; d <= b; d++) { if (P(d) > P(hi)) hi = d; if (P(d) < P(lo)) lo = d; if (P(d) > P(pk)) pk = d; const f = 1 - P(d) / P(pk); if (f > dd) { dd = f; ddPk = pk; ddTr = d; } }
    const months = []; for (let m = 0; m < 12; m++) { const ms = M.dayOf(`${y}-${String(m + 1).padStart(2, '0')}-01`); if (ms > b) break; const me = Math.min(b, M.dayOf(m === 11 ? `${y + 1}-01-01` : `${y}-${String(m + 2).padStart(2, '0')}-01`) - 1); if (me < S.day0) continue; const st = Math.max(S.day0, ms); months.push({ m, close: P(me), chg: P(me) / (st > S.day0 ? P(st - 1) : P(st)) - 1, partial: me < M.dayOf(m === 11 ? `${y}-12-31` : `${y}-${String(m + 2).padStart(2, '0')}-01`) - (m === 11 ? 0 : 1) }); }
    const evs = EVS.filter((e) => e.date.startsWith(String(y)));
    const hv = H.find((x) => x.date.startsWith(String(y)));
    const prevH = H.filter((x) => x.day <= endD).pop();
    Y.push({ y, a, b, done, open, close: P(b), chg: P(b) / open - 1, hi, lo, dd, ddPk, ddTr, months, evs, hv, prevH, part2010: y === y0 && a > M.dayOf(`${y}-01-01`) });
  }
  const cycleLine = (l, x) => {   // where the year sits in the halving cycle
    const was = x.done ? 'was' : 'is';
    if (x.hv) return x.hv.estimate ? T(l, `${x.y} ${was} a halving year, with the halving expected around ${fmt(x.hv.day)}.`) : T(l, `${x.y} ${was} a halving year, with the halving on ${fmt(x.hv.day)}.`);
    if (!x.prevH) return T(l, `${x.y} came before the first halving, on ${fmt(H[0].day)}.`);
    const n = x.y - +x.prevH.date.slice(0, 4); return T(l, `${x.y} ${was} the ${['', 'first', 'second', 'third'][n]} year after the ${x.prevH.date.slice(0, 4)} halving.`);
  };
  const title = (l, x) => x.done ? T(l, `Bitcoin price in ${x.y}: the year in numbers`) : T(l, `Bitcoin price in ${x.y} so far`);
  const answer = (l, x) => {
    const first = x.part2010 ? T(l, `Bitcoin\u2019s first recorded close was ${usd(x.open)} on ${fmt(x.a)}.`) + ' ' + T(l, `It ended ${x.y} at ${usd(x.close)}, a change of ${sgn(x.chg)}.`)
      : x.done ? T(l, `Bitcoin started ${x.y} at ${usd(x.open)} and ended the year at ${usd(x.close)}, a change of ${sgn(x.chg)}.`)
      : T(l, `Bitcoin started ${x.y} at ${usd(x.open)} and closed at ${usd(x.close)} on ${asof}, ${sgn(x.chg)} so far this year.`);
    return first + ' ' + T(l, `Its highest close was ${usd(P(x.hi))} on ${fmt(x.hi)} and its lowest ${usd(P(x.lo))} on ${fmt(x.lo)}.`);
  };
  const MW = (l, m) => T(l, ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m]);
  const pageOf = (l, x, i) => {
    const rel = `year/${x.y}.html`, t = title(l, x), ans = answer(l, x);
    const prev = Y[i - 1], next = Y[i + 1];
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(t)}</h1><p class="ans">${esc(ans)}</p></div></header>
<main class="wrap">
<div class="figs">${fig(sgn(x.chg), x.done ? T(l, `change over ${x.y}`) : T(l, `change in ${x.y} so far`))}${fig(usd(x.close), x.done ? T(l, `close on 31 Dec ${x.y}`) : T(l, `close on ${asof}`))}${fig(usd(P(x.hi)), T(l, `highest close, ${fmt(x.hi)}`))}${fig(usd(P(x.lo)), T(l, `lowest close, ${fmt(x.lo)}`))}${fig(sgn(-x.dd), T(l, `worst fall within the year, ${fmt(x.ddPk)} to ${fmt(x.ddTr)}`))}${fig(x.close * fxOf(x.b) < 100 ? 'RM' + (x.close * fxOf(x.b)).toFixed(2) : rm(x.close * fxOf(x.b)), T(l, 'the closing price in ringgit'))}</div>
<h2>${esc(T(l, 'Place in the halving cycle'))}</h2>
<p>${esc(cycleLine(l, x))}</p>
<h2>${esc(T(l, 'Month by month'))}</h2>
<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Month'))}</th><th>${esc(T(l, 'Month-end close'))}</th><th>${esc(T(l, 'Change'))}</th></tr></thead><tbody>${x.months.map((mo) => `<tr><td>${esc(MW(l, mo.m))}</td><td>${esc(usd(mo.close))}</td><td>${esc(sgn(mo.chg))}</td></tr>`).join('')}</tbody></table></div>
${x.evs.length ? `<h2>${esc(T(l, `Events in ${x.y}`))}</h2><ul>${x.evs.map((e) => `<li><a href="${base(l)}event/${e.slug}.html">${esc(T(l, e.title))}</a> (${esc(FD(l, e.d))})</li>`).join('')}</ul>` : ''}
<p>${prev ? `<a href="${base(l)}year/${prev.y}.html">\u2190 ${prev.y}</a> \u00b7 ` : ''}<a href="${base(l)}year/">${esc(T(l, 'All years'))}</a>${next ? ` \u00b7 <a href="${base(l)}year/${next.y}.html">${next.y} \u2192</a>` : ''} \u00b7 <a href="${base(l)}">${esc(T(l, 'See the live forecast and change the horizon'))}</a></p>
</main>
${foot(l, 'Prices are daily closes in US dollars from Coin Metrics and Bitstamp, updated every Sunday. Past patterns are not promises.')}`;
    return page(l, t + ' | ' + T(l, 'Bitcoin price outlook'), ans, rel, body, { type: 'Article', crumb: [T(l, 'Bitcoin year by year'), 'year/'], faq: [t, ans], og: { name: `year/${x.y}`, kicker: T(l, 'Bitcoin year by year'), title: String(x.y) + (x.done ? '' : ' ' + T(l, 'so far')), big: sgn(x.chg), bigLabel: x.done ? T(l, `change over ${x.y}`) : T(l, `change in ${x.y} so far`), line: T(l, `from ${usd(x.open)} to ${usd(x.close)}`), chart: ptsFor(x.a, x.b, null) } });
  };
  const index = (l) => {
    const t = T(l, 'Bitcoin price year by year'), d = T(l, 'Bitcoin\u2019s start and end price, high, low and worst fall for every year since 2010, from daily closes, updated every Sunday.');
    return page(l, t + ' | ' + T(l, 'Bitcoin price outlook'), d, 'year/', `<header><div class="wrap">${top(l, 'year/')}<h1>${esc(t)}</h1><p>${esc(d)}</p></div></header>
<main class="wrap"><div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Year'))}</th><th>${esc(T(l, 'Start'))}</th><th>${esc(T(l, 'End'))}</th><th>${esc(T(l, 'Change'))}</th><th>${esc(T(l, 'Worst fall'))}</th></tr></thead><tbody>${Y.slice().reverse().map((x) => `<tr><td><a href="${base(l)}year/${x.y}.html">${x.y}</a>${x.done ? '' : ' ' + esc(T(l, 'so far'))}</td><td>${esc(usd(x.open))}</td><td>${esc(usd(x.close))}</td><td>${esc(sgn(x.chg))}</td><td>${esc(sgn(-x.dd))}</td></tr>`).join('')}</tbody></table></div></main>
${foot(l, 'Past patterns are not promises.')}`, { crumb: null });
  };
  return { Y, pageOf, index };
};
