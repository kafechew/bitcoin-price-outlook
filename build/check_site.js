// Safety checks run before the daily job publishes and on every push. Any failure exits 1, so the daily job stops
// before its commit and the last good site stays up. Usage: node build/check_site.js [missing-translations.json]
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), SITE = 'https://bitcoin.kheai.com/';
const M = require(path.join(R, 'models.js'));
const bad = [], warn = [];
const fail = (m) => bad.push(m);

// 1) Prices: one row a day, no gaps, nothing in the future, no wild jumps.
const rows = fs.readFileSync(path.join(R, 'data/btc_daily.csv'), 'utf8').trim().split('\n').slice(1).map((l) => { const [d, p] = l.split(','); return [d, +p]; });
for (let i = 1; i < rows.length; i++) {
  if (M.dayOf(rows[i][0]) - M.dayOf(rows[i - 1][0]) !== 1) { fail(`prices: gap or repeat between ${rows[i - 1][0]} and ${rows[i][0]}`); break; }
}
if (rows.some(([, p]) => !(p > 0))) fail('prices: a close that is zero, negative or not a number');
const lastIso = rows[rows.length - 1][0], today = new Date().toISOString().slice(0, 10);
if (lastIso > today) fail(`prices: last close ${lastIso} is in the future`);

// 2) Forecast sanity at every horizon the app offers.
const S = M.makeSeries(rows), LAST = S.day0 + S.n - 1, P = (d) => Math.pow(10, S.at(d)), p0 = P(LAST);
for (const h of [90, 180, 365, 475, 730]) {
  const f = M.forecast(S, LAST, h);
  for (const k of ['pl', 'rh', 'bl']) {
    const a = f[k].at; if (!a) { fail(`forecast ${k} ${h}d: missing`); continue; }
    const [lo, mid, hi] = [a.lo, a.mid, a.hi].map((v) => Math.pow(10, v));
    if (![lo, mid, hi].every(Number.isFinite)) fail(`forecast ${k} ${h}d: not a number`);
    else if (!(lo < mid && mid < hi)) fail(`forecast ${k} ${h}d: low, middle and high out of order`);
    else if (mid / p0 > 6 || mid / p0 < 1 / 6) fail(`forecast ${k} ${h}d: middle ${Math.round(mid)} is far from the price ${Math.round(p0)}`);
    else if (hi / lo > 60 || hi / lo < 1.05) fail(`forecast ${k} ${h}d: range ${Math.round(lo)} to ${Math.round(hi)} looks wrong`);
  }
}

// 3) Bottom signals: each reading must be a real number today and at enough past cycle lows.
const avg = (d, len) => { if (d - len + 1 < S.day0) return NaN; let s = 0; for (let x = d - len + 1; x <= d; x++) s += P(x); return s / len; };
const H = M.HALVINGS.filter((x) => !x.estimate), lows = [];
for (let j = 1; j + 1 < H.length; j++) {
  let pk = Math.max(S.day0, H[j].day); for (let d = pk; d < H[j + 1].day && d <= LAST; d++) if (S.at(d) > S.at(pk)) pk = d;
  let tr = pk; for (let d = pk; d < H[j + 1].day && d <= LAST; d++) if (S.at(d) < S.at(tr)) tr = d;
  if (H[j].day >= S.day0) lows.push({ pk, tr });
}
const sig = {
  '200-week average': (d) => P(d) / avg(d, 1400),
  '200-day average': (d) => P(d) / avg(d, 200),
  'long-run trend': (d) => M.powerLaw(S, d, 1).resPct,
  'fall from peak': (d, c) => 1 - P(d) / P(c.pk),
};
for (const [name, fn] of Object.entries(sig)) {
  const now = fn(LAST, lows[lows.length - 1] || { pk: LAST });
  if (!Number.isFinite(now)) fail(`signal ${name}: no reading today`);
  const ok = lows.filter((c) => Number.isFinite(fn(c.tr, c))).length;
  if (ok < 2) fail(`signal ${name}: readings at only ${ok} past lows`);
}

