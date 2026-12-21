// Turns the FRED downloads in data/us/ (see build/fred.sh) into one small monthly table, data/us.json, for the app's
// "Bitcoin and the US economy" section and its macro weather card. Called by build/snapshot.js; a missing file leaves
// that series empty, and with no files at all nothing is written and the app hides the section.
const fs = require('fs'), path = require('path');
module.exports = function us(R) {
  const dir = path.join(R, 'data/us');
  const read = (id) => { const f = path.join(dir, id + '.csv'); if (!fs.existsSync(f)) return null; const m = {}, n = {};
    for (const line of fs.readFileSync(f, 'utf8').trim().split('\n').slice(1)) { const [d, v] = line.split(','); const x = parseFloat(v); if (!d || isNaN(x)) continue; const k = d.slice(0, 7); m[k] = (m[k] || 0) + x; n[k] = (n[k] || 0) + 1; }
    for (const k in m) m[k] /= n[k]; return m; };   // monthly average (daily series become monthly)
  const S = { m2: read('M2SL'), ff: read('FEDFUNDS'), cpi: read('CPIAUCSL'), un: read('UNRATE'), usd: read('DTWEXBGS'), philly: read('GACDFSA066MSFRBPHI'), empire: read('GACDINA066MSFRBNY') };
  if (!Object.values(S).some(Boolean)) return null;
  const btc = {}; for (const line of fs.readFileSync(path.join(R, 'data/btc_daily.csv'), 'utf8').trim().split('\n').slice(1)) { const [d, v] = line.split(','); btc[d.slice(0, 7)] = +v; }   // last close of each month
  const months = Object.keys(btc).sort(), last = {};
  const col = (m, dp) => months.map((k) => (m && m[k] != null ? +m[k].toFixed(dp) : null));
  const out = { built: new Date().toISOString().slice(0, 10), months, btc: months.map((k) => +btc[k].toPrecision(6)),
    m2: col(S.m2, 1), ff: col(S.ff, 2), cpi: col(S.cpi, 3), un: col(S.un, 1), usd: col(S.usd, 2), philly: col(S.philly, 1), empire: col(S.empire, 1) };
  for (const k of Object.keys(S)) { const ks = S[k] ? Object.keys(S[k]).sort() : []; last[k] = ks.length ? ks[ks.length - 1] : null; }
  out.last = last;
  fs.writeFileSync(path.join(R, 'data/us.json'), JSON.stringify(out));
  return out;
};
