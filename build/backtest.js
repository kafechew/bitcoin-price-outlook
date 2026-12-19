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
console.log(JSON.stringify(out, null, 1));
