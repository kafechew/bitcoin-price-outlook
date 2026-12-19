// Forecast diary: add this week's blend forecast (3 months and 1 year ahead) to data/diary.csv.
// Usage: node build/diary.js "$PWD/models.js" data/btc_daily.csv data/diary.csv
// Safe to run twice: a date already in the file is not added again.
const fs = require('fs'); const M = require(process.argv[2]);
const rows = fs.readFileSync(process.argv[3], 'utf8').trim().split('\n').slice(1).map((l) => { const [d, p] = l.split(','); return [d, +p]; });
const S = M.makeSeries(rows); const last = S.day0 + S.n - 1; const iso = rows[rows.length - 1][0];
const out = process.argv[4]; const head = 'made,close,h90_lo,h90_mid,h90_hi,h365_lo,h365_mid,h365_hi';
let txt = fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim() : head;
if (txt.split('\n').some((l) => l.startsWith(iso + ','))) { console.log('diary: ' + iso + ' already saved'); process.exit(0); }
const r = (v) => Math.round(Math.pow(10, v)); const a = M.forecast(S, last, 90).bl.at, b = M.forecast(S, last, 365).bl.at;
const line = [iso, Math.round(rows[rows.length - 1][1] * 100) / 100, r(a.lo), r(a.mid), r(a.hi), r(b.lo), r(b.mid), r(b.hi)].join(',');
fs.writeFileSync(out, txt + '\n' + line + '\n'); console.log('diary: added ' + line);
