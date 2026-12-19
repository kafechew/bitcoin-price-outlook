// Bitcoin forecast models. Shared by the page and by the backtest (node).
// Prices are handled as log10(USD). Days are counted from 2009-01-03 (genesis block).
(function (root) {
  const DAY = 86400000;
  const GENESIS = Date.UTC(2009, 0, 3);
  const dayOf = (iso) => Math.round((Date.parse(iso + 'T00:00:00Z') - GENESIS) / DAY);
  const isoOf = (d) => new Date(GENESIS + d * DAY).toISOString().slice(0, 10);
  // Cycle starts: genesis, then the four halvings, then the estimated fifth (block 1,050,000).
  const HALVINGS = [
    { date: '2009-01-03', label: 'Genesis block', reward: 50 },
    { date: '2012-11-28', label: '1st halving', reward: 25 },
    { date: '2016-07-09', label: '2nd halving', reward: 12.5 },
    { date: '2020-05-11', label: '3rd halving', reward: 6.25 },
    { date: '2024-04-20', label: '4th halving', reward: 3.125 },
    { date: '2028-04-10', label: '5th halving (estimate)', reward: 1.5625, estimate: true },
  ].map((h) => ({ ...h, day: dayOf(h.date) }));

  function normCdf(z) { // Abramowitz-Stegun 7.1.26
    const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
    const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
    return z >= 0 ? (1 + e) / 2 : (1 - e) / 2;
  }

  function quantile(sorted, q) {
    if (!sorted.length) return NaN;
    const pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }

  // series: {day0, y: Float64Array of log10 price per consecutive day}
  function makeSeries(rows) { // rows: [[iso, price], ...] consecutive days
    const day0 = dayOf(rows[0][0]);
    const y = new Float64Array(rows.length);
    rows.forEach((r, i) => { y[i] = Math.log10(r[1]); });
    return { day0, y, n: rows.length, at: (d) => { const i = d - day0; return i >= 0 && i < rows.length ? y[i] : NaN; } };
  }

  function cycleOf(day) { let k = 0; for (let i = 0; i < HALVINGS.length; i++) if (day >= HALVINGS[i].day) k = i; return k; }

  // 1) Power-law trend: log10 P = a + b log10(days since genesis), fitted on data up to asOf.
  //    Today's distance from the trend fades back toward it (AR(1) on daily residuals).
  function powerLaw(S, asOf, h) {
    const end = asOf - S.day0;
    let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i <= end; i++) { const x = Math.log10(S.day0 + i), v = S.y[i]; n++; sx += x; sy += v; sxx += x * x; sxy += x * v; }
    const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n;
    const trend = (d) => a + b * Math.log10(d);
    let num = 0, den = 0, prev = null, ss = 0;
    const res = new Float64Array(end + 1);
    for (let i = 0; i <= end; i++) { res[i] = S.y[i] - trend(S.day0 + i); }
    for (let i = 1; i <= end; i++) { num += res[i] * res[i - 1]; den += res[i - 1] * res[i - 1]; }
    const phi = Math.min(num / den, 0.99999);
    for (let i = 1; i <= end; i++) { const e = res[i] - phi * res[i - 1]; ss += e * e; }
    const sig = Math.sqrt(ss / (end));
    const e0 = res[end];
    const path = (k) => { // k days ahead
      const m = trend(asOf + k) + e0 * Math.pow(phi, k);
      const sd = sig * Math.sqrt((1 - Math.pow(phi, 2 * k)) / (1 - phi * phi));
      return { mid: m, lo: m - 1.2816 * sd, hi: m + 1.2816 * sd, sd };
    };
    const sortedRes = Array.from(res).sort((p, q) => p - q);
    const at = path(h);
    return { name: 'Power-law trend', a, b, phi, sig, e0, trend, path, at,
      probAbove: (x) => 1 - normCdf((x - at.mid) / at.sd),
      resQ: { q05: quantile(sortedRes, 0.05), q50: quantile(sortedRes, 0.5), q95: quantile(sortedRes, 0.95) },
      resPct: sortedRes.filter((v) => v <= e0).length / sortedRes.length };
  }

  // 2) Halving-cycle analog: what happened in earlier cycles from the same number of days after their halving.
  function cycleAnalog(S, asOf, h, damp = 0.6) {
    const k = cycleOf(asOf), t = asOf - HALVINGS[k].day;
    const analogs = [];
    for (let j = 1; j < k; j++) { // halving cycles only (the genesis era is not a halving cycle)
      const d0 = HALVINGS[j].day + t, d1 = d0 + h;
      if (d1 > asOf) continue; // no peeking past asOf
      const y0 = S.at(d0), y1 = S.at(d1);
      if (isNaN(y0) || isNaN(y1)) continue;
      const w = Math.pow(damp, k - j); // older cycles swung harder, so their moves are shrunk
      analogs.push({ cycle: j, label: HALVINGS[j].label, from: isoOf(d0), to: isoOf(d1), raw: y1 - y0, w, r: (y1 - y0) * w });
    }
    if (!analogs.length) return { name: 'Halving-cycle analog', at: null, analogs, t, damp };
    const rs = analogs.map((a) => a.r).sort((p, q) => p - q);
    const y0 = S.at(asOf);
    const mid = y0 + quantile(rs, 0.5);
    // The analogs set the middle. Two or three paths are too few for a range,
    // so the range is the spread of recent moves of the same length, centred on that middle.
    const rh = recentHistory(S, asOf, h);
    const shift = mid - rh.at.mid;
    return { name: 'Halving-cycle analog', t, analogs, damp,
      at: { mid, lo: rh.at.lo + shift, hi: rh.at.hi + shift, analogLo: y0 + rs[0], analogHi: y0 + rs[rs.length - 1] },
      probAbove: (x) => rh.probAbove(x - shift),
      pathOf: (a, kk) => { const d0 = HALVINGS[a.cycle].day + t; const v = S.at(d0 + kk); return isNaN(v) ? NaN : y0 + (v - S.at(d0)) * a.w; } };
  }

  // 3) Last-four-years odds: every h-day move in the four years (one halving cycle) before asOf.
  function recentHistory(S, asOf, h, years = 4) {
    const start = Math.max(S.day0, asOf - Math.round(365.25 * years) - h);
    const rs = [];
    for (let d = start; d + h <= asOf; d++) { const a = S.at(d), b = S.at(d + h); if (!isNaN(a) && !isNaN(b)) rs.push(b - a); }
    rs.sort((p, q) => p - q);
    const y0 = S.at(asOf);
    const above = (x) => { // share of past moves that would end at or above log price x
      let lo = 0, hi = rs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (y0 + rs[m] < x) lo = m + 1; else hi = m; }
      return (rs.length - lo) / rs.length;
    };
    // share of past windows whose path went at or below / at or above x at any point
    const touch = (x) => {
      let dn = 0, up = 0, n = 0;
      for (let d = start; d + h <= asOf; d++) {
        const a = S.at(d); if (isNaN(a)) continue; let mn = Infinity, mx = -Infinity;
        for (let k = 1; k <= h; k++) { const v = S.at(d + k) - a; if (v < mn) mn = v; if (v > mx) mx = v; }
        n++; if (y0 + mn <= x) dn++; if (y0 + mx >= x) up++;
      }
      return { below: dn / n, above: up / n };
    };
    return { name: 'Last 4 years of moves', n: rs.length,
      at: { mid: y0 + quantile(rs, 0.5), lo: y0 + quantile(rs, 0.1), hi: y0 + quantile(rs, 0.9) },
      pUp: rs.filter((r) => r > 0).length / rs.length,
      q: (qq) => y0 + quantile(rs, qq), probAbove: above, touch };
  }

  // Blend: middle = average of the models' middles; range = average of the two probabilistic models' ranges around it.
  function blend(pl, ca, rh) {
    const mids = [pl.at.mid, rh.at.mid].concat(ca.at ? [ca.at.mid] : []);
    const mid = mids.reduce((s, v) => s + v, 0) / mids.length;
    const lo = mid - ((pl.at.mid - pl.at.lo) + (rh.at.mid - rh.at.lo)) / 2;
    const hi = mid + ((pl.at.hi - pl.at.mid) + (rh.at.hi - rh.at.mid)) / 2;
    return { name: 'Blend of all three', at: { mid, lo, hi } };
  }

  function forecast(S, asOf, h, damp = 0.6) {
    const pl = powerLaw(S, asOf, h), ca = cycleAnalog(S, asOf, h, damp), rh = recentHistory(S, asOf, h);
    return { asOf, h, y0: S.at(asOf), pl, ca, rh, bl: blend(pl, ca, rh) };
  }

  // Chance the price is at or above `price` (USD) on asOf + h days, by model.
  function odds(S, asOf, h, price, damp = 0.6) {
    const x = Math.log10(price);
    const pl = powerLaw(S, asOf, h), ca = cycleAnalog(S, asOf, h, damp), rh = recentHistory(S, asOf, h);
    const r = { pl: pl.probAbove(x), rh: rh.probAbove(x), ca: ca.at ? ca.probAbove(x) : null };
    const vals = [r.pl, r.rh].concat(r.ca == null ? [] : [r.ca]);
    r.bl = vals.reduce((a, v) => a + v, 0) / vals.length;
    r.touch = rh.touch(x);
    return r;
  }

  const api = { DAY, GENESIS, HALVINGS, dayOf, isoOf, quantile, makeSeries, cycleOf, powerLaw, cycleAnalog, recentHistory, blend, forecast, odds, normCdf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BTCM = api;
})(typeof self !== 'undefined' ? self : this);
