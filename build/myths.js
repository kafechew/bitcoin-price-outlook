// Myth checks: common claims about bitcoin's price tested against the daily closes, one page each under myth/,
// in English, Malay and Chinese. The verdicts are worked out from the data on every refresh, so they can change.
// Called by build/pages.js, which passes its helpers; every sentence goes through T() for translation.
module.exports = function myths(h) {
  const { T, fig, sgn, ptsFor, esc, usd, pc, fmt, FD, M, S, P, LAST, asof, past, cur, USD } = h;
  const H = M.HALVINGS.slice(1).filter((x) => !x.estimate);
  const since = M.dayOf('2014-01-01');
  const med = (a) => { const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length ? (b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2) : null; };
  const L = [];   // { slug, claim, verdict(l), answer(l), body(l), og(l) }
  const V = (l, v) => T(l, { yes: 'True so far', mostly: 'Mostly true', mixed: 'Partly true', no: 'Not supported by the data' }[v]);

  // 1) after a halving
  {
    const rows = H.map((x) => ({ x, y1: x.day + 365 <= LAST ? P(x.day + 365) / P(x.day) - 1 : null, y2: x.day + 730 <= LAST ? P(x.day + 730) / P(x.day + 365) - 1 : null }));
    const d1 = rows.filter((r) => r.y1 != null), up = d1.filter((r) => r.y1 > 0).length, d2 = rows.filter((r) => r.y2 != null), dn2 = d2.filter((r) => r.y2 < 0).length;
    const v = up === d1.length ? 'yes' : up >= d1.length - 1 ? 'mostly' : 'mixed';
    L.push({ slug: 'bitcoin-always-rises-after-a-halving', claim: 'Bitcoin always rises in the year after a halving',
      v, answer: (l) => T(l, `In the year after each of the last ${d1.length} halvings, bitcoin rose ${up} times out of ${d1.length}.`) + ' ' + T(l, `In the year after that, it fell ${dn2} times out of ${d2.length}, and ${d1.length} halvings are very few to go on.`),
      body: (l) => `<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Halving'))}</th><th>${esc(T(l, 'First year after'))}</th><th>${esc(T(l, 'Second year after'))}</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(FD(l, r.x.day))}</td><td>${r.y1 == null ? '\u2013' : esc(sgn(r.y1))}</td><td>${r.y2 == null ? '\u2013' : esc(sgn(r.y2))}</td></tr>`).join('')}</tbody></table></div>`,
      og: (l) => ({ big: `${up}/${d1.length}`, bigLabel: T(l, 'halvings followed by a rising year'), chart: ptsFor(M.dayOf('2012-01-01'), LAST, null) }) });
  }

  // 2) December
  {
    const byM = Array.from({ length: 12 }, () => []);
    for (let y = 2012; ; y++) { let done = false; for (let m = 0; m < 12; m++) { const a = M.dayOf(`${y}-${String(m + 1).padStart(2, '0')}-01`), b = M.dayOf(m === 11 ? `${y + 1}-01-01` : `${y}-${String(m + 2).padStart(2, '0')}-01`) - 1; if (b > LAST) { done = true; break; } byM[m].push(P(b) / P(a - 1) - 1); } if (done) break; }
    const dec = byM[11], decMed = med(dec), decUp = dec.filter((x) => x > 0).length, all = byM.flat(), allMed = med(all), allUp = all.filter((x) => x > 0).length / all.length;
    const rank = byM.map((a, m) => ({ m, v: med(a) })).sort((a, b) => a.v - b.v).findIndex((x) => x.m === 11) + 1;
    const v = decMed < allMed && decUp / dec.length < 0.5 ? 'mostly' : decMed < allMed ? 'mixed' : 'no';
    const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    L.push({ slug: 'is-december-a-bad-month-for-bitcoin', claim: 'December is a bad month for bitcoin',
      v, answer: (l) => T(l, `Since 2012 bitcoin rose in ${decUp} of ${dec.length} Decembers, with a median change of ${sgn(decMed)}, against ${sgn(allMed)} for all months.`) + ' ' + T(l, `That makes December the ${['', 'weakest', 'second weakest', 'third weakest'][rank] || `number ${rank} from the bottom`} month by its median, from only ${dec.length} examples.`),
      body: (l) => `<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Month'))}</th><th>${esc(T(l, 'Median change'))}</th><th>${esc(T(l, 'Years up'))}</th></tr></thead><tbody>${byM.map((a, m) => `<tr><td>${esc(T(l, MON[m]))}</td><td>${esc(sgn(med(a)))}</td><td>${a.filter((x) => x > 0).length}/${a.length}</td></tr>`).join('')}</tbody></table></div>
<p>${esc(T(l, `Across all months, bitcoin rose in ${pc(allUp)} of them. Month-of-year patterns rest on about fifteen examples each, so one wild year moves them a lot.`))}</p>`,
      og: (l) => ({ big: sgn(decMed), bigLabel: T(l, 'median December change since 2012'), chart: ptsFor(LAST - 3 * 365, LAST, null) }) });
  }

  // 3) inflation hedge (needs the US data)
  if (USD && USD.cpi && USD.cpi.some((x) => x != null)) {
    const n = USD.months.length, cy = [], by = [];
    for (let i = 12; i < n; i++) { if (USD.months[i] < '2014-01' || USD.cpi[i] == null || USD.cpi[i - 12] == null) continue; cy.push(USD.cpi[i] / USD.cpi[i - 12] - 1); by.push(USD.btc[i] / USD.btc[i - 12] - 1); }
    const mx = cy.reduce((a, b) => a + b) / cy.length, my = by.reduce((a, b) => a + b) / by.length; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < cy.length; i++) { sxy += (cy[i] - mx) * (by[i] - my); sxx += (cy[i] - mx) ** 2; syy += (by[i] - my) ** 2; }
    const r = sxy / Math.sqrt(sxx * syy), hot = by.filter((_, i) => cy[i] > 0.04), cool = by.filter((_, i) => cy[i] < 0.025);
    const v = r > 0.5 ? 'mostly' : r > 0.25 ? 'mixed' : 'no';
    L.push({ slug: 'is-bitcoin-an-inflation-hedge', claim: 'Bitcoin is a hedge against inflation',
      v, answer: (l) => T(l, `Since 2014, the correlation between bitcoin\u2019s yearly change and US inflation is ${r.toFixed(2)}, where 1 would mean in step and 0 no link.`) + ' ' + T(l, `In months when US inflation was above 4%, bitcoin\u2019s median yearly change was ${hot.length ? sgn(med(hot)) : '\u2013'}; when it was under 2.5%, ${cool.length ? sgn(med(cool)) : '\u2013'}.`),
      body: (l) => `<div class="figs">${fig(r.toFixed(2), T(l, 'correlation of yearly changes since 2014'))}${fig(hot.length ? sgn(med(hot)) : '\u2013', T(l, `median yearly change when US inflation was above 4% (${hot.length} months)`))}${fig(cool.length ? sgn(med(cool)) : '\u2013', T(l, `when it was under 2.5% (${cool.length} months)`))}</div>
<p>${esc(T(l, 'Bitcoin\u2019s swings are far bigger than inflation\u2019s, so other forces drown out any link. Inflation is the US consumer price index from the Bureau of Labor Statistics, via FRED.'))}</p>`,
      og: (l) => ({ big: r.toFixed(2), bigLabel: T(l, 'link between bitcoin and US inflation (1 = in step)'), chart: ptsFor(since, LAST, null) }) });
  }

  // 4) 80% falls
  {
    const falls = past.map((c) => 1 - P(c.tr) / P(c.pk)), curF = 1 - P(cur.tr) / P(cur.pk), lo = Math.min(...falls), hi = Math.max(...falls);
    const v = lo >= 0.8 ? 'yes' : lo >= 0.7 ? 'mostly' : 'mixed';
    L.push({ slug: 'does-bitcoin-fall-80-percent-after-every-peak', claim: 'Bitcoin falls 80% after every peak',
      v, answer: (l) => T(l, `Close: the last three bear markets fell ${pc(lo)} to ${pc(hi)} from their peaks.`) + ' ' + (curF < lo ? T(l, `The current fall reached ${pc(curF)} at its lowest close so far, on ${fmt(cur.tr)}, so this time it has not matched them yet.`) : T(l, `The current fall reached ${pc(curF)} at its lowest close so far, on ${fmt(cur.tr)}.`)),
      body: (l) => `<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Peak'))}</th><th>${esc(T(l, 'Low'))}</th><th>${esc(T(l, 'Fall'))}</th></tr></thead><tbody>${past.concat([cur]).map((c) => `<tr><td>${esc(FD(l, c.pk))}, ${esc(usd(P(c.pk)))}</td><td>${esc(FD(l, c.tr))}, ${esc(usd(P(c.tr)))}</td><td>${esc(sgn(P(c.tr) / P(c.pk) - 1))}</td></tr>`).join('')}</tbody></table></div>
<p>${esc(T(l, 'The last row is the current fall, with its lowest close so far; it may not be the low.'))}${falls.every((f, i) => i === 0 || f <= falls[i - 1]) ? ' ' + esc(T(l, 'Each of the last three falls was shallower than the one before.')) : ''}</p>`,
      og: (l) => ({ big: `${pc(lo)}\u2013${pc(hi)}`, bigLabel: T(l, 'falls from the last three peaks'), chart: ptsFor(cur.pk - 365, LAST, cur.tr) }) });
  }

  // 5) buying after a 20% fall
  {
    const r = [], all = []; for (let d = since; d + 365 <= LAST; d++) { let hi = 0; for (let k = Math.max(S.day0, d - 90); k <= d; k++) hi = Math.max(hi, P(k)); const x = P(d + 365) / P(d) - 1; all.push(x); if (P(d) <= hi * 0.8) r.push(x); }
    const up = r.filter((x) => x > 0).length / r.length, allUp = all.filter((x) => x > 0).length / all.length;
    const v = up > allUp + 0.05 ? 'mostly' : up > allUp - 0.05 ? 'mixed' : 'no';
    L.push({ slug: 'does-buying-bitcoin-after-a-20-percent-drop-pay-off', claim: 'Buying bitcoin after a 20% drop pays off within a year',
      v, answer: (l) => T(l, `Since 2014, on days when bitcoin was at least 20% below its high of the previous 90 days, it was higher a year later ${pc(up)} of the time, with a median change of ${sgn(med(r))}.`) + ' ' + T(l, `On all days, it was higher a year later ${pc(allUp)} of the time, with a median of ${sgn(med(all))}.`),
      body: (l) => `<div class="figs">${fig(pc(up), T(l, 'higher a year after a 20% drop'))}${fig(pc(allUp), T(l, 'higher a year after any day'))}${fig(sgn(med(r)), T(l, 'median change a year after a 20% drop'))}${fig(sgn(med(all)), T(l, 'median change a year after any day'))}</div>
<p>${esc(T(l, 'Drops cluster in bear markets, so many of these days sit in the same few stretches, and some buyers waited more than a year to be back above water.'))}</p>`,
      og: (l) => ({ big: pc(up), bigLabel: T(l, 'higher a year after a 20% drop, since 2014'), chart: ptsFor(since, LAST, null) }) });
  }

  // 6) quiet weekends
  {
    const wk = [], we = []; for (let d = since; d <= LAST; d++) { const x = Math.abs(P(d) / P(d - 1) - 1), dow = new Date(Date.UTC(2009, 0, 3) + d * 864e5).getUTCDay(); (dow === 0 || dow === 6 ? we : wk).push(x); }
    const a = med(we), b = med(wk), v = a < b * 0.85 ? 'mostly' : a < b ? 'mixed' : 'no';
    L.push({ slug: 'is-bitcoin-calmer-at-weekends', claim: 'Bitcoin is calmer at weekends',
      v, answer: (l) => T(l, `Since 2014, the typical daily move on a Saturday or Sunday was ${(a * 100).toFixed(1)}%, against ${(b * 100).toFixed(1)}% on weekdays.`) + ' ' + (a < b * 0.85 ? T(l, 'So weekends have been calmer, though big weekend moves still happen.') : T(l, 'So the difference is small.')),
      body: (l) => `<div class="figs">${fig((a * 100).toFixed(1) + '%', T(l, 'typical daily move at weekends'))}${fig((b * 100).toFixed(1) + '%', T(l, 'typical daily move on weekdays'))}</div>
<p>${esc(T(l, 'A typical move here is the median size of the day\u2019s change, up or down, from one daily close to the next in UTC.'))}</p>`,
      og: (l) => ({ big: `${(a * 100).toFixed(1)}% / ${(b * 100).toFixed(1)}%`, bigLabel: T(l, 'typical daily move: weekends against weekdays'), chart: ptsFor(LAST - 365, LAST, null) }) });
  }
  return L;
};
