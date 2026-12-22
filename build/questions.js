// Question pages: one page for each question people often search for, answered in the first sentence with this week's
// figures, in English, Malay and Chinese, under q/. Called by build/pages.js, which passes its helpers.
// Every sentence goes through T() so lang/ms.json and lang/zh.json can translate it; numbers become {0}, {1}...
module.exports = function questions(h) {
  const { T, page, top, foot, fig, sgn, ptsFor, base, esc, usd, rm, pc, fmt, FD, M, S, P, LAST, p, asof, cyc, past, cur, RMI, FX } = h;
  const yrEnd = (Y) => M.dayOf(`${Y}-12-31`) - LAST;
  let athD = S.day0; for (let x = S.day0; x <= LAST; x++) if (S.at(x) > S.at(athD)) athD = x;
  const ath = P(athD);
  const fxOf = (d) => { const k = M.isoOf(d).slice(0, 7); return RMI.fx[k] || RMI.fx[RMI.fxLast]; };
  const fxNow = RMI.fx[RMI.fxLast];
  const mult = (x) => (x >= 10 ? Math.round(x) : x.toFixed(1)) + 'x';
  const days = (n) => Math.round(n).toLocaleString('en-US');
  const why = (l) => `<h2>${esc(T(l, 'Why no one can know'))}</h2>\n<p>${esc(T(l, 'Bitcoin has had only four halvings, so every pattern here rests on a handful of examples, and news can push the price far outside any range. The figures update every day as new prices come in. Nothing here is financial advice.'))}</p>`;
  const lean = (x) => x < 0.35 ? 'less likely than not' : x <= 0.65 ? 'close to a coin toss' : 'more likely than not';
  const Q = [];   // { slug, title(l), answer(l), body(l), og(l) }

  // 1-2) Will bitcoin be above a round number at the end of a year?
  const target = (slug, X, Y) => {
    const k = yrEnd(Y), o = M.odds(S, LAST, k, X), f = M.forecast(S, LAST, k, 0.6);
    const tch = o.touch ? o.touch.above : null;
    Q.push({ slug, kicker: 'Bitcoin question',
      title: (l) => T(l, `Will bitcoin be above ${usd(X)} at the end of ${Y}?`),
      answer: (l) => T(l, `The models put the chance of bitcoin closing ${Y} above ${usd(X)} at about ${pc(o.bl)}, which is ${lean(o.bl)}.`) + ' ' + T(l, `That is from the close of ${usd(p)} on ${asof}; reaching ${usd(X)} would take ${mult(X / p)} that price.`),
      body: (l) => `<div class="figs">${fig(pc(o.bl), T(l, `chance of ending ${Y} above ${usd(X)} in the blend of three models`))}${tch == null ? '' : fig(pc(tch), T(l, `chance of trading above ${usd(X)} at some point before then, from the last 4 years of moves`))}${fig(usd(Math.pow(10, f.bl.at.mid)), T(l, `middle of the forecast for the end of ${Y}`))}${fig(usd(p), T(l, `close on ${asof}`))}</div>
<h2>${esc(T(l, 'What each model says'))}</h2>
<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Model'))}</th><th>${esc(T(l, `Chance above ${usd(X)}`))}</th></tr></thead><tbody>${[['Power-law trend', o.pl], ['Halving-cycle analog', o.ca], ['Last 4 years of moves', o.rh], ['Blend of all three', o.bl]].filter(([, v]) => v != null).map(([n, v]) => `<tr><td>${esc(T(l, n))}</td><td>${esc(pc(v))}</td></tr>`).join('')}</tbody></table></div>
<p>${esc(T(l, `The 80% range for the end of ${Y} runs from ${usd(Math.pow(10, f.bl.at.lo))} to ${usd(Math.pow(10, f.bl.at.hi))}. The odds page in the app works out the chance for any price and date you choose.`))}</p>
${why(l)}`,
      og: (l) => ({ big: pc(o.bl), bigLabel: T(l, `chance of ending ${Y} above ${usd(X)}`), line: T(l, `from ${usd(p)} on ${asof} \u00b7 not financial advice`), chart: ptsFor(LAST - 4 * 365, LAST, LAST) }) });
  };
  target('will-bitcoin-reach-100000-in-2027', 100000, 2027);
  target('will-bitcoin-reach-150000-in-2028', 150000, 2028);

  // 3) Could it fall below $30,000?
  {
    const X = 30000, Y = 2027, k = yrEnd(Y), o = M.odds(S, LAST, k, X), endBelow = 1 - o.bl, tch = o.touch ? o.touch.below : null;
    const fallX = 1 - X / P(cur.pk), lo = Math.min(...past.map((c) => 1 - P(c.tr) / P(c.pk))), hi = Math.max(...past.map((c) => 1 - P(c.tr) / P(c.pk)));
    Q.push({ slug: 'could-bitcoin-fall-below-30000', kicker: 'Bitcoin question',
      title: (l) => T(l, `Could bitcoin fall below ${usd(X)} before the end of ${Y}?`),
      answer: (l) => (tch == null ? '' : T(l, `The last four years of moves give about a ${pc(tch)} chance that bitcoin trades below ${usd(X)} at some point before the end of ${Y}.`) + ' ') + T(l, `The blend of three models gives about ${pc(endBelow)} for it ending ${Y} below that.`),
      body: (l) => `<div class="figs">${tch == null ? '' : fig(pc(tch), T(l, `chance of trading below ${usd(X)} at some point before the end of ${Y}`))}${fig(pc(endBelow), T(l, `chance of ending ${Y} below ${usd(X)}`))}${fig(pc(fallX), T(l, `how far below the ${usd(P(cur.pk))} peak ${usd(X)} is`))}${fig(usd(p), T(l, `close on ${asof}`))}</div>
<h2>${esc(T(l, 'How deep past falls went'))}</h2>
<p>${esc(T(l, `The last three bear markets fell ${pc(lo)} to ${pc(hi)} from their peak. A fall to ${usd(X)} would be ${pc(fallX)} below the ${usd(P(cur.pk))} peak of ${fmt(cur.pk)}.`))}</p>
<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Peak'))}</th><th>${esc(T(l, 'Low'))}</th><th>${esc(T(l, 'Fall'))}</th></tr></thead><tbody>${past.map((c) => `<tr><td>${esc(FD(l, c.pk))}, ${esc(usd(P(c.pk)))}</td><td>${esc(FD(l, c.tr))}, ${esc(usd(P(c.tr)))}</td><td>${esc(sgn(P(c.tr) / P(c.pk) - 1))}</td></tr>`).join('')}<tr><td>${esc(FD(l, cur.pk))}, ${esc(usd(P(cur.pk)))}</td><td>${esc(FD(l, cur.tr))}, ${esc(usd(P(cur.tr)))}</td><td>${esc(sgn(P(cur.tr) / P(cur.pk) - 1))}</td></tr></tbody></table></div>
<p>${esc(T(l, 'The last row is the current fall, with its lowest close so far.'))}</p>
${why(l)}`,
      og: (l) => ({ big: pc(tch == null ? endBelow : tch), bigLabel: T(l, `chance of trading below ${usd(X)} before the end of ${Y}`), line: T(l, `from ${usd(p)} on ${asof} \u00b7 not financial advice`), chart: ptsFor(LAST - 2 * 365, LAST, LAST) }) });
  }

  // 4) When could it set a new record?
  {
    const back = past.map((c) => { let d = c.pk + 1; while (d <= LAST && P(d) <= P(c.pk)) d++; return { c, d: d <= LAST ? d : null }; }).filter((x) => x.d);
    const gaps = back.map((x) => x.d - x.c.pk), gLo = Math.min(...gaps), gHi = Math.max(...gaps);
    const hz = [['2027-06-30'], ['2027-12-31'], ['2028-12-31'], ['2029-12-31']].map(([iso]) => ({ d: M.dayOf(iso), o: M.odds(S, LAST, M.dayOf(iso) - LAST, ath).bl }));
    Q.push({ slug: 'when-will-bitcoin-set-a-new-record', kicker: 'Bitcoin question',
      title: (l) => T(l, 'When could bitcoin set a new record high?'),
      answer: (l) => T(l, `If it follows past cycles, not before about ${fmt(cur.pk + gLo)}: earlier records took ${days(gLo)} to ${days(gHi)} days to be beaten, and the ${usd(ath)} record was set on ${fmt(athD)}.`) + ' ' + T(l, `The models give about ${pc(hz[1].o)} odds of bitcoin being above it at the end of 2027.`),
      body: (l) => `<div class="figs">${fig(usd(ath), T(l, `record close, ${fmt(athD)}`))}${fig(sgn(p / ath - 1), T(l, `below the record on ${asof}`))}${fig(T(l, `${days(LAST - athD)} days`), T(l, 'since the record'))}${fig(T(l, `${days(gLo)} to ${days(gHi)} days`), T(l, 'past records took to be beaten'))}</div>
<h2>${esc(T(l, 'How long past records stood'))}</h2>
<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Record'))}</th><th>${esc(T(l, 'Beaten on'))}</th><th>${esc(T(l, 'Days'))}</th></tr></thead><tbody>${back.map((x) => `<tr><td>${esc(FD(l, x.c.pk))}, ${esc(usd(P(x.c.pk)))}</td><td>${esc(FD(l, x.d))}</td><td>${esc(days(x.d - x.c.pk))}</td></tr>`).join('')}</tbody></table></div>
<h2>${esc(T(l, 'Chance of being above the record'))}</h2>
<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Date'))}</th><th>${esc(T(l, 'Chance'))}</th></tr></thead><tbody>${hz.map((x) => `<tr><td>${esc(FD(l, x.d))}</td><td>${esc(pc(x.o))}</td></tr>`).join('')}</tbody></table></div>
<p>${esc(T(l, 'These are the blend of three models, as in the app\u2019s odds screen. Three past cycles are a thin basis for timing.'))}</p>
${why(l)}`,
      og: (l) => ({ big: usd(ath), bigLabel: T(l, `record close, ${fmt(athD)}`), line: T(l, `past records took ${days(gLo)} to ${days(gHi)} days to be beaten`), chart: ptsFor(athD - 365, LAST, athD) }) });
  }

  // 5) Is it in a bear market?
  {
    const fall = 1 - p / ath, len = past.map((c) => c.tr - c.pk), dep = past.map((c) => 1 - P(c.tr) / P(c.pk));
    Q.push({ slug: 'is-bitcoin-in-a-bear-market', kicker: 'Bitcoin question',
      title: (l) => T(l, 'Is bitcoin in a bear market?'),
      answer: (l) => fall >= 0.2 ? T(l, `Yes, by the usual rule of a fall of 20% or more: on ${asof} bitcoin closed ${pc(fall)} below its ${usd(ath)} record of ${fmt(athD)}.`) : T(l, `Not by the usual rule of a fall of 20% or more: on ${asof} bitcoin closed ${pc(fall)} below its ${usd(ath)} record of ${fmt(athD)}.`),
      body: (l) => `<div class="figs">${fig(sgn(-fall), T(l, `below the ${usd(ath)} record`))}${fig(T(l, `${days(LAST - cur.pk)} days`), T(l, 'since the cycle peak'))}${fig(sgn(P(cur.tr) / P(cur.pk) - 1), T(l, `lowest close so far, ${fmt(cur.tr)}`))}${fig(T(l, `${days(Math.min(...len))} to ${days(Math.max(...len))} days`), T(l, 'from peak to low in past bear markets'))}</div>
<h2>${esc(T(l, 'Past bear markets'))}</h2>
<p>${esc(T(l, `The last three fell ${pc(Math.min(...dep))} to ${pc(Math.max(...dep))} from peak to low, over ${days(Math.min(...len))} to ${days(Math.max(...len))} days.`))}</p>
<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Peak'))}</th><th>${esc(T(l, 'Low'))}</th><th>${esc(T(l, 'Fall'))}</th><th>${esc(T(l, 'Days'))}</th></tr></thead><tbody>${past.concat([cur]).map((c) => `<tr><td>${esc(FD(l, c.pk))}</td><td>${esc(FD(l, c.tr))}</td><td>${esc(sgn(P(c.tr) / P(c.pk) - 1))}</td><td>${esc(days(c.tr - c.pk))}</td></tr>`).join('')}</tbody></table></div>
<p>${esc(T(l, 'The last row is the current fall, with its lowest close so far; it may not be the low.'))}</p>
${why(l)}`,
      og: (l) => ({ big: sgn(-fall), bigLabel: T(l, `below the ${usd(ath)} record`), line: T(l, `close of ${usd(p)} on ${asof}`), chart: ptsFor(athD - 365, LAST, LAST) }) });
  }

  // 6) Has it hit bottom? Price against its 200-week average at each past low.
  {
    const ma = (d) => { let s = 0, n = 0; for (let x = Math.max(S.day0, d - 1399); x <= d; x++) { s += P(x); n++; } return s / n; };
    const rows = past.map((c) => ({ c, r: c.tr - 1399 >= S.day0 ? P(c.tr) / ma(c.tr) : null })), ok = rows.filter((x) => x.r != null), rNow = p / ma(LAST), lowR = Math.min(...ok.map((x) => x.r)), hiR = Math.max(...ok.map((x) => x.r)), yrs = ok.map((x) => M.isoOf(x.c.tr).slice(0, 4));
    Q.push({ slug: 'has-bitcoin-hit-bottom', kicker: 'Bitcoin question',
      title: (l) => T(l, 'Has bitcoin hit bottom yet?'),
      answer: (l) => ok.length === rows.length ? T(l, `No one can know until well after the fact. At the last three lows bitcoin was ${mult(lowR)} to ${mult(hiR)} its 200-week average; on ${asof} it was ${mult(rNow)}.`) : T(l, `No one can know until well after the fact. At the ${yrs.join(' and ')} lows bitcoin was ${mult(lowR)} to ${mult(hiR)} its 200-week average; on ${asof} it was ${mult(rNow)}.`),
      body: (l) => `<div class="figs">${fig(mult(rNow), T(l, `price against its 200-week average, ${asof}`))}${fig(usd(ma(LAST)), T(l, '200-week average'))}${fig(usd(P(cur.tr)), T(l, `lowest close of this fall, ${fmt(cur.tr)}`))}${fig(usd(p), T(l, `close on ${asof}`))}</div>
<h2>${esc(T(l, 'Past lows and the 200-week average'))}</h2>
<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Low'))}</th><th>${esc(T(l, 'Price'))}</th><th>${esc(T(l, 'Against the average'))}</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${esc(FD(l, x.c.tr))}</td><td>${esc(usd(P(x.c.tr)))}</td><td>${esc(x.r == null ? T(l, 'too early in the data') : mult(x.r))}</td></tr>`).join('')}</tbody></table></div>
<p>${esc(T(l, 'The 200-week average is the mean of the last 1,400 daily closes. The app\u2019s History screen shows it with four other bottom signals.'))}</p>
${why(l)}`,
      og: (l) => ({ big: mult(rNow), bigLabel: T(l, 'price against its 200-week average'), line: T(l, `past lows: ${mult(lowR)} to ${mult(hiR)}`), chart: ptsFor(LAST - 3 * 365, LAST, LAST) }) });
  }

  // 7) One bitcoin in ringgit, and on 1 January of past years.
  {
    const ys = []; for (let y = 2014; y <= +M.isoOf(LAST).slice(0, 4); y++) { const d = M.dayOf(`${y}-01-01`); if (d <= LAST) ys.push({ y, d, v: P(d) * fxOf(d) }); }
    Q.push({ slug: 'bitcoin-price-in-ringgit', kicker: 'Bitcoin question',
      title: (l) => T(l, 'How much is one bitcoin in ringgit?'),
      answer: (l) => T(l, `About ${rm(p * fxNow)} at the close on ${asof}, using ${fxNow.toFixed(2)} ringgit to the US dollar.`) + ' ' + T(l, 'The app shows today\u2019s live price in ringgit with its RM button.'),
      body: (l) => `<div class="figs">${fig(rm(p * fxNow), T(l, `one bitcoin, ${asof}`))}${fig(usd(p), T(l, 'in US dollars'))}${fig(fxNow.toFixed(2), T(l, 'ringgit to one US dollar, monthly average'))}${fig(T(l, `${Math.round(1e8 / (p * fxNow)).toLocaleString('en-US')} sats`), T(l, 'for RM1'))}</div>
<h2>${esc(T(l, 'One bitcoin in ringgit on 1 January'))}</h2>
<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Year'))}</th><th>${esc(T(l, 'Price'))}</th></tr></thead><tbody>${ys.slice().reverse().map((x) => `<tr><td>${x.y}</td><td>${esc(rm(x.v))}</td></tr>`).join('')}</tbody></table></div>
<p>${esc(T(l, 'Prices are daily closes in US dollars turned into ringgit at that month\u2019s average exchange rate.'))}</p>
${why(l)}`,
      og: (l) => ({ big: rm(p * fxNow), bigLabel: T(l, `one bitcoin, ${asof}`), line: T(l, `${usd(p)} at ${fxNow.toFixed(2)} ringgit to the dollar`), chart: ptsFor(LAST - 2 * 365, LAST, LAST) }) });
  }

  // 8) RM1,000 put in years ago.
  {
    const now = p * fxNow, back = [1, 2, 3, 4, 5, 8, 10].map((n) => { const d = LAST - Math.round(n * 365.25); const coins = 1000 / (P(d) * fxOf(d)); let lo = Infinity; for (let x = d; x <= LAST; x += 1) lo = Math.min(lo, coins * P(x) * fxOf(x)); return { n, d, v: coins * now, lo }; }).filter((x) => x.d >= S.day0);
    const a = back[0], b = back.find((x) => x.n === 4);
    Q.push({ slug: 'rm1000-in-bitcoin', kicker: 'Bitcoin question',
      title: (l) => T(l, 'What would RM1,000 in bitcoin be worth today?'),
      answer: (l) => T(l, `RM1,000 of bitcoin bought a year earlier was worth about ${rm(a.v)} at the close on ${asof}; bought four years earlier, about ${rm(b.v)}.`) + (back.every((x) => x.lo < 1000) ? ' ' + T(l, 'Every one of these buys was worth less than RM1,000 at some point along the way.') : ''),
      body: (l) => `<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Bought'))}</th><th>${esc(T(l, `Worth on ${asof}`))}</th><th>${esc(T(l, 'Lowest along the way'))}</th></tr></thead><tbody>${back.map((x) => `<tr><td>${esc(FD(l, x.d))}</td><td>${esc(rm(x.v))}</td><td>${esc(rm(x.lo))}</td></tr>`).join('')}</tbody></table></div>
<p>${esc(T(l, 'Each row is one RM1,000 buy at that day\u2019s close and that month\u2019s exchange rate, with no fees. The app\u2019s regular-buy calculator works out buying a little every week or month instead.'))}</p>
${why(l)}`,
      og: (l) => ({ big: rm(b.v), bigLabel: T(l, 'RM1,000 of bitcoin bought four years earlier'), line: T(l, `worth on ${asof}; a year earlier: ${rm(a.v)}`), chart: ptsFor(b.d, LAST, b.d) }) });
  }

  // 9) Is the four-year cycle still working?
  {
    const all = past.concat([cur]).map((c) => ({ c, dd: c.pk - c.hd, x: P(c.pk) / P(c.hd) }));
    const pd = all.slice(0, 3).map((x) => x.dd), px = all.slice(0, 3).map((x) => x.x), now4 = all[3];
    const timing = now4.dd >= Math.min(...pd) - 120 && now4.dd <= Math.max(...pd) + 120, smaller = now4.x < Math.min(...px);
    Q.push({ slug: 'is-the-bitcoin-four-year-cycle-still-working', kicker: 'Bitcoin question',
      title: (l) => T(l, 'Is bitcoin\u2019s four-year cycle still working?'),
      answer: (l) => T(l, `Partly. The 2024 cycle peaked ${days(now4.dd)} days after its halving, against ${days(Math.min(...pd))} to ${days(Math.max(...pd))} days before; its peak was ${mult(now4.x)} the halving-day price, against ${mult(Math.min(...px))} to ${mult(Math.max(...px))}.`) + ' ' + (timing && smaller ? T(l, 'So the timing held better than the size.') : T(l, 'Three earlier cycles are too few to call it settled.')),
      body: (l) => `<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Halving'))}</th><th>${esc(T(l, 'Peak'))}</th><th>${esc(T(l, 'Days to peak'))}</th><th>${esc(T(l, 'Peak against halving day'))}</th><th>${esc(T(l, 'Fall to low'))}</th></tr></thead><tbody>${all.map((x) => `<tr><td>${esc(FD(l, x.c.hd))}</td><td>${esc(usd(P(x.c.pk)))}</td><td>${esc(days(x.dd))}</td><td>${esc(mult(x.x))}</td><td>${esc(sgn(P(x.c.tr) / P(x.c.pk) - 1))}</td></tr>`).join('')}</tbody></table></div>
<p>${esc(T(l, 'For the 2024 cycle the low is the lowest close so far. Each peak has been a smaller multiple than the one before, which is why the app\u2019s cycle model shrinks the older cycles\u2019 moves.'))}</p>
<p><a href="${base(l)}halving/">${esc(T(l, 'Next halving'))}</a></p>
${why(l)}`,
      og: (l) => ({ big: mult(now4.x), bigLabel: T(l, '2024 cycle peak against halving-day price'), line: T(l, `earlier cycles: ${mult(Math.min(...px))} to ${mult(Math.max(...px))}`), chart: ptsFor(M.dayOf('2012-01-01'), LAST, null) }) });
  }


  // 10-13) one bitcoin in other Southeast Asian currencies, from the ECB's monthly rates (data/fx_monthly.json)
  for (const [code, sym, name, slug, per] of [['SGD', 'S$', 'Singapore dollars', 'bitcoin-price-in-singapore-dollars', 1], ['IDR', 'Rp', 'Indonesian rupiah', 'bitcoin-price-in-rupiah', 1000], ['THB', '\u0e3f', 'Thai baht', 'bitcoin-price-in-baht', 1], ['PHP', '\u20b1', 'Philippine pesos', 'bitcoin-price-in-pesos', 1]]) {
    const tab = FX && FX.perUsd && FX.perUsd[code]; if (!tab) continue;
    const ks = Object.keys(tab).sort(), lastK = ks[ks.length - 1], rate = tab[lastK], at = (d) => tab[M.isoOf(d).slice(0, 7)];
    const money = (v) => sym + (v < 10 ? v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(v).toLocaleString('en-US')), unit = per === 1 ? `${sym}1` : `${sym}${per.toLocaleString('en-US')}`;
    const ys = []; for (let y = 2012; y <= +M.isoOf(LAST).slice(0, 4); y++) { const d = M.dayOf(`${y}-01-01`); if (d <= LAST && at(d)) ys.push({ y, v: P(d) * at(d) }); }
    const satsFor = Math.round(per * 1e8 / (p * rate));
    Q.push({ slug, kicker: 'Bitcoin question',
      title: (l) => T(l, `How much is one bitcoin in ${name}?`),
      answer: (l) => T(l, `About ${money(p * rate)} at the close on ${asof}, using ${rate.toLocaleString('en-US', { maximumFractionDigits: rate < 100 ? 3 : 0 })} ${code} to the US dollar.`) + ' ' + T(l, `${unit} buys about ${satsFor.toLocaleString('en-US')} sats.`),
      body: (l) => `<div class="figs">${fig(money(p * rate), T(l, `one bitcoin, ${asof}`))}${fig(usd(p), T(l, 'in US dollars'))}${fig(String(rate.toLocaleString('en-US', { maximumFractionDigits: rate < 100 ? 3 : 0 })), T(l, `${code} to one US dollar, monthly average`))}${fig(T(l, `${satsFor.toLocaleString('en-US')} sats`), T(l, `for ${unit}`))}</div>
<h2>${esc(T(l, `One bitcoin in ${name} on 1 January`))}</h2>
<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Year'))}</th><th>${esc(T(l, 'Price'))}</th></tr></thead><tbody>${ys.slice().reverse().map((x) => `<tr><td>${x.y}</td><td>${esc(money(x.v))}</td></tr>`).join('')}</tbody></table></div>
<p>${esc(T(l, 'Prices are daily closes in US dollars turned into the local currency at that month\u2019s average rate, from the European Central Bank\u2019s euro reference rates.'))}</p>
${why(l)}`,
      og: (l) => ({ big: money(p * rate), bigLabel: T(l, `one bitcoin, ${asof}`), line: T(l, `${usd(p)} at ${rate.toLocaleString('en-US', { maximumFractionDigits: rate < 100 ? 2 : 0 })} ${code} to the dollar`), chart: ptsFor(LAST - 2 * 365, LAST, LAST) }) });
  }

  return Q;
};
