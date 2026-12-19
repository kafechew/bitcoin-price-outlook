// Walk-forward backtest: forecast from the 1st of every month, compare with what happened.
const fs = require('fs'); const M = require(process.argv[2]);
const rows = fs.readFileSync(process.argv[3], 'utf8').trim().split('\n').slice(1).map((l) => { const [d, p] = l.split(','); return [d, +p]; });
const S = M.makeSeries(rows); const last = S.day0 + S.n - 1;
const H = [30, 90, 180, 365, 730]; const out = { generated: rows[rows.length - 1][0], from: '2016-01-01', horizons: {} };
for (const h of H) {
  const st = {}; const keys = ['pl', 'ca', 'rh', 'bl', 'naive'];
  keys.forEach((k) => (st[k] = { n: 0, inBand: 0, absErr: [], dirOk: 0, below: 0, above: 0 }));
  const origins = [];
  for (let y = 2016; y <= 2026; y++) for (let m = 0; m < 12; m++) { const d = M.dayOf(`${y}-${String(m + 1).padStart(2, '0')}-01`); if (d + h <= last) origins.push(d); }
  for (const d of origins) {
    const f = M.forecast(S, d, h); const act = S.at(d + h); const y0 = f.y0;
    const add = (k, at) => { if (!at) return; const s = st[k]; s.n++; if (at.lo !== undefined && act >= at.lo && act <= at.hi) s.inBand++; if (act < at.lo) s.below++; if (act > at.hi) s.above++; s.absErr.push(Math.abs(act - at.mid)); if (Math.sign(act - y0) === Math.sign(at.mid - y0)) s.dirOk++; };
    add('pl', f.pl.at); add('ca', f.ca.at); add('rh', f.rh.at); add('bl', f.bl.at);
    add('naive', { mid: y0, lo: y0, hi: y0 });
  }
  out.horizons[h] = {};
  for (const k of keys) { const s = st[k]; const e = s.absErr.sort((a, b) => a - b); const med = M.quantile(e, 0.5);
    out.horizons[h][k] = { n: s.n, coverage: k === 'naive' ? null : +(s.inBand / s.n).toFixed(3), below: +(s.below / s.n).toFixed(3), above: +(s.above / s.n).toFixed(3),
      medianMissPct: +((Math.pow(10, med) - 1) * 100).toFixed(1), direction: k === 'naive' ? null : +(s.dirOk / s.n).toFixed(3) }; }
}
// Calibration of the target odds: targets at 0.5x, 0.75x, 1x, 1.5x and 2x the start price.
out.calibration = {};
for (const h of [90, 365]) {
  const bins = [[0, 0.2], [0.2, 0.4], [0.4, 0.6], [0.6, 0.8], [0.8, 1.01]].map(([a, b]) => ({ from: a, to: Math.min(b, 1), n: 0, said: 0, got: 0 }));
  for (let y = 2016; y <= 2026; y++) for (let m = 0; m < 12; m++) {
    const d = M.dayOf(`${y}-${String(m + 1).padStart(2, '0')}-01`); if (d + h > last) continue;
    const p0 = Math.pow(10, S.at(d));
    for (const mult of [0.5, 0.75, 1, 1.5, 2]) {
      const o = M.odds(S, d, h, p0 * mult), hit = S.at(d + h) >= Math.log10(p0 * mult) ? 1 : 0;
      const b = bins.find((x) => o.bl >= x.from && o.bl < (x.to === 1 ? 1.01 : x.to)); b.n++; b.said += o.bl; b.got += hit;
    }
  }
  out.calibration[h] = bins.filter((b) => b.n).map((b) => ({ from: b.from, to: b.to, n: b.n, said: +(b.said / b.n).toFixed(2), got: +(b.got / b.n).toFixed(2) }));
}
console.log(JSON.stringify(out, null, 1));