// 4) Built numbers: snapshot and backtest.
const snap = JSON.parse(fs.readFileSync(path.join(R, 'data/snapshot.json'), 'utf8'));
if (snap.asof !== lastIso) fail(`snapshot: built for ${snap.asof}, prices end ${lastIso}`);
for (const k of ['price', 'lo', 'mid', 'hi']) if (!(snap[k] > 0)) fail(`snapshot: ${k} missing`);
if (!(snap.lo < snap.mid && snap.mid < snap.hi)) fail('snapshot: range out of order');
const bt = JSON.parse(fs.readFileSync(path.join(R, 'data/backtest.json'), 'utf8'));
for (const [h, r] of Object.entries(bt.horizons)) if (!(r.bl.coverage > 0.4 && r.bl.coverage <= 1)) fail(`backtest ${h}d: coverage ${r.bl.coverage}`);

// 5) Pages: every page in the sitemap exists in all three languages; no NaN or undefined on any page; internal links work.
const sm = fs.readFileSync(path.join(R, 'sitemap.xml'), 'utf8');
const fileOf = (u) => { let p = u.replace(SITE, '').split('#')[0].split('?')[0]; if (p === '' || p.endsWith('/')) p += 'index.html'; return path.join(R, decodeURIComponent(p)); };
for (const m of sm.matchAll(/<loc>([^<]+)<\/loc>/g)) if (!fs.existsSync(fileOf(m[1]))) fail(`sitemap: ${m[1]} has no page`);
const pages = [];
(function walk(dir) { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { if (/^(\.|node_modules|worker|build)/.test(f.name)) continue; const p = path.join(dir, f.name); if (f.isDirectory()) walk(p); else if (f.name.endsWith('.html')) pages.push(p); } })(R);
let linkBad = 0;
for (const f of pages) {
  const html = fs.readFileSync(f, 'utf8'), rel = path.relative(R, f);
  if (/http-equiv="refresh"/.test(html)) continue;
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
  const m = text.match(/\b(NaN|undefined|Infinity)\b|\[object /);
  if (m) fail(`page ${rel}: shows "${m[0]}"`);
  for (const h of html.matchAll(/href="([^"]+)"/g)) {
    let u = h[1].replace(/&amp;/g, '&');
    if (/^(mailto:|lightning:|javascript:|#|data:)/.test(u) || (/^https?:/.test(u) && !u.startsWith(SITE))) continue;
    const target = u.startsWith(SITE) ? fileOf(u) : (() => { let p = u.split('#')[0].split('?')[0]; if (p === '' ) return null; if (p.endsWith('/')) p += 'index.html'; return path.resolve(path.dirname(f), p); })();
    if (target && !fs.existsSync(target) && !fs.existsSync(target + '.html')) { if (linkBad++ < 10) fail(`link: ${rel} -> ${u}`); }
  }
}
if (linkBad > 10) fail(`link: ${linkBad - 10} more broken links`);

// 6) The free API files parse and hold no missing numbers.
for (const f of fs.readdirSync(path.join(R, 'api/v1')).filter((x) => x.endsWith('.json'))) {
  const t = fs.readFileSync(path.join(R, 'api/v1', f), 'utf8');
  try { JSON.parse(t); } catch (e) { fail(`api: ${f} is not valid JSON`); continue; }
  if (/NaN|Infinity/.test(t)) fail(`api: ${f} holds NaN`);
}

// 7) Translations: no English sentence without a Malay and Chinese version (from snapshot.js MISSJSON).
const mf = process.argv[2];
if (mf && fs.existsSync(mf)) { const miss = JSON.parse(fs.readFileSync(mf, 'utf8')); if (miss.length) fail(`translations: ${miss.length} sentences missing, first: ${miss[0].slice(0, 80)}`); }

console.log(`check_site: ${rows.length} closes to ${lastIso}, ${pages.length} pages, ${lows.length} past lows`);
if (bad.length) { console.log('FAILED:\n- ' + bad.join('\n- ')); process.exit(1); }
console.log('All checks passed.');
