// The page's script: charts, models, live data and tools. Loaded by index.html, ms/index.html and zh/index.html.
{
const $ = (i) => document.getElementById(i);
const NS = 'http://www.w3.org/2000/svg';
const M = window.BTCM;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Currency: prices are stored in US dollars; RM shows them at today's exchange rate.
const CUR = { code: 'USD', rate: 1, sym: '$' };
const CURS = { USD: { sym: '$', lab: 'US$', name: 'US dollars' }, MYR: { sym: 'RM', lab: 'RM', name: 'ringgit' }, SGD: { sym: 'S$', lab: 'S$', name: 'Singapore dollars' }, IDR: { sym: 'Rp', lab: 'Rp', name: 'rupiah' }, THB: { sym: '\u0e3f', lab: '\u0e3f', name: 'baht' }, PHP: { sym: '\u20b1', lab: '\u20b1', name: 'pesos' } };
const OTHER = ['SGD', 'IDR', 'THB', 'PHP'];
let FX = { rate: 4.186, date: '2026-12-18', src: 'stored rate (ECB via Frankfurter)', rates: { MYR: 4.186, SGD: 1.3017, IDR: 18420, THB: 34.2, PHP: 64.144 } };
const rateOf = (c) => c === 'USD' ? 1 : c === 'MYR' ? FX.rate : FX.rates[c];
const curLab = () => CURS[CUR.code].lab;
const money = (u) => { const v = u * CUR.rate; return CUR.sym + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v >= 1 ? v.toFixed(2) : v.toPrecision(2)); };
const pct = (v) => { const r = Math.round(v * 100); return r === 0 ? '0%' : (r > 0 ? '+' : '−') + Math.abs(r) + '%'; };
const fmtDate = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const MODELS = { bl: 'Blend of all three', pl: 'Power-law trend', ca: 'Halving-cycle analog', rh: 'Last 4 years of moves' };
const SHORT = { bl: 'Blend', pl: 'Power-law', ca: 'Cycle analog', rh: 'Last 4 years' };
const ROOT = document.documentElement.dataset.root || '', PAGELANG = document.documentElement.dataset.pagelang || 'en', SNAP = /\d/.test(document.getElementById('answer').textContent);
const CANPAGES = !/claude\.(ai|site)|claudeusercontent/.test(location.hostname) && location.protocol !== 'file:';
// Malay and Chinese have their own pages; an old link with -ms or -zh, or a saved choice, goes there.
(() => { if (PAGELANG !== 'en' || !CANPAGES) return; const m = /-(ms|zh)(?=-|$)/.exec(location.hash || ''); let l = m ? m[1] : null; if (!l && !/^#v-/.test(location.hash || '')) { try { const v = localStorage.getItem('btc-lang'); if (v === 'ms' || v === 'zh') l = v; } catch (e) {} } if (l) location.replace((ROOT || './') + l + '/' + (location.hash || '').replace(/-(ms|zh)(?=-|$)/, '')); })();
let S, LAST, CLOSE, LIVE = null, EVENTS = [], BT = null, evAll = false;
const st = { h: '365', m: 'bl', z: '2020', asOf: 0, damp: 0.6 };

function el(name, attrs, parent, text) {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
function horizon() { return st.h === 'next' ? Math.max(30, M.HALVINGS[5].day - st.asOf) : +st.h; }
function niceTicks(lo, hi) { // log10 values -> ticks at 1,2,5 x 10^n
  const out = [];
  for (let e = Math.floor(lo) - 1; e <= Math.ceil(hi); e++) for (const m of [1, 2, 5]) { const v = e + Math.log10(m); if (v >= lo && v <= hi) out.push(v); }
  return out.length > 9 ? out.filter((v) => Math.abs(v - Math.round(v)) < 1e-9) : out;
}
function tickLabel(v) { const c = CUR.sym, p = Number(Math.pow(10, v).toPrecision(3)); return p >= 1e12 ? c + +(p / 1e12).toPrecision(3) + 'T' : p >= 1e9 ? c + +(p / 1e9).toPrecision(3) + 'B' : p >= 1e6 ? c + +(p / 1e6).toPrecision(3) + 'M' : p >= 1e3 ? c + +(p / 1e3).toPrecision(3) + 'k' : p >= 1 ? c + Math.round(p) : c + +p.toPrecision(1); }

// model output at k days ahead, as {mid, lo, hi} in log10
function modelAt(k) {
  const pl = M.powerLaw(S, st.asOf, k).at;
  const rh = M.recentHistory(S, st.asOf, k).at;
  const caR = M.cycleAnalog(S, st.asOf, k, st.damp);
  const ca = caR.at;
  if (st.m === 'pl') return pl;
  if (st.m === 'rh') return rh;
  if (st.m === 'ca') return ca;
  return M.blend({ at: pl }, { at: ca }, { at: rh }).at;
}

function drawMain() {
  const svg = $('main'); svg.replaceChildren();
  const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const h = horizon(), end = st.asOf + h;
  const [b0, b1] = baseView(); let d0 = b0, d1 = b1;
  if (ZOOM) { const span = Math.min(Math.max(30, ZOOM[1] - ZOOM[0]), b1 - S.day0); d0 = Math.max(S.day0, Math.min(ZOOM[0], b1 - span)); d1 = d0 + span; ZOOM = [d0, d1]; }
  MG = { L: 52, R: 14, W, d0, d1 };
  $('zreset').hidden = !ZOOM; $('zout').disabled = !ZOOM;
  const pl = M.powerLaw(S, st.asOf, h);
  const steps = 48, fan = [];
  for (let i = 0; i <= steps; i++) { const k = Math.max(1, Math.round(h * i / steps)); const a = modelAt(k); if (a) fan.push([st.asOf + k, a]); }
  let lo = Infinity, hi = -Infinity;
  for (let d = Math.max(d0, S.day0); d <= Math.min(d1, LAST); d++) { const y = S.at(d); if (!isNaN(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } }
  fan.forEach(([d, a]) => { if (d < d0 || d > d1) return; lo = Math.min(lo, a.lo); hi = Math.max(hi, a.hi); });
  if (!isFinite(lo)) { lo = S.at(LAST) - 0.3; hi = S.at(LAST) + 0.3; }
  lo -= 0.08; hi += 0.08;
  const L = 52, R = 14, T = 26, B = 28;
  const x = (d) => L + (d - d0) / (d1 - d0) * (W - L - R);
  const y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
  // grid
  const g = el('g', {}, svg);
  const off = Math.log10(CUR.rate);
  niceTicks(lo + off, hi + off).forEach((v) => { const yy = y(v - off); el('line', { x1: L, x2: W - R, y1: yy, y2: yy, stroke: 'var(--line)' }, g); el('text', { x: L - 6, y: yy + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)' }, g, tickLabel(v)); });
  const y0Year = new Date(M.GENESIS + d0 * M.DAY).getUTCFullYear(), y1Year = new Date(M.GENESIS + d1 * M.DAY).getUTCFullYear();
  const every = Math.max(1, Math.ceil((y1Year - y0Year) / (W / 70)));
  for (let yr = y0Year + 1; yr <= y1Year; yr++) { if ((yr - y0Year) % every) continue; const d = M.dayOf(yr + '-01-01'); if (d < d0 || d > d1) continue; el('text', { x: x(d), y: H - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)' }, g, yr); el('line', { x1: x(d), x2: x(d), y1: H - B, y2: H - B + 4, stroke: 'var(--mute)' }, g); }
  // power-law usual band and trend line
  let top = '', bot = '', tl = '';
  for (let d = Math.max(d0, 600); d <= d1; d += Math.max(1, Math.round((d1 - d0) / 300))) {
    const t = pl.trend(d);
    top += `${x(d)},${y(t + pl.resQ.q95)} `; bot = `${x(d)},${y(t + pl.resQ.q05)} ` + bot; tl += `${x(d)},${y(t)} `;
  }
  el('polygon', { points: top + bot, fill: 'var(--trend)' }, svg);
  el('polyline', { points: tl, fill: 'none', stroke: 'var(--mute)', 'stroke-dasharray': '4 4', 'stroke-width': 1 }, svg);
  // halvings
  M.HALVINGS.slice(1).forEach((hv) => { if (hv.day < d0 || hv.day > d1) return; const hx = x(hv.day); el('line', { x1: hx, x2: hx, y1: T - 6, y2: H - B, stroke: 'var(--acc2)', 'stroke-width': 1, 'stroke-dasharray': hv.estimate ? '2 4' : '' }, svg); el('text', { x: hx + 4, y: T - 10, 'font-size': 12, fill: 'var(--acc2)', 'font-weight': 600 }, svg, hv.label.replace(' (estimate)', ' (est.)')); });
  // price before asOf, and what happened after
  const line = (a, b) => { a = Math.max(a, d0 - 2); b = Math.min(b, d1 + 2); if (b <= a) return ''; let p = ''; const stp = Math.max(1, Math.floor((b - a) / (W * 1.5))); for (let d = a; d <= b; d += stp) { const v = S.at(d); if (!isNaN(v)) p += `${x(d)},${y(v)} `; } const v = S.at(b); if (!isNaN(v)) p += `${x(b)},${y(v)}`; return p; };
  // fan
  if (fan.length) {
    const startY = S.at(st.asOf);
    const up = [`${x(st.asOf)},${y(startY)}`].concat(fan.map(([d, a]) => `${x(d)},${y(a.hi)}`));
    const dn = fan.map(([d, a]) => `${x(d)},${y(a.lo)}`).reverse();
    el('polygon', { points: up.concat(dn).join(' '), fill: 'var(--band)' }, svg);
    if (st.m === 'ca') {
      const ca = M.cycleAnalog(S, st.asOf, h, st.damp);
      ca.analogs.forEach((a) => { let p = ''; for (let i = 0; i <= steps; i++) { const k = Math.round(h * i / steps); const v = ca.pathOf(a, k); if (!isNaN(v)) p += `${x(st.asOf + k)},${y(v)} `; } el('polyline', { points: p, fill: 'none', stroke: 'var(--acc)', 'stroke-width': 1, opacity: 0.55 }, svg); });
    }
  }
  if (st.asOf < LAST) el('polyline', { points: line(st.asOf, LAST), fill: 'none', stroke: 'var(--mute)', 'stroke-width': 1.5 }, svg);
  el('polyline', { points: line(Math.max(d0, S.day0), st.asOf), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.6 }, svg);
  if (fan.length) el('polyline', { points: [`${x(st.asOf)},${y(S.at(st.asOf))}`].concat(fan.map(([d, a]) => `${x(d)},${y(a.mid)}`)).join(' '), fill: 'none', stroke: 'var(--acc)', 'stroke-width': 2.5 }, svg);
  // events
  const eg = el('g', {}, svg);
  EVENTS.forEach((e) => { const d = M.dayOf(e.date); if (d < d0 || d > LAST || d > d1) return; const v = S.at(d); const big = W < 600; el('circle', { cx: x(d), cy: y(v), r: big ? 6 : 4.5, fill: e.m30 == null ? 'var(--mute)' : e.m30 >= 0 ? 'var(--up)' : 'var(--dn)', stroke: 'var(--bg)', 'stroke-width': 1.5, 'pointer-events': 'none' }, eg); const hit = el('circle', { cx: x(d), cy: y(v), r: big ? 14 : 9, fill: 'transparent' }, eg); hit.dataset.ev = e.i; });
  // start marker and end label
  el('circle', { cx: x(st.asOf), cy: y(S.at(st.asOf)), r: 5, fill: 'var(--acc)', stroke: 'var(--bg)', 'stroke-width': 2 }, svg);
  if (fan.length && fan[fan.length - 1][0] <= d1) { const [d, a] = fan[fan.length - 1]; const tx = Math.min(x(d), W - R - 4); el('text', { x: tx, y: y(a.mid) - 8, 'text-anchor': 'end', 'font-size': 13, 'font-weight': 700, fill: 'var(--acc2)' }, svg, money(Math.pow(10, a.mid))); }
  // keep the zoomed drawing inside the plot
  const cp = el('clipPath', { id: 'mclip' }, el('defs', {}, svg)); el('rect', { x: L, y: 0, width: W - L - R, height: H - B }, cp);
  for (const n of svg.children) if (/^(polygon|polyline|circle)$/.test(n.tagName)) n.setAttribute('clip-path', 'url(#mclip)');
  // hover
  const cross = el('line', { y1: T, y2: H - B, stroke: 'var(--mute)', 'stroke-width': 1, visibility: 'hidden' }, svg);
  const tip = $('tip');
  svg.onpointermove = (ev) => {
    const r = svg.getBoundingClientRect(), px = ev.clientX - r.left;
    const tgt = ev.target.dataset && ev.target.dataset.ev;
    let html;
    if (tgt != null) { const e = EVENTS[+tgt]; html = `<b>${esc(fmtDate(e.date))}: ${esc(e.title)}</b><br>${money(e.p0)}${e.m30 != null ? ` · 30 days later ${pct(e.m30)}` : ''}`; }
    else {
      const d = Math.round(d0 + (px - L) / (W - L - R) * (d1 - d0));
      if (d < Math.max(d0, S.day0) || d > d1) { tip.style.display = 'none'; cross.setAttribute('visibility', 'hidden'); return; }
      cross.setAttribute('x1', x(d)); cross.setAttribute('x2', x(d)); cross.setAttribute('visibility', 'visible');
      const v = S.at(d);
      html = `<b>${esc(fmtDate(M.isoOf(d)))}</b>`;
      if (!isNaN(v)) html += `<br>Price ${money(Math.pow(10, v))}${d > CLOSE ? (d === LAST && LIVE ? ' (live)' : ' (estimated)') : ''}`;
      if (d > st.asOf && d <= end) { const a = modelAt(d - st.asOf); if (a) html += `<br>Forecast ${money(Math.pow(10, a.lo))} – ${money(Math.pow(10, a.hi))}<br>Middle ${money(Math.pow(10, a.mid))}`; }
      html += `<br>Trend ${money(Math.pow(10, pl.trend(d)))}`;
    }
    tip.innerHTML = html; tip.style.display = 'block';
    const tw = tip.offsetWidth; tip.style.left = Math.min(Math.max(0, px + 12), r.width - tw) + 'px'; tip.style.top = Math.max(0, ev.clientY - r.top - 60) + 'px';
  };
  svg.onpointerleave = () => { tip.style.display = 'none'; cross.setAttribute('visibility', 'hidden'); };
  svg.onpointerdown = svg.onpointermove;
}

// ----- My stack: buys noted on this device only -----
const SKS = 'btc-stack', nfx = (v, d) => v.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
const fmtC = (v, c) => CURS[c].sym + (v >= 100 ? Math.round(v).toLocaleString('en-US') : nfx(v, 2));
function stkLoad() { try { const a = JSON.parse(localStorage.getItem(SKS) || '[]'); return Array.isArray(a) ? a.filter((b) => b && /^\d{4}-\d{2}-\d{2}$/.test(b.d) && b.btc > 0 && b.btc < 21e6 && b.paid >= 0 && CURS[b.c]) : []; } catch (e) { return []; } }
function stkSave(a) { try { localStorage.setItem(SKS, JSON.stringify(a)); return true; } catch (e) { return false; } }
const fxOn = (c, iso) => c === 'USD' ? 1 : c === 'MYR' && RMI && RMI.fx ? (RMI.fx[iso.slice(0, 7)] || FX.rate) : rateOf(c);
const toUsdNow = (b) => b.paid / rateOf(b.c);
let FC1 = null;
function fc1() { if (!FC1 || FC1.last !== LAST) FC1 = { last: LAST, at: M.forecast(S, LAST, 365, st.damp).bl.at }; return FC1.at; }
function stkAdd() {
  const d = $('sdate').value, paidV = $('spaid').value, btcV = $('sbtc').value, paid = +paidV, bIn = +btcV;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || M.dayOf(d) < S.day0 || M.dayOf(d) > LAST) { $('smsg').textContent = `Pick a date between 18 Jul 2010 and ${fmtDate(M.isoOf(LAST))}.`; return; }
  if (!(paid > 0) && !(bIn > 0)) { $('smsg').textContent = 'Type what you paid, the bitcoin you got, or both.'; return; }
  if ((paidV !== '' && !(paid >= 0)) || (btcV !== '' && !(bIn >= 0))) { $('smsg').textContent = 'Use positive numbers only.'; return; }
  const pUsd = Math.pow(10, S.at(M.dayOf(d))), fx = fxOn(CUR.code, d);
  const btc = bIn > 0 ? bIn : paid / fx / pUsd, cost = paid > 0 ? paid : bIn * pUsd * fx;
  const a = stkLoad(); if (a.length >= 500) { $('smsg').textContent = 'The list is full at 500 buys.'; return; }
  a.push({ d, paid: Math.round(cost * 100) / 100, c: CUR.code, btc: Math.round(btc * 1e8) / 1e8 });
  if (!stkSave(a)) { $('smsg').textContent = 'This browser won\u2019t let the page save it.'; return; }
  $('spaid').value = ''; $('sbtc').value = ''; $('smsg').textContent = `Added ${nfx(btc, 8)} BTC bought on ${fmtDate(d)}.`; tk('stack-add'); drawStack();
}
let stkClear = 0;
function drawStack() {
  const box = $('sbox'), a = stkLoad().sort((x, y) => x.d < y.d ? -1 : 1);
  if (!$('sdate').value) $('sdate').value = M.isoOf(Math.min(LAST, M.dayOf(new Date().toISOString().slice(0, 10))));
  $('sdate').max = M.isoOf(LAST);
  if (!a.length) { box.innerHTML = '<p class="note">Nothing noted yet. Add a buy above to see its value.</p>'; return; }
  const P = Math.pow(10, S.at(LAST)), btc = a.reduce((t, b) => t + b.btc, 0), paid = a.reduce((t, b) => t + toUsdNow(b), 0), worth = btc * P, f = fc1();
  const mixed = a.some((b) => b.c !== a[0].c);
  box.innerHTML = `<div class="kpis">${[[money(worth), `worth now, ${nfx(btc, 8)} BTC (${Math.round(btc * 1e8).toLocaleString('en-US')} sats)`], [money(paid), `paid in ${a.length} buy${a.length > 1 ? 's' : ''}`], [paid > 0 ? pct(worth / paid - 1) : '\u2013', `gain or loss; average price ${money(paid / btc)} per bitcoin`], [`${money(btc * Math.pow(10, f.lo))} to ${money(btc * Math.pow(10, f.hi))}`, `in a year if the price lands in the forecast's 80% range; middle ${money(btc * Math.pow(10, f.mid))}`]].map(([b, t]) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join('')}</div>`
    + `<table class="stk"><thead><tr><th>Date</th><th>Paid</th><th>Bitcoin</th><th>Worth now</th><th></th></tr></thead><tbody>${a.map((b, i) => `<tr><td>${esc(fmtDate(b.d))}</td><td data-noi18n>${esc(fmtC(b.paid, b.c))}</td><td data-noi18n>${esc(nfx(b.btc, 8))}</td><td>${esc(money(b.btc * P))}</td><td><button type="button" data-del="${i}" aria-label="Remove the buy of ${esc(fmtDate(b.d))}">Remove</button></td></tr>`).join('')}</tbody></table>`
    + `<button type="button" id="sclear">${stkClear ? 'Tap again to remove every buy' : 'Remove every buy'}</button>`
    + `<p class="note">Worth uses today's price${LIVE ? ` (live from ${esc(LIVE.src)})` : ''}. Where you left the bitcoin blank, it is worked out from that day's close and ignores fees.${mixed ? ' Buys in other currencies are turned into today\u2019s currency at today\u2019s rate.' : ''} The forecast range is the blend model's, not a promise.</p>`;
  box.querySelectorAll('button[data-del]').forEach((btn) => { btn.onclick = () => { const list = stkLoad().sort((x, y) => x.d < y.d ? -1 : 1); list.splice(+btn.dataset.del, 1); stkSave(list); $('smsg').textContent = 'Removed.'; drawStack(); }; });
  $('sclear').onclick = () => { if (!stkClear) { stkClear = 1; setTimeout(() => { stkClear = 0; }, 5000); drawStack(); return; } stkClear = 0; stkSave([]); $('smsg').textContent = 'Every buy removed from this device.'; drawStack(); };
}

// ----- Goal planner: an illustration of the sums, not advice -----
let GFC = null;
function gAt(k) { if (!GFC || GFC.last !== LAST || GFC.damp !== st.damp) GFC = { last: LAST, damp: st.damp, m: {} }; if (k <= 0) { const y = S.at(LAST); return { lo: y, mid: y, hi: y }; } return GFC.m[k] || (GFC.m[k] = M.forecast(S, LAST, k, st.damp).bl.at); }
function drawGoal() {
  const gby = $('gby'), minD = LAST + 31, maxD = LAST + 730;
  gby.min = M.isoOf(minD); gby.max = M.isoOf(maxD);
  if (!gby.value) { const hv = M.HALVINGS[5].day; gby.value = M.isoOf(hv > minD && hv < maxD ? hv : LAST + 365); }
  const goal = +$('ggoal').value, have = +$('ghave').value || 0, by = gby.value;
  if (!(goal > 0) || goal > 21e6) { $('gk').innerHTML = ''; $('gnote').textContent = 'Type a goal in bitcoin, such as 0.01.'; return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(by) || M.dayOf(by) < minD || M.dayOf(by) > maxD) { $('gk').innerHTML = ''; $('gnote').textContent = `Pick a date between ${fmtDate(M.isoOf(minD))} and ${fmtDate(M.isoOf(maxD))}; the forecast doesn't reach further than two years.`; return; }
  const need = goal - have;
  if (!(need > 0)) { $('gk').innerHTML = ''; $('gnote').textContent = 'You already have that much, so there is nothing left to plan.'; return; }
  const n = Math.max(1, Math.floor((M.dayOf(by) - LAST) / 30.44) + 1), inv = { lo: 0, mid: 0, hi: 0 };
  for (let i = 0; i < n; i++) { const a = gAt(Math.round(i * 30.44)); for (const k of ['lo', 'mid', 'hi']) inv[k] += Math.pow(10, -a[k]); }
  const m = { lo: need / inv.lo, mid: need / inv.mid, hi: need / inv.hi }, lump = need * Math.pow(10, S.at(LAST));
  $('gk').innerHTML = [[money(m.lo), 'a month if prices tracked the low end of the range'], [money(m.mid), 'a month if prices tracked the middle'], [money(m.hi), 'a month if prices tracked the high end'], [money(lump), `all at once at today's price, for ${nfx(need, need < 0.01 ? 5 : 3)} BTC`]].map(([b, t]) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join('');
  $('gnote').textContent = `${n} monthly buys from today to ${fmtDate(by)}, the first at today's price. Lower prices mean less money for the same bitcoin, so the low end needs the least. Each path is a smooth line through the model's range; real prices swing far more, so the real figure could land outside all three.`;
}

// a section named in the address, as from an app shortcut or a link such as /#quiz
function secGo(id) { for (const [t, list] of Object.entries(TOC)) if (list.some(([i]) => i === id)) { setTab(t, true); const e2 = document.getElementById(id); if (e2) setTimeout(() => e2.scrollIntoView({ block: 'start' }), 50); return; } }
// say so when the page is showing saved prices because there is no connection
function offlineNote() { const n = $('offnote'); if (!n) return; n.hidden = navigator.onLine !== false; n.textContent = `You\u2019re offline, so this shows the prices saved on this device, to ${fmtDate(M.isoOf(CLOSE))}. Live prices and network data come back when you reconnect.`; }

// ----- Big screen for a TV or spare monitor -----
let BIG = null;
const wantBig = location.hash === '#big', wantSec = /^#[a-z]+$/.test(location.hash) && location.hash !== '#big' ? location.hash.slice(1) : null;
function bigOpen() {
  if (!S || BIG) return; tk('big-screen'); const b = $('big'); b.hidden = false; document.body.classList.add('noscroll');
  try { if (b.requestFullscreen && !document.fullscreenElement) b.requestFullscreen().catch(() => {}); } catch (e) {}
  startNet();
  BIG = { t1: setInterval(bigTick, 1000), t2: setInterval(bigPrice, 60000), lock: null, back: document.activeElement };
  bigLock(); bigTick(); $('bigclose').focus();
}
async function bigLock() { try { if (BIG && navigator.wakeLock && !document.hidden) BIG.lock = await navigator.wakeLock.request('screen'); } catch (e) {} }
function bigClose() {
  if (!BIG) return; clearInterval(BIG.t1); clearInterval(BIG.t2); try { if (BIG.lock) BIG.lock.release(); } catch (e) {}
  const back = BIG.back; BIG = null; $('big').hidden = true; document.body.classList.remove('noscroll');
  try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {}
  if (back && back.focus) back.focus();
}
async function bigPrice() { if (document.hidden) return; const live = await livePrice(); if (live && ROWS) applyLive(live, null); }
function bigTick() {
  if (!BIG || !S) return;
  const P = Math.pow(10, S.at(LAST)), Pc = Math.pow(10, S.at(CLOSE)), ch = P / Pc - 1;
  $('bigprice').textContent = money(P);
  $('bigchg').textContent = LAST > CLOSE ? `${ch >= 0 ? '+' : '\u2212'}${Math.abs(ch * 100).toFixed(1)}% since the ${fmtDate(M.isoOf(CLOSE))} close` : `Close on ${fmtDate(M.isoOf(CLOSE))}`;
  const t = tipNow(), left = HALF_BLOCK - t.h, per = NET.ok && NET.diff && NET.diff.timeAvg ? NET.diff.timeAvg : 600000, at = t.ts + left * per, sec = Math.max(0, (at - Date.now()) / 1000), p2 = (v) => String(v).padStart(2, '0');
  $('bighalv').textContent = `${Math.floor(sec / 86400)} days ${p2(Math.floor(sec % 86400 / 3600))}:${p2(Math.floor(sec % 3600 / 60))}:${p2(Math.floor(sec % 60))}`;
  $('bighalvs').textContent = `${left.toLocaleString('en-US')} blocks to go, around ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  if (NET.ok && NET.blocks[0]) { $('bigblock').textContent = NET.tip.toLocaleString('en-US'); $('bigblockago').textContent = `found ${mmss(Date.now() / 1000 - NET.blocks[0].timestamp)} ago`; }
  else { $('bigblock').textContent = `about ${t.h.toLocaleString('en-US')}`; $('bigblockago').textContent = 'estimate; live network data not reached'; }
  const f = fc1(); $('bigout').textContent = money(Math.pow(10, f.mid)); $('bigrange').textContent = `80% range ${money(Math.pow(10, f.lo))} to ${money(Math.pow(10, f.hi))}`;
  const unit = { IDR: 1000, THB: 10, PHP: 10 }[CUR.code] || 1;
  $('bigsatl').textContent = `Sats for ${curLab()}${unit.toLocaleString('en-US')}`; $('bigsat').textContent = Math.round(unit / CUR.rate / P * 1e8).toLocaleString('en-US'); $('bigsats').textContent = 'a sat is a hundred-millionth of a bitcoin';
  $('bigclock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  $('bigsrc').textContent = LIVE ? `Price live from ${LIVE.src}, checked every minute` : 'Price from the last daily close';
}

// ----- Zoom on the main chart -----
let ZOOM = null, MG = null, zRaf = 0;
function baseView() {
  const h = horizon(), end = st.asOf + h;
  const startIso = { all: '2010-07-18', 2016: '2016-01-01', 2020: '2020-01-01' }[st.z];
  const d0 = startIso ? M.dayOf(startIso) : LAST - (st.z === '1y' ? 365 : 3 * 365);
  return [d0, Math.max(LAST, end) + Math.round((Math.max(LAST, end) - d0) * 0.02)];
}
function zoomTo(a, b) { ZOOM = a == null ? null : [a, b]; if (!zRaf) zRaf = requestAnimationFrame(() => { zRaf = 0; drawMain(); }); }
function zoomBy(f, mid) { const [a, b] = ZOOM || [MG.d0, MG.d1], c = mid == null ? b : mid, span = (b - a) * f; const [b0, b1] = baseView(); if (span >= b1 - S.day0 || (f > 1 && !ZOOM && span >= b1 - b0)) return zoomTo(null); zoomTo(c - (c - a) * f, c - (c - a) * f + span); }
function zoomInit() {
  const svg = $('main'), pts = new Map(); let drag = null, pinch = null, pan = null, sel = null;
  const dayAt = (cx) => { const r = svg.getBoundingClientRect(); return MG.d0 + (cx - r.left - MG.L) / (r.width - MG.L - MG.R) * (MG.d1 - MG.d0); };
  svg.addEventListener('pointerdown', (e) => {
    if (!MG) return; pts.set(e.pointerId, e.clientX);
    if (e.pointerType === 'mouse') { if (e.button === 0) drag = { x0: e.clientX, x1: e.clientX }; return; }
    if (pts.size === 2) { const [p1, p2] = [...pts.values()]; pinch = { dist: Math.max(20, Math.abs(p1 - p2)), mid: dayAt((p1 + p2) / 2), view: [MG.d0, MG.d1] }; pan = null; }
    else if (pts.size === 1 && ZOOM) pan = { x0: e.clientX, view: [MG.d0, MG.d1] };
  });
  svg.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e.clientX);
    if (drag) { drag.x1 = e.clientX; const r = svg.getBoundingClientRect(), a = Math.min(drag.x0, drag.x1) - r.left, w = Math.abs(drag.x1 - drag.x0); if (w > 6) { if (!sel || !sel.isConnected) sel = el('rect', { y: 20, fill: 'var(--band)', stroke: 'var(--acc)', 'pointer-events': 'none' }, svg); sel.setAttribute('x', a); sel.setAttribute('width', w); sel.setAttribute('height', r.height - 46); } }
    else if (pinch && pts.size === 2) { const [p1, p2] = [...pts.values()], f = pinch.dist / Math.max(20, Math.abs(p1 - p2)), [a, b] = pinch.view, span = (b - a) * f; const [b0, b1] = baseView(); if (span >= b1 - b0 && f > 1) zoomTo(null); else zoomTo(pinch.mid - (pinch.mid - a) * f, pinch.mid - (pinch.mid - a) * f + span); }
    else if (pan) { const r = svg.getBoundingClientRect(), dd = (e.clientX - pan.x0) / (r.width - MG.L - MG.R) * (pan.view[1] - pan.view[0]); zoomTo(pan.view[0] - dd, pan.view[1] - dd); }
  });
  const end = (e) => {
    pts.delete(e.pointerId);
    if (drag) { const w = Math.abs(drag.x1 - drag.x0); if (w > 12 && e.type === 'pointerup') { const a = dayAt(Math.min(drag.x0, drag.x1)), b = dayAt(Math.max(drag.x0, drag.x1)); tk('chart-zoom'); zoomTo(a, b); } drag = null; if (sel) sel.remove(); sel = null; }
    if (pts.size < 2) { if (pinch) tk('chart-zoom'); pinch = null; }
    if (!pts.size) pan = null;
  };
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) svg.addEventListener(t, end);
  let lastTap = 0, downX = 0;
  svg.addEventListener('pointerdown', (e) => { downX = e.clientX; });
  svg.addEventListener('dblclick', () => zoomTo(null));
  svg.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' || Math.abs(e.clientX - downX) > 10) return; const t = Date.now(); if (t - lastTap < 320 && ZOOM) zoomTo(null); lastTap = t; });
  svg.addEventListener('keydown', (e) => { if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomBy(0.5); } else if (e.key === '-') { e.preventDefault(); zoomBy(2); } else if (e.key === '0') zoomTo(null); });
  $('zin').addEventListener('click', () => { tk('chart-zoom'); zoomBy(0.5); });
  $('zout').addEventListener('click', () => zoomBy(2));
  $('zreset').addEventListener('click', () => zoomTo(null));
}

function drawTable() {
  const h = horizon(), f = M.forecast(S, st.asOf, h, st.damp), end = st.asOf + h, past = end <= CLOSE;
  const act = past ? S.at(end) : NaN, P = (v) => Math.pow(10, v), y0 = f.y0;
  const rows = [['bl', f.bl.at], ['pl', f.pl.at], ['ca', f.ca.at], ['rh', f.rh.at]];
  let html = `<thead><tr><th>Model</th><th>Low</th><th>Middle</th><th>High</th><th class="wide">vs start</th>${past ? '<th>Real</th>' : ''}</tr></thead><tbody>`;
  rows.forEach(([k, a]) => {
    if (!a) { html += `<tr${k === st.m ? ' class="hl"' : ''}><td>${SHORT[k]}</td><td colspan="${past ? 5 : 4}" class="l">No earlier cycle reaches this far yet</td></tr>`; return; }
    const ch = P(a.mid - y0) - 1, inside = act >= a.lo && act <= a.hi;
    html += `<tr${k === st.m ? ' class="hl"' : ''}><td>${SHORT[k]}</td><td>${money(P(a.lo))}</td><td>${money(P(a.mid))}</td><td>${money(P(a.hi))}</td><td class="wide ${ch >= 0 ? 'up' : 'dn'}">${pct(ch)}</td>${past ? `<td class="${inside ? 'up' : 'dn'}">${money(P(act))}<br><small>${inside ? 'in range' : act > a.hi ? 'above' : 'below'}</small></td>` : ''}</tr>`;
  });
  $('fc').innerHTML = html + '</tbody>';
  const endIso = M.isoOf(end), start = fmtDate(M.isoOf(st.asOf));
  let v = `From ${money(P(y0))} on ${start}, the blend's middle for ${fmtDate(endIso)} is ${money(P(f.bl.at.mid))}, with an 80% range of ${money(P(f.bl.at.lo))} to ${money(P(f.bl.at.hi))}. In the four years before ${start}, bitcoin was higher ${h} days later ${Math.round(f.rh.pUp * 100)}% of the time.`;
  if (past) v += ` It was really ${money(P(act))}.`;
  if (f.ca.analogs.length) v += ` Cycle analogs used: ${f.ca.analogs.map((a) => `${a.label} cycle ${pct(Math.pow(10, a.raw) - 1)} (shrunk to ${pct(Math.pow(10, a.r) - 1)})`).join(', ')}. They set the analog's middle; its range is the spread of the last four years of moves around that middle.`;
  $('verdict').textContent = v;
}

function drawCycles() {
  const svg = $('cyc'); svg.replaceChildren();
  const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const maxT = 1460, L = 46, R = 70, T = 14, B = 30;
  const cyc = [1, 2, 3, 4].map((k) => { const hd = M.HALVINGS[k].day, base = S.at(hd), pts = []; for (let t = 0; t <= maxT; t += 3) { const v = S.at(hd + t); if (!isNaN(v) && hd + t <= LAST) pts.push([t, v - base]); } return { k, pts }; });
  let lo = 0, hi = 0; cyc.forEach((c) => c.pts.forEach(([, v]) => { lo = Math.min(lo, v); hi = Math.max(hi, v); }));
  lo -= 0.1; hi += 0.1;
  const x = (t) => L + t / maxT * (W - L - R), y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
  for (let e = Math.ceil(lo); e <= Math.floor(hi); e++) { el('line', { x1: L, x2: W - R, y1: y(e), y2: y(e), stroke: e === 0 ? 'var(--mute)' : 'var(--line)' }, svg); el('text', { x: L - 6, y: y(e) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)' }, svg, e >= 0 ? Math.pow(10, e) + 'x' : Math.pow(10, e) + 'x'); }
  for (let t = 0; t <= maxT; t += 365) { el('text', { x: x(t), y: H - 10, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)' }, svg, t === 0 ? 'Halving' : `Year ${t / 365}`); }
  const shades = { 1: 0.3, 2: 0.5, 3: 0.75 };
  cyc.forEach((c) => {
    const cur = c.k === 4;
    el('polyline', { points: c.pts.map(([t, v]) => `${x(t)},${y(v)}`).join(' '), fill: 'none', stroke: cur ? 'var(--acc)' : 'var(--ink)', 'stroke-opacity': cur ? 1 : shades[c.k], 'stroke-width': cur ? 3 : 1.6 }, svg);
    const [lt, lv] = c.pts[c.pts.length - 1];
    el('text', { x: x(lt) + 6, y: y(lv) + 4, 'font-size': 12, 'font-weight': cur ? 700 : 500, fill: cur ? 'var(--acc2)' : 'var(--mute)' }, svg, M.HALVINGS[c.k].date.slice(0, 4));
  });
  const now = LAST - M.HALVINGS[4].day;
  el('line', { x1: x(now), x2: x(now), y1: T, y2: H - B, stroke: 'var(--acc2)', 'stroke-dasharray': '3 3' }, svg);
  el('text', { x: x(now) - 4, y: T + 12, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--acc2)', 'font-weight': 600 }, svg, `Today, day ${now}`);
  const tip = $('tip2');
  svg.onpointermove = (ev) => {
    const r = svg.getBoundingClientRect(), px = ev.clientX - r.left, t = Math.round((px - L) / (W - L - R) * maxT);
    if (t < 0 || t > maxT) { tip.style.display = 'none'; return; }
    let html = `<b>Day ${t} after halving</b>`;
    [4, 3, 2, 1].forEach((k) => { const hd = M.HALVINGS[k].day, v = S.at(hd + t); if (!isNaN(v) && hd + t <= LAST) html += `<br>${M.HALVINGS[k].date.slice(0, 4)} cycle: ${money(Math.pow(10, v))} (${(Math.pow(10, v - S.at(hd))).toFixed(2)}x)`; });
    tip.innerHTML = html; tip.style.display = 'block';
    tip.style.left = Math.min(Math.max(0, px + 12), r.width - tip.offsetWidth) + 'px'; tip.style.top = Math.max(0, ev.clientY - r.top - 70) + 'px';
  };
  svg.onpointerleave = () => { tip.style.display = 'none'; };
  svg.onpointerdown = svg.onpointermove;
}

function cycleTable() {
  const P = (d) => Math.pow(10, S.at(d)); let html = '<thead><tr><th>Halving</th><th class="wide">Price then</th><th>Peak</th><th>Low after peak</th><th>Fall</th></tr></thead><tbody>';
  const rows = [];
  for (let k = 4; k >= 1; k--) {
    const hd = M.HALVINGS[k].day, endD = Math.min(M.HALVINGS[k + 1].day - 1, LAST);
    let pk = hd; for (let d = hd; d <= Math.min(endD, hd + 800); d++) if (S.at(d) > S.at(pk)) pk = d;
    let tr = pk; for (let d = pk; d <= endD; d++) if (S.at(d) < S.at(tr)) tr = d;
    const cur = k === 4;
    rows.push({ k, hd, pk, tr });
    html += `<tr${cur ? ' class="hl"' : ''}><td>${M.HALVINGS[k].date.slice(0, 4)}</td><td class="wide">${money(P(hd))}</td><td>${money(P(pk))}, ${(P(pk) / P(hd)).toFixed(1)}x<br><small>day ${pk - hd}</small></td><td>${money(P(tr))}<br><small>day ${tr - hd}${cur ? ', so far' : ''}</small></td><td class="dn">${Math.round((1 - P(tr) / P(pk)) * 100)}%</td></tr>`;
  }
  $('cyctab').innerHTML = html + '</tbody>';
  const now = LAST - M.HALVINGS[4].day, lows = rows.filter((r) => r.k < 4).map((r) => r.tr - r.hd);
  $('cycTitle').textContent = `Day ${now} after the 2024 halving: earlier cycles had bottomed by day ${Math.max(...lows)}`;
}

const evSlug = (e) => e.date + '-' + e.title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
function eventsTable() {
  const cat = $('cat').value;
  const list = EVENTS.filter((e) => !cat || e.cat === cat).slice().reverse();
  const shown = evAll ? list : list.slice(0, 5);
  const mv = (m, lbl) => `<span class="${m == null ? '' : m >= 0 ? 'up' : 'dn'}">${m == null ? 'not yet' : pct(m)}</span><small>${lbl}</small>`;
  $('evtab').innerHTML = shown.map((e) => `<li><div class="d">${esc(fmtDate(e.date))} · ${money(e.p0)}</div><div><a href="event/${evSlug(e)}.html">${esc(e.title)}</a><span class="tag">${esc(e.cat)}</span><div class="n">${esc(e.note)} <a href="${esc(e.src)}" target="_blank" rel="noopener">Source</a></div></div><div class="mv">${mv(e.m30, '30 days')}</div><div class="mv">${mv(e.m90, '90 days')}</div></li>`).join('');
  drawEventPaths();
  const b = $('evmore'); b.hidden = list.length <= 5; b.textContent = evAll ? 'Show the latest 5' : `Show all ${list.length} events`;
}

function backtestTable() {
  if (!BT) return;
  const keys = ['naive', 'pl', 'ca', 'rh', 'bl'], names = { naive: 'No change', pl: 'Power-law', ca: 'Cycle analog', rh: 'Last 4 years', bl: 'Blend' };
  const hn = { 30: '1 month', 90: '3 months', 180: '6 months', 365: '1 year', 730: '2 years' };
  let html = `<thead><tr><th>Ahead</th>${keys.map((k) => `<th>${names[k]}</th>`).join('')}</tr></thead><tbody>`;
  for (const h of Object.keys(BT.horizons)) {
    const r = BT.horizons[h]; const best = Math.min(...keys.map((k) => r[k].medianMissPct));
    html += `<tr><td>${hn[h]}</td>${keys.map((k) => { const c = r[k]; return `<td${c.medianMissPct === best ? ' style="font-weight:700"' : ''}>${Math.round(c.medianMissPct)}% miss${c.coverage != null ? `<br><small>${Math.round(c.coverage * 100)}% in range</small>` : ''}</td>`; }).join('')}</tr>`;
  }
  $('bt').innerHTML = html + '</tbody>';
  const y1 = BT.horizons[365];
  const cov = []; for (const h of Object.keys(BT.horizons)) for (const k of ['pl', 'ca', 'rh', 'bl']) cov.push(BT.horizons[h][k].coverage);
  $('btv').textContent = `For one month to three months ahead, no model beat simply assuming the price stays where it is. From six months out the models help: at one year the power-law trend's typical miss was ${Math.round(y1.pl.medianMissPct)}% against ${Math.round(y1.naive.medianMissPct)}% for "no change". Even then a miss of half the price is normal. The 80% ranges held the real price ${Math.round(Math.min(...cov) * 100)}-${Math.round(Math.max(...cov) * 100)}% of the time; at one and two years the cycle analog's range is wider than it needs to be. Based on ${y1.bl.n} one-year forecasts, data to ${fmtDate(BT.generated)}.`;
}

function headline() {
  const P = (d) => Math.pow(10, S.at(d)); let ath = S.day0; for (let d = S.day0; d <= CLOSE; d++) if (S.at(d) > S.at(ath)) ath = d;
  const now = LAST - M.HALVINGS[4].day, toNext = M.HALVINGS[5].day - LAST, pl = M.powerLaw(S, LAST, 1);
  const f = M.forecast(S, LAST, 365, st.damp), Q = (v) => money(Math.pow(10, v)), p = P(LAST);
  $('answer').innerHTML = `Most likely in a year: <b>${esc(Q(f.bl.at.lo))} to ${esc(Q(f.bl.at.hi))}</b>, middle ${esc(Q(f.bl.at.mid))}.`;
  $('lead').textContent = `Bitcoin is ${money(p)}, ${Math.round((1 - p / P(ath)) * 100)}% below its record, on day ${now} after the April 2024 halving. By this day each earlier cycle had already made its low, but three cycles are a thin basis, and the track record below shows how wide the misses can be.`;
  const priceLabel = LIVE ? `Live, ${LIVE.when} · ${LIVE.src}` : `Close on ${fmtDate(M.isoOf(CLOSE))}`;
  const figs = [[money(p), priceLabel, true, !!LIVE], [`−${Math.round((1 - p / P(ath)) * 100)}%`, `Below the ${money(P(ath))} record of ${fmtDate(M.isoOf(ath))}`], [`Day ${now}`, 'Since the 20 Apr 2024 halving'], [`${toNext} days`, 'To the next halving, about Apr 2028'], [money(Math.pow(10, pl.trend(LAST))), `Long-run trend; the price is further below it than on ${Math.round((1 - pl.resPct) * 100)}% of past days`]];
  $('figs').innerHTML = figs.map(([b, t, a, live]) => `<div class="fig"><b${a ? ' class="acc"' : ''}>${esc(b)}${live ? '<span class="live">LIVE</span>' : ''}</b><span>${esc(t)}</span></div>`).join('');
}

function drawOdds() {
  const tgt = +$('target').value / CUR.rate, td = $('tdate').value;
  const tab = $('oddstab'), v = $('oddsv'), note = $('oddsnote');
  if (!(tgt > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(td)) { tab.innerHTML = ''; v.textContent = 'Enter a price and a date.'; note.textContent = ''; return; }
  let h = M.dayOf(td) - st.asOf, clipped = false;
  if (h < 7) { tab.innerHTML = ''; v.textContent = `Pick a date at least a week after ${fmtDate(M.isoOf(st.asOf))}.`; note.textContent = ''; return; }
  if (h > 730) { h = 730; clipped = true; }
  const endIso = M.isoOf(st.asOf + h), o = M.odds(S, st.asOf, h, tgt, st.damp), p0 = Math.pow(10, S.at(st.asOf));
  const P = (x) => x == null ? 'n/a' : (x < 0.01 ? 'under 1%' : x > 0.99 ? 'over 99%' : Math.round(x * 100) + '%');
  const rows = [['bl', o.bl], ['pl', o.pl], ['ca', o.ca], ['rh', o.rh]];
  tab.innerHTML = `<thead><tr><th>Model</th><th>At or above</th><th>Below</th></tr></thead><tbody>` +
    rows.map(([k, x]) => `<tr${k === 'bl' ? ' class="hl"' : ''}><td>${SHORT[k]}</td><td>${P(x)}</td><td>${x == null ? 'n/a' : P(1 - x)}</td></tr>`).join('') + '</tbody>';
  const t = o.touch, dir = tgt < p0 ? 'below' : 'above';
  let txt = `From ${money(p0)} on ${fmtDate(M.isoOf(st.asOf))}, the blend gives ${tgt < p0 ? P(1 - o.bl) + ' for a close below' : P(o.bl) + ' for a close at or above'} ${money(tgt)} on ${fmtDate(endIso)}${clipped ? ' (two years ahead, the furthest the odds go)' : ''}. `;
  txt += tgt < p0 ? `In the last four years of moves, the price went down to ${money(tgt)} or lower at some point within ${h} days ${P(t.below)} of the time.` : `In the last four years of moves, the price reached ${money(tgt)} or higher at some point within ${h} days ${P(t.above)} of the time.`;
  const end = st.asOf + h;
  if (end <= CLOSE) { const a = Math.pow(10, S.at(end)); txt += ` It really closed at ${money(a)}, ${a >= tgt ? 'at or above' : 'below'} the target.`; }
  v.textContent = txt;
  if (BT && BT.calibration) {
    const c = BT.calibration[h < 200 ? 90 : 365], b = c.find((x) => o.bl >= x.from && o.bl < (x.to === 1 ? 1.01 : x.to));
    note.textContent = b ? `How reliable: in the backtest, when the blend gave ${Math.round(b.from * 100)}-${Math.round(b.to * 100)}% for a target ${h < 200 ? '3 months' : '1 year'} ahead (${b.n} cases, average ${Math.round(b.said * 100)}%), the price ended at or above it ${Math.round(b.got * 100)}% of the time.` : '';
  } else note.textContent = '';
}

function presets() {
  let ath = S.day0, lowD = M.HALVINGS[4].day; for (let d = S.day0; d <= LAST; d++) if (S.at(d) > S.at(ath)) ath = d;
  for (let d = ath; d <= LAST; d++) if (S.at(d) < S.at(lowD)) lowD = d;
  const r0 = (x) => Math.round(Math.pow(10, x));
  const list = [
    [`${money(100000)} by the end of 2027`, 100000, '2027-12-31'],
    [`New low under ${money(Math.pow(10, S.at(lowD)))} within 3 months`, r0(S.at(lowD)), M.isoOf(LAST + 91)],
    [`Back to the ${money(Math.pow(10, S.at(ath)))} record by the next halving`, r0(S.at(ath)), M.HALVINGS[5].date],
  ];
  $('presets').innerHTML = list.map(([l], i) => `<button type="button" class="pre" data-i="${i}">${esc(l)}</button>`).join('');
  $('presets').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const [, p, d] = list[+b.dataset.i]; st.asOf = LAST; $('asof').value = LAST; $('target').value = Math.round(p * CUR.rate); $('tdate').value = d; render(); };
}


// ----- Currency switch -----
async function liveFX() {
  const ok = (j) => { const r = {}; for (const c of ['MYR'].concat(OTHER)) { const v = +(j.rates || {})[c], ref = FX.rates[c]; if (!(v > ref * 0.5 && v < ref * 2)) return null; r[c] = v; } return r; };
  const get = async (url) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); try { const r = await fetch(url, { signal: c.signal, cache: 'no-store' }); if (!r.ok) return null; const j = await r.json(); const rates = ok(j); return rates ? { rate: rates.MYR, rates, date: j.date || (j.time_last_update_utc || '').slice(5, 16) } : null; } catch (e) { return null; } finally { clearTimeout(t); } };
  let v = await get('https://api.frankfurter.dev/v1/latest?from=USD&to=MYR,SGD,IDR,THB,PHP');
  if (v) return { ...v, src: 'ECB via Frankfurter' };
  v = await get('https://open.er-api.com/v6/latest/USD');
  return v ? { ...v, src: 'ExchangeRate-API' } : null;
}
function fxNote() {
  const r = CUR.rate; $('fxnote').textContent = CUR.code === 'USD' ? '' : `${curLab()} at ${r >= 100 ? Math.round(r).toLocaleString('en-US') : r.toFixed(4)} per US$ (${FX.src}, ${FX.date}). Past prices use today's rate.`;
}
function setCurrency(code, convertInputs) {
  if (convertInputs) tk('currency-' + code);
  if (code === CUR.code) return;
  const old = CUR.rate;
  CUR.code = code; CUR.rate = rateOf(code); CUR.sym = CURS[code].sym;
  if (convertInputs) for (const id of ['target', 'damt']) { const v = +$(id).value; if (v > 0) $(id).value = id === 'target' ? Math.round(v / old * CUR.rate / 100) * 100 || Math.round(v / old * CUR.rate) : Math.round(v / old * CUR.rate); }
  $('cUSD').setAttribute('aria-pressed', code === 'USD'); $('cMYR').setAttribute('aria-pressed', code === 'MYR');
  $('cMore').value = OTHER.includes(code) ? code : ''; $('cMore').classList.toggle('on', OTHER.includes(code));
  $('tlabel').textContent = code === 'USD' ? 'Price in US dollars' : `Price in ${CURS[code].name} (${CURS[code].lab})`;
  $('dlabel').textContent = `Amount each time (${CURS[code].lab})`; $('spaidl').textContent = `Paid (${CURS[code].lab})`;
  fxNote();
  if (S) drawAll();
}

// ----- Where are we: fall from each cycle's peak -----
function cyclePeaks() {
  const out = [];
  for (let k = 1; k <= 4; k++) {
    const hd = M.HALVINGS[k].day, endD = Math.min(M.HALVINGS[k + 1].day - 1, LAST);
    let pk = hd; for (let d = hd; d <= Math.min(endD, hd + 800); d++) if (S.at(d) > S.at(pk)) pk = d;
    let tr = pk; for (let d = pk; d <= endD; d++) if (S.at(d) < S.at(tr)) tr = d;
    out.push({ k, pk, tr, cur: k === 4 });
  }
  return out;
}
function drawDrawdown() {
  const svg = $('dd'); svg.replaceChildren();
  const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const cs = cyclePeaks(), maxT = 650, L = 44, R = 14, T = 12, B = 28;
  const x = (t) => L + t / maxT * (W - L - R), y = (f) => T + (-f) / 0.9 * (H - T - B); // f = 0 .. -0.9
  for (const f of [0, -0.2, -0.4, -0.6, -0.8]) { el('line', { x1: L, x2: W - R, y1: y(f), y2: y(f), stroke: f === 0 ? 'var(--mute)' : 'var(--line)' }, svg); el('text', { x: L - 6, y: y(f) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)' }, svg, f === 0 ? 'Peak' : pct(f)); }
  for (let t = 0; t <= maxT; t += 100) el('text', { x: x(t), y: H - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)' }, svg, t === 0 ? 'Day 0' : t);
  const shade = { 1: 0.3, 2: 0.5, 3: 0.75 };
  const labs = [], HALO = { stroke: 'var(--bg)', 'stroke-width': 4, 'paint-order': 'stroke', 'stroke-linejoin': 'round' };
  cs.forEach((c) => {
    let p = ''; const top = S.at(c.pk), endT = Math.min(maxT, LAST - c.pk);
    for (let t = 0; t <= endT; t += 2) p += `${x(t)},${y(Math.pow(10, S.at(c.pk + t) - top) - 1)} `;
    el('polyline', { points: p, fill: 'none', stroke: c.cur ? 'var(--acc)' : 'var(--ink)', 'stroke-opacity': c.cur ? 1 : shade[c.k], 'stroke-width': c.cur ? 3 : 1.6 }, svg);
    const lt = c.tr - c.pk, lf = Math.pow(10, S.at(c.tr) - top) - 1;
    if (!c.cur && lt <= maxT) { el('circle', { cx: x(lt), cy: y(lf), r: 4, fill: 'var(--ink)', 'fill-opacity': shade[c.k] }, svg); labs.push({ x: x(lt) - 8, y: y(lf) + 4, t: `low after ${M.isoOf(c.pk).slice(0, 4)} peak` }); }
    if (c.cur) { const nt = LAST - c.pk, nf = Math.pow(10, S.at(LAST) - top) - 1; el('circle', { cx: x(nt), cy: y(nf), r: 6, fill: 'var(--acc)', stroke: 'var(--bg)', 'stroke-width': 2 }, svg); el('text', { x: x(nt) + (x(nt) > W * 0.7 ? -8 : 8), y: y(nf) - 10, 'text-anchor': x(nt) > W * 0.7 ? 'end' : 'start', 'font-size': 13, 'font-weight': 700, fill: 'var(--acc2)', ...HALO }, svg, `Now: ${pct(nf)}, day ${nt}`); }
  });
  labs.sort((a, b) => a.y - b.y); let lastY = -1e9;
  for (const l of labs) { l.y = Math.max(l.y, lastY + 15); lastY = l.y; el('text', { x: l.x, y: l.y, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)', ...HALO }, svg, l.t); }
  const past = cs.filter((c) => !c.cur), cur = cs.find((c) => c.cur);
  const days = past.map((c) => c.tr - c.pk), falls = past.map((c) => 1 - Math.pow(10, S.at(c.tr) - S.at(c.pk)));
  const nowDays = LAST - cur.pk, nowFall = 1 - Math.pow(10, S.at(LAST) - S.at(cur.pk)), deep = 1 - Math.pow(10, S.at(cur.tr) - S.at(cur.pk));
  const lo = (a) => Math.round(Math.min(...a)), hi = (a) => Math.round(Math.max(...a));
  $('ddTitle').textContent = `This fall has ${nowDays > Math.max(...days) ? 'lasted longer than' : 'not yet lasted as long as'} past bear markets, ${deep < Math.min(...falls) ? 'but it has been shallower' : 'and it has been as deep'}`;
  $('ddk').innerHTML = [[`${nowDays} days`, `since the ${fmtDate(M.isoOf(cur.pk))} peak; past lows came after ${lo(days)} to ${hi(days)}`], [`−${Math.round(deep * 100)}%`, `deepest so far (${money(Math.pow(10, S.at(cur.tr)))}, ${fmtDate(M.isoOf(cur.tr))}); past lows were −${lo(falls.map((f) => f * 100))}% to −${hi(falls.map((f) => f * 100))}%`], [`−${Math.round(nowFall * 100)}%`, 'below the peak today'], [`${money(Math.pow(10, S.at(cur.pk)) * (1 - Math.min(...falls)))}`, `price if this fall matched the mildest past one (−${lo(falls.map((f) => f * 100))}%)`]].map(([b, t]) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join('');
  $('ddnote').textContent = `Each earlier bear market bottomed ${lo(days)} to ${hi(days)} days after its peak, ${lo(falls.map((f) => f * 100))}% to ${hi(falls.map((f) => f * 100))}% down, and each fall was milder than the one before. This one has run longer but not as deep, which fits a low already made at ${money(Math.pow(10, S.at(cur.tr)))} or a further leg down; three examples can't tell which.`;
}

// ----- Event patterns: price from 90 days before to 90 days after -----
function drawEventPaths() {
  const svg = $('evpath'); svg.replaceChildren();
  const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const cat = $('cat').value, list = EVENTS.filter((e) => !cat || e.cat === cat), K = 90, step = 3;
  const paths = list.map((e) => { const d = M.dayOf(e.date), base = S.at(d), pts = []; for (let k = -K; k <= K; k += step) { const v = S.at(d + k); if (!isNaN(v) && d + k <= CLOSE) pts.push([k, v - base]); } return { e, pts }; }).filter((p) => p.pts.length > 5);
  const med = []; for (let k = -K; k <= K; k += step) { const vs = paths.map((p) => p.pts.find((q) => q[0] === k)).filter(Boolean).map((q) => q[1]).sort((a, b) => a - b); if (vs.length) med.push([k, M.quantile(vs, 0.5), vs.length]); }
  const lim = Math.log10(3), L = 46, R = 14, T = 12, B = 28;
  const cl = (v) => Math.max(-lim, Math.min(lim, v));
  const x = (k) => L + (k + K) / (2 * K) * (W - L - R), y = (v) => T + (lim - cl(v)) / (2 * lim) * (H - T - B);
  for (const m of [1 / 3, 1 / 2, 1, 2, 3]) { const v = Math.log10(m); el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: m === 1 ? 'var(--mute)' : 'var(--line)' }, svg); el('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)' }, svg, m === 1 ? '0%' : pct(m - 1)); }
  for (const k of [-90, -60, -30, 0, 30, 60, 90]) el('text', { x: x(k), y: H - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)' }, svg, k === 0 ? 'Event' : (k > 0 ? '+' : '') + k + 'd');
  el('line', { x1: x(0), x2: x(0), y1: T, y2: H - B, stroke: 'var(--acc2)', 'stroke-dasharray': '3 3' }, svg);
  paths.forEach((p) => el('polyline', { points: p.pts.map(([k, v]) => `${x(k)},${y(v)}`).join(' '), fill: 'none', stroke: 'var(--ink)', 'stroke-opacity': 0.18, 'stroke-width': 1 }, svg));
  el('polyline', { points: med.map(([k, v]) => `${x(k)},${y(v)}`).join(' '), fill: 'none', stroke: 'var(--acc)', 'stroke-width': 3 }, svg);
  const after = paths.map((p) => p.pts.find((q) => q[0] === K)).filter(Boolean).map((q) => q[1]);
  const before = paths.map((p) => p.pts.find((q) => q[0] === -K)).filter(Boolean).map((q) => -q[1]);
  const m90 = after.length ? Math.pow(10, M.quantile(after.slice().sort((a, b) => a - b), 0.5)) - 1 : null, b90 = before.length ? Math.pow(10, M.quantile(before.slice().sort((a, b) => a - b), 0.5)) - 1 : null;
  const name = cat ? cat : 'all kinds of events';
  $('epTitle').textContent = m90 == null ? 'Price around these events' : `After ${name}: median ${pct(m90)} 90 days later`;
  $('epnote').textContent = `${paths.length} event${paths.length === 1 ? '' : 's'}. The orange line is the middle path; grey lines are each event, clipped at 3x and a third. ${after.length ? `90 days later the price was higher after ${after.filter((v) => v > 0).length} of ${after.length}.` : ''} ${b90 != null ? `In the 90 days before, it had moved ${pct(b90)} (median).` : ''} With so few events in some kinds, one big cycle move can decide the line.`;
  const tip = $('tip4');
  svg.onpointermove = svg.onpointerdown = (ev) => { const r = svg.getBoundingClientRect(), px = ev.clientX - r.left, k = Math.round(((px - L) / (W - L - R) * 2 * K - K) / step) * step; const m = med.find((q) => q[0] === k); if (!m) { tip.style.display = 'none'; return; } tip.innerHTML = `<b>${k === 0 ? 'Event day' : (k > 0 ? k + ' days after' : -k + ' days before')}</b><br>Middle path ${pct(Math.pow(10, m[1]) - 1)} (${m[2]} events)`; tip.style.display = 'block'; tip.style.left = Math.min(Math.max(0, px + 12), r.width - tip.offsetWidth) + 'px'; tip.style.top = '8px'; };
  svg.onpointerleave = () => { tip.style.display = 'none'; };
}

// ----- Regular-buy calculator (looks back only) -----
function drawDCA() {
  const amt = +$('damt').value, start = $('dstart').value, freq = +$('dfreq').value, svg = $('dca');
  svg.replaceChildren();
  if (!(amt > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(start)) { $('dcak').innerHTML = ''; $('dcanote').textContent = 'Enter an amount and a start date.'; return; }
  let d0 = Math.max(M.dayOf(start), S.day0); if (d0 > LAST - 7) { $('dcak').innerHTML = ''; $('dcanote').textContent = `Pick a start date before ${fmtDate(M.isoOf(LAST - 7))}.`; return; }
  const usd = amt / CUR.rate, buys = [];
  if (freq === 30) { const dt = new Date(M.isoOf(d0) + 'T00:00:00Z'); for (let i = 0; ; i++) { const t = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + i, Math.min(dt.getUTCDate(), 28))); const d = M.dayOf(t.toISOString().slice(0, 10)); if (d > LAST) break; buys.push(d); } }
  else for (let d = d0; d <= LAST; d += 7) buys.push(d);
  let btc = 0, put = 0; const pts = [];
  const P = (d) => Math.pow(10, S.at(d));
  let bi = 0;
  for (let d = buys[0]; d <= LAST; d += Math.max(1, Math.floor((LAST - buys[0]) / 400))) { while (bi < buys.length && buys[bi] <= d) { btc += usd / P(buys[bi]); put += usd; bi++; } pts.push([d, put, btc * P(d)]); }
  while (bi < buys.length) { btc += usd / P(buys[bi]); put += usd; bi++; }
  pts.push([LAST, put, btc * P(LAST)]);
  const worth = btc * P(LAST), lump = put / P(buys[0]) * P(LAST), avg = put / btc;
  $('dcak').innerHTML = [[money(put), `put in over ${buys.length} buys`], [money(worth), `worth on ${fmtDate(M.isoOf(LAST))}`], [pct(worth / put - 1), `gain or loss; average buy price ${money(avg)}`], [money(lump), `if the same ${money(put)} went in on ${fmtDate(M.isoOf(buys[0]))}`]].map(([b, t], i) => `<div><b class="${i === 2 ? (worth >= put ? 'up' : 'dn') : ''}">${esc(b)}</b><span>${esc(t)}</span></div>`).join('');
  $('dcanote').textContent = `Uses daily closes and ignores fees and spreads.${CUR.code !== 'USD' ? ` Amounts in ${CURS[CUR.code].name} are turned into US dollars at today\u2019s rate for every buy, not the rate on the day.` : ''} Past results don't show what comes next.`;
  const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const top = Math.max(...pts.map((p) => Math.max(p[1], p[2]))) * 1.08, L = 58, R = 14, T = 12, B = 28;
  const x = (d) => L + (d - pts[0][0]) / Math.max(1, LAST - pts[0][0]) * (W - L - R), y = (v) => T + (1 - v / top) * (H - T - B);
  const stepv = (() => { const raw = top * CUR.rate / 4, e = Math.pow(10, Math.floor(Math.log10(raw))); return [1, 2, 5, 10].map((m) => m * e).find((m) => m >= raw) / CUR.rate; })();
  for (let v = 0; v <= top; v += stepv) { el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: 'var(--line)' }, svg); el('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)' }, svg, (v === 0 ? CUR.sym + '0' : tickLabel(Math.log10(v * CUR.rate)))); }
  const y0 = new Date(M.GENESIS + pts[0][0] * M.DAY).getUTCFullYear(), y1 = new Date(M.GENESIS + LAST * M.DAY).getUTCFullYear(), ev = Math.max(1, Math.ceil((y1 - y0) / (W / 70)));
  for (let yr = y0 + 1; yr <= y1; yr += ev) { const d = M.dayOf(yr + '-01-01'); el('text', { x: x(d), y: H - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)' }, svg, yr); }
  el('polyline', { points: pts.map((p) => `${x(p[0])},${y(p[1])}`).join(' '), fill: 'none', stroke: 'var(--mute)', 'stroke-width': 2, 'stroke-dasharray': '5 4' }, svg);
  el('polyline', { points: pts.map((p) => `${x(p[0])},${y(p[2])}`).join(' '), fill: 'none', stroke: 'var(--acc)', 'stroke-width': 2.5 }, svg);
  el('text', { x: W - R, y: y(pts[pts.length - 1][2]) - 8, 'text-anchor': 'end', 'font-size': 13, 'font-weight': 700, fill: 'var(--acc2)' }, svg, 'Worth');
  el('text', { x: W - R, y: y(pts[pts.length - 1][1]) + 16, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)' }, svg, 'Put in');
  const tip = $('tip5');
  svg.onpointermove = svg.onpointerdown = (e) => { const r = svg.getBoundingClientRect(), px = e.clientX - r.left, d = pts[0][0] + (px - L) / (W - L - R) * (LAST - pts[0][0]); let best = pts[0]; for (const p of pts) if (Math.abs(p[0] - d) < Math.abs(best[0] - d)) best = p; tip.innerHTML = `<b>${esc(fmtDate(M.isoOf(best[0])))}</b><br>Put in ${money(best[1])}<br>Worth ${money(best[2])}`; tip.style.display = 'block'; tip.style.left = Math.min(Math.max(0, px + 12), r.width - tip.offsetWidth) + 'px'; tip.style.top = '8px'; };
  svg.onpointerleave = () => { tip.style.display = 'none'; };
}

// ----- Bottom signals: readings that showed at each past cycle low -----
let SIG = null;
function sigData() {
  if (SIG && SIG.last === LAST && SIG.close === CLOSE && SIG.d0 === S.day0) return SIG;
  const n = S.n, pr = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pr[i + 1] = pr[i] + Math.pow(10, S.y[i]);
  const avg = (d, len) => { const i = d - S.day0; return i + 1 >= len ? (pr[i + 1] - pr[i + 1 - len]) / len : NaN; };
  const P = (d) => Math.pow(10, S.at(d));
  const cs = cyclePeaks(), past = cs.filter((c) => !c.cur), cur0 = cs.find((c) => c.cur);
  let ctr = cur0.pk; for (let d = cur0.pk; d <= CLOSE; d++) if (S.at(d) < S.at(ctr)) ctr = d;
  const cur = { ...cur0, tr: ctr };
  const defs = [
    { g: 'wma', name: 'Price below its 200-week average', val: (d) => P(d) / avg(d, 1400), fmt: (v) => v.toFixed(2) + 'x the average', low: true, step: 1 },
    { g: 'dma', name: 'Price far below its 200-day average', val: (d) => P(d) / avg(d, 200), fmt: (v) => v.toFixed(2) + 'x the average', low: true, step: 1 },
    { g: 'trend', name: 'Price far below the long-run trend', val: (d) => M.powerLaw(S, d, 1).resPct, fmt: (v) => `further below the trend than on ${Math.round((1 - v) * 100)}% of earlier days`, short: (v) => Math.round((1 - v) * 100) + '%', low: true, step: 7 },
    { name: 'Fall has lasted a year or more', val: (d, c) => d - c.pk, fmt: (v) => `${v} days since the peak`, low: false, step: 1 },
    { name: 'Fall as deep as past bear markets', val: (d, c) => 1 - P(d) / P(c.pk), fmt: (v) => `${Math.round(v * 100)}% down`, low: false, step: 1, deepest: true },
  ];
  const sigs = defs.map((s) => {
    const pastVals = past.map((c) => s.val(c.tr, c));
    const thr = s.low ? Math.max(...pastVals) : Math.min(...pastVals);
    const met = (v) => s.low ? v <= thr + 1e-9 : v >= thr - 1e-9;
    const firstMet = (c, end) => { for (let d = c.pk; d <= end; d += s.step) if (met(s.val(d, c))) return d; return null; };
    const leads = past.map((c) => { const f = firstMet(c, c.tr); return f == null ? 0 : c.tr - f; });
    const nowV = s.deepest ? s.val(cur.tr, cur) : s.val(CLOSE, cur);
    const on = met(nowV), since = on ? firstMet(cur, CLOSE) : null;
    return { ...s, pastVals, thr, nowV, on, since, leads, today: s.val(CLOSE, cur) };
  });
  SIG = { last: LAST, close: CLOSE, d0: S.day0, sigs, past, cur, avg };
  return SIG;
}
function drawSignals() {
  const D = sigData(), on = D.sigs.filter((s) => s.on).length, yr = (c) => M.isoOf(c.tr).slice(0, 4);
  $('sigTitle').textContent = `${on} of 5 bottom signals are showing`;
  $('sigs').innerHTML = D.sigs.map((s) => {
    const nowTxt = s.deepest ? `${s.fmt(s.today)} at the last close, ${Math.round(s.nowV * 100)}% at worst so far` : s.g ? `Last close ${s.fmt(s.nowV)}` : `${s.fmt(s.nowV)} at the last close`;
    const pastTxt = `at the ${D.past.map(yr).join(', ')} lows: ${s.pastVals.map((v) => s.short ? s.short(v) : s.fmt(v).replace(/ (the average|since the peak|down)$/, '')).join(', ')}`;
    const mx = Math.max(...s.leads);
    const lead = mx > 0 ? ` It first showed ${Math.min(...s.leads)} to ${mx} days before those lows.` : ' It showed only at the lows themselves.';
    const since = s.on && s.since != null ? ` Showing since ${fmtDate(M.isoOf(s.since))}.` : '';
    return `<li><span class="ic ${s.on ? 'on' : 'off'}" aria-label="${s.on ? 'Showing' : 'Not yet'}">${s.on ? '✓' : '○'}</span><div><b>${esc(s.name)}</b>${s.g ? ` <button type="button" class="qm" data-g="${s.g}" aria-label="Explain: ${esc(s.name)}">?</button>` : ''}<small>${esc(nowTxt)}; ${esc(pastTxt)}.${esc(lead + since)}</small></div></li>`;
  }).join('');
  const maxLead = Math.max(...D.sigs.flatMap((s) => s.leads));
  $('signote').textContent = `Readings use the last daily close (${fmtDate(M.isoOf(CLOSE))}), so the count changes with the weekly refresh, not with the live price. A signal counts as showing when that reading is at least as extreme as the mildest of the three past lows. The lows came while most of these were showing, but they also showed for months before, up to ${maxLead} days ahead of a low. Three lows are few to go on.`;
  const svg = $('wma'); svg.replaceChildren();
  const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const d0 = Math.max(M.dayOf('2014-06-01'), S.day0 + 1400), L = 52, R = 14, T = 12, B = 28, step = Math.max(1, Math.ceil((LAST - d0) / W));
  const pts = []; for (let d = d0; d <= LAST; d += step) pts.push(d); if (pts[pts.length - 1] !== LAST) pts.push(LAST);
  const av = (d) => Math.log10(D.avg(d, 1400));
  let lo = Infinity, hi = -Infinity; for (const d of pts) { lo = Math.min(lo, S.at(d), av(d)); hi = Math.max(hi, S.at(d), av(d)); }
  lo -= 0.05; hi += 0.05;
  const x = (d) => L + (d - d0) / (LAST - d0) * (W - L - R), y = (v) => T + (hi - v) / (hi - lo) * (H - T - B), off = Math.log10(CUR.rate);
  let runStart = null;
  for (let d = d0; d <= LAST + 1; d++) { const below = d <= LAST && S.at(d) < av(d); if (below && runStart == null) runStart = d; if (!below && runStart != null) { el('rect', { x: x(runStart), y: T, width: Math.max(1, x(d - 1) - x(runStart)), height: H - T - B, fill: 'var(--band)' }, svg); runStart = null; } }
  niceTicks(lo + off, hi + off).forEach((v) => { const yy = y(v - off); el('line', { x1: L, x2: W - R, y1: yy, y2: yy, stroke: 'var(--line)' }, svg); el('text', { x: L - 6, y: yy + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)' }, svg, tickLabel(v)); });
  const y0 = +M.isoOf(d0).slice(0, 4), y1 = +M.isoOf(LAST).slice(0, 4), ev = Math.max(1, Math.ceil((y1 - y0) / (W / 60)));
  for (let k = y0 + 1; k <= y1; k += ev) el('text', { x: x(M.dayOf(k + '-01-01')), y: H - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)' }, svg, W < 520 ? "'" + String(k).slice(2) : k);
  el('polyline', { points: pts.map((d) => `${x(d)},${y(S.at(d))}`).join(' '), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.4 }, svg);
  el('polyline', { points: pts.map((d) => `${x(d)},${y(av(d))}`).join(' '), fill: 'none', stroke: 'var(--acc)', 'stroke-width': 2.5 }, svg);
  const HALO = { stroke: 'var(--bg)', 'stroke-width': 4, 'paint-order': 'stroke', 'stroke-linejoin': 'round' };
  for (const c of D.past) if (c.tr >= d0) { el('circle', { cx: x(c.tr), cy: y(S.at(c.tr)), r: 5, fill: 'var(--up)', stroke: 'var(--bg)', 'stroke-width': 2 }, svg); el('text', { x: x(c.tr), y: y(S.at(c.tr)) + 18, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)', ...HALO }, svg, M.isoOf(c.tr).slice(0, 4) + ' low'); }
  el('circle', { cx: x(CLOSE), cy: y(S.at(CLOSE)), r: 6, fill: 'var(--acc)', stroke: 'var(--bg)', 'stroke-width': 2 }, svg);
  el('text', { x: x(CLOSE) - 8, y: y(S.at(CLOSE)) + 20, 'text-anchor': 'end', 'font-size': 13, 'font-weight': 700, fill: 'var(--acc2)', ...HALO }, svg, `Last close ${(Math.pow(10, S.at(CLOSE)) / D.avg(CLOSE, 1400)).toFixed(2)}x`);
  const tip = $('tip6');
  svg.onpointermove = svg.onpointerdown = (e) => { const r = svg.getBoundingClientRect(), px = e.clientX - r.left; const d = Math.min(LAST, Math.max(d0, Math.round(d0 + (px - L) / (W - L - R) * (LAST - d0)))); const p = Math.pow(10, S.at(d)), a = D.avg(d, 1400); tip.innerHTML = `<b>${esc(fmtDate(M.isoOf(d)))}</b><br>Price ${money(p)}<br>200-week average ${money(a)}<br>${(p / a).toFixed(2)}x the average`; tip.style.display = 'block'; tip.style.left = Math.min(Math.max(0, px + 12), r.width - tip.offsetWidth) + 'px'; tip.style.top = '8px'; };
  svg.onpointerleave = () => { tip.style.display = 'none'; };
}

// ----- Odds of a further fall, from every starting day in the four years before -----
let FALLC = {};
function fallStats(d0, from, h) {
  const key = `${d0}-${from}-${h}`; if (FALLC[key]) return FALLC[key];
  const dips = [], L80 = Math.log10(0.8), L120 = Math.log10(1.2); let fb = 0, nb = 0;
  for (let s = Math.max(S.day0, from); s + h <= d0; s++) {
    const ys = S.at(s); let m = 0, first = 0;
    for (let t = s + 1; t <= s + h; t++) { const r = S.at(t) - ys; if (r < m) m = r; if (!first) { if (r <= L80) first = -1; else if (r >= L120) first = 1; } }
    dips.push(m); nb++; if (first === -1) fb++;
  }
  dips.sort((a, b) => a - b);
  const share = (x) => { const lim = Math.log10(1 - x); let k = 0; for (const v of dips) { if (v <= lim) k++; else break; } return k / dips.length; };
  const out = { n: dips.length, p: [0.1, 0.2, 0.3].map(share), med: M.quantile(dips, 0.5), p10: M.quantile(dips, 0.1), fb: nb ? fb / nb : null };
  FALLC[key] = out; return out;
}
function fallOdds() {
  const d0 = st.asOf, p0 = Math.pow(10, S.at(d0)), HS = [90, 180, 365], from = d0 - 1461;
  const st4 = HS.map((h) => fallStats(d0, from, h));
  const P = (x) => x < 0.01 ? 'under 1%' : x > 0.99 ? 'over 99%' : Math.round(x * 100) + '%';
  const rows = [0.1, 0.2, 0.3].map((x, i) => [`Falls another ${x * 100}% (to ${money(p0 * (1 - x))})`, st4.map((s) => P(s.p[i]))]);
  rows.push(['Usual worst dip', st4.map((s) => pct(Math.pow(10, s.med) - 1))]);
  rows.push(['Worst dip, 1 time in 10', st4.map((s) => pct(Math.pow(10, s.p10) - 1))]);
  $('falltab').innerHTML = `<thead><tr><th>At some point within</th><th>3 months</th><th>6 months</th><th>1 year</th></tr></thead><tbody>` + rows.map(([a, v], i) => `<tr${i === 1 ? ' class="hl"' : ''}><td>${esc(a)}</td>${v.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') + '</tbody>';
  $('fallsub').textContent = `From ${money(p0)} on ${fmtDate(M.isoOf(d0))}: how often the price dipped this far at some point, even if it came back, counting every starting day in the four years before.`;
  const all = fallStats(d0, M.dayOf('2013-01-01'), 365);
  let txt = `In those four years, a 20% fall came before a 20% rise ${P(st4[2].fb)} of the time within a year. Across all history since 2013, a further 20% fall within a year happened ${P(all.p[1])} of the time.`;
  if (d0 + 365 <= CLOSE) { let m = 0; for (let t = d0 + 1; t <= d0 + 365; t++) m = Math.min(m, S.at(t) - S.at(d0)); txt += ` From this date it really fell ${pct(Math.pow(10, m) - 1)} at worst within a year.`; }
  $('fallnote').textContent = txt;
}

// ----- Month patterns -----
let MON = null;
const MNAME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function monthData() {
  if (MON && MON.last === LAST) return MON;
  const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const endOf = (y, m) => M.dayOf(new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)); // m is 1-based
  const by = Array.from({ length: 12 }, () => []); let cur = null;
  for (let y = 2011; ; y++) { let stop = false; for (let m = 1; m <= 12; m++) {
    const prev = m === 1 ? endOf(y - 1, 12) : endOf(y, m - 1), end = endOf(y, m);
    if (prev >= CLOSE) { stop = true; break; }
    if (end > CLOSE) { cur = { m: m - 1, y, r: Math.pow(10, S.at(LAST) - S.at(prev)) - 1, to: LAST }; stop = true; break; }
    by[m - 1].push({ y, r: Math.pow(10, S.at(end) - S.at(prev)) - 1 });
  } if (stop) break; }
  const med = (a) => M.quantile(a.map((o) => o.r).sort((p, q) => p - q), 0.5);
  const stats = by.map((a) => ({ n: a.length, up: a.filter((o) => o.r > 0).length, med: med(a), list: a }));
  // How often random shuffles give a spread this wide between the best and worst month
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const pool = by.flat().map((o) => o.r), sizes = by.map((a) => a.length), obs = Math.max(...stats.map((s) => s.med)) - Math.min(...stats.map((s) => s.med));
  let ge = 0; const R = 1000;
  for (let it = 0; it < R; it++) { const a = pool.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } let k = 0, mx = -Infinity, mn = Infinity; for (const n of sizes) { const g = a.slice(k, k + n).sort((p, q) => p - q); k += n; const md = M.quantile(g, 0.5); mx = Math.max(mx, md); mn = Math.min(mn, md); } if (mx - mn >= obs) ge++; }
  MON = { last: LAST, stats, cur, pval: ge / R, iso };
  return MON;
}
function drawMonths() {
  const D = monthData(), st2 = D.stats;
  const best = st2.reduce((a, b, i) => b.med > st2[a].med ? i : a, 0), worst = st2.reduce((a, b, i) => b.med < st2[a].med ? i : a, 0);
  $('monTitle').textContent = `${MNAME[best]} has been the strongest month, ${MNAME[worst]} the weakest`;
  const cm = D.cur ? D.cur.m : (new Date().getUTCMonth()), nm = (cm + 1) % 12, line = (i) => `${MNAME[i]} has been up in ${st2[i].up} of ${st2[i].n} years, with a middle change of ${pct(st2[i].med)}.`;
  $('monv').textContent = `${line(cm)} ${line(nm)}${D.cur ? ` ${MNAME[D.cur.m]} ${D.cur.y} so far: ${pct(D.cur.r)}.` : ''}`;
  $('monnote').textContent = `A gap this wide between the best and worst months turned up in ${Math.round(D.pval * 100)}% of random shuffles of the same monthly moves, so it ${D.pval >= 0.1 ? 'may well be chance' : 'is unlikely to be pure chance, though where each year sat in the halving cycle may explain much of it'}. Where the cycle stands has mattered far more than the calendar.`;
  const svg = $('mon'); svg.replaceChildren();
  const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const L = 44, R = 8, T = 12, B = 28, top = 0.6, bot = -0.4, bw = (W - L - R) / 12;
  const y = (v) => T + (top - Math.max(bot, Math.min(top, v))) / (top - bot) * (H - T - B);
  for (const v of [-0.4, -0.2, 0, 0.2, 0.4, 0.6]) { el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: v === 0 ? 'var(--mute)' : 'var(--line)' }, svg); el('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)' }, svg, pct(v)); }
  st2.forEach((s, i) => {
    const cx = L + bw * (i + 0.5);
    if (i === cm) el('rect', { x: L + bw * i + 1, y: T, width: bw - 2, height: H - T - B, fill: 'var(--soft)' }, svg);
    el('rect', { x: cx - bw * 0.3, y: Math.min(y(0), y(s.med)), width: bw * 0.6, height: Math.abs(y(s.med) - y(0)) || 1, fill: s.med >= 0 ? 'var(--up)' : 'var(--dn)', 'fill-opacity': 0.85 }, svg);
    for (const o of s.list) el('circle', { cx: cx + ((o.y * 37) % 9 - 4) * bw / 30, cy: y(o.r), r: 2.4, fill: 'var(--ink)', 'fill-opacity': 0.35 }, svg);
    el('text', { x: cx, y: H - 8, 'text-anchor': 'middle', 'font-size': 12, fill: i === cm ? 'var(--ink)' : 'var(--mute)', 'font-weight': i === cm ? 700 : 400 }, svg, W < 520 ? MNAME[i][0] : MNAME[i].slice(0, 3));
  });
  if (D.cur) el('circle', { cx: L + bw * (D.cur.m + 0.5), cy: y(D.cur.r), r: 5, fill: 'var(--acc)', stroke: 'var(--bg)', 'stroke-width': 2 }, svg);
  const tip = $('tip7');
  svg.onpointermove = svg.onpointerdown = (e) => { const r = svg.getBoundingClientRect(), px = e.clientX - r.left, i = Math.max(0, Math.min(11, Math.floor((px - L) / bw))), s = st2[i]; const srt = s.list.slice().sort((a, b) => b.r - a.r); tip.innerHTML = `<b>${MNAME[i]}</b><br>Up in ${s.up} of ${s.n} years<br>Middle ${pct(s.med)}<br>Best ${pct(srt[0].r)} (${srt[0].y}), worst ${pct(srt[srt.length - 1].r)} (${srt[srt.length - 1].y})`; tip.style.display = 'block'; tip.style.left = Math.min(Math.max(0, px + 12), r.width - tip.offsetWidth) + 'px'; tip.style.top = '8px'; };
  svg.onpointerleave = () => { tip.style.display = 'none'; };
}

// ----- Forecast diary: forecasts saved by each weekly refresh -----
let DIARY = [];
function drawDiary() {
  const tab = $('diarytab'), note = $('diarynote');
  if (!DIARY.length) { tab.innerHTML = ''; note.textContent = 'No forecasts saved yet. The weekly refresh adds one each week.'; return; }
  const P = (d) => Math.pow(10, S.at(d));
  let due = 0, hit = 0, nextDue = null;
  const res = (made, h, r) => { const dd = M.dayOf(made) + h; if (dd > CLOSE) { if (nextDue == null || dd < nextDue) nextDue = dd; return `<span>due ${esc(fmtDate(M.isoOf(dd)))}</span>`; } const a = P(dd), ok = a >= r[0] && a <= r[2]; due++; if (ok) hit++; return `<span class="${ok ? 'up' : 'dn'}">${esc(money(a))}, ${ok ? 'in range' : a > r[2] ? 'above' : 'below'}</span>`; };
  const rng = (r) => `${money(r[0])} to ${money(r[2])} (middle ${money(r[1])})`;
  tab.innerHTML = '<thead><tr><th class="l">Made on</th><th>Price then</th><th>3 months ahead</th><th>Result</th><th>1 year ahead</th><th>Result</th></tr></thead><tbody>' +
    DIARY.slice().reverse().map((r) => `<tr><td class="l">${esc(fmtDate(r.made))}</td><td>${esc(money(r.close))}</td><td>${esc(rng(r.r90))}</td><td>${res(r.made, 90, r.r90)}</td><td>${esc(rng(r.r365))}</td><td>${res(r.made, 365, r.r365)}</td></tr>`).join('') + '</tbody>';
  note.textContent = `${DIARY.length} forecast${DIARY.length === 1 ? '' : 's'} saved since ${fmtDate(DIARY[0].made)}. ` + (due ? `${hit} of ${due} results so far landed inside the 80% range.` : `The first result is due on ${fmtDate(M.isoOf(nextDue))}.`);
}

// ----- Phone screens: Outlook, Odds, History, Tools -----
const TABOF = { usecon: 'y', weather: 'o', spiral: 'y', today: 'o', forecast: 'o', live: 'l', game: 'l', alerts: 'l', nasi: 't', vs: 't', days: 'y', odds: 'd', cycles: 'y', signals: 'y', events: 'y', months: 'y', dcasec: 't', record: 'o', diary: 'o', faq: 't', draw: 'd', supply: 'l', plist: 't', myday: 'y', embedsec: 't', conv: 'l', pools: 'l', quiz: 'y', recaps: 't' };
function go(id) { setTab(TABOF[id] || 'o', false, true); $(id).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
let tab = 'o';
const tk = (n) => { try { if (window.trackEvent) window.trackEvent(n); } catch (e) {} };
const TOC = { o: [['today', 'Today'], ['forecast', 'Forecast'], ['record', 'Track record'], ['weather', 'Macro weather']], l: [['live', 'Network'], ['alerts', 'Price alert'], ['game', 'Beat the model'], ['conv', 'Converter'], ['supply', '21 million'], ['pools', 'Who mines']], d: [['odds', 'Target odds'], ['draw', 'Draw a path']], y: [['cycles', 'Halving cycles'], ['spiral', 'Halving spiral'], ['usecon', 'US economy'], ['signals', 'Bottom signals'], ['events', 'Events'], ['months', 'Month patterns'], ['days', 'Daily moves'], ['myday', 'Your day'], ['quiz', 'Quiz']], t: [['nasi', 'Nasi lemak'], ['plist', 'Prices in bitcoin'], ['vs', 'Against gold and shares'], ['dcasec', 'Buy calculator'], ['stack', 'My stack'], ['goal', 'Goal planner'], ['recaps', 'Weekly recaps'], ['embedsec', 'Put it on your site'], ['faq', 'Questions']] };
function drawToc() { const items = (TOC[tab] || []).filter(([id]) => document.getElementById(id)); $('toc').innerHTML = items.length > 2 ? '<small>On this screen</small>' + items.map(([id, l]) => `<button type="button" data-go="${id}">${esc(l)}</button>`).join('') : ''; }
function setTab(t, scroll, push) { if (!/^[oldyt]$/.test(t)) return; const moved = t !== tab; tab = t; document.body.dataset.tab = t; for (const b of document.querySelectorAll('nav.jump button[data-t]')) { if (b.dataset.t === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); } drawToc(); drawTab(t); if (moved) tk('screen-' + ({ o: 'outlook', l: 'live', d: 'odds', y: 'history', t: 'tools' })[t]); for (const b of document.querySelectorAll('#tabbar button')) { const on = b.dataset.t === t; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; } if (scroll) scrollTo(0, 0); if (push && moved && S) { try { history.pushState(null, '', '#' + viewHash()); return; } catch (e) {} } saveHash(); }

// ----- Today in 30 seconds -----
function drawSummary() {
  const D = sigData(), on = D.sigs.filter((x) => x.on).length;
  const fs = fallStats(LAST, LAST - 1461, 365), P = Math.pow(10, S.at(LAST)), day = LAST - M.HALVINGS[4].day;
  const cs = cyclePeaks().filter((c) => !c.cur), lastLow = Math.max(...cs.map((c) => c.tr - M.HALVINGS[c.k].day));
  let good = '';
  if (DIARY.length) { const due = DIARY.filter((r) => M.dayOf(r.made) + 90 <= CLOSE); good = due.length ? `${due.length} live 3-month forecasts checked so far` : `First live check of a saved forecast on ${fmtDate(M.isoOf(M.dayOf(DIARY[0].made) + 90))}`; }
  const cov = BT && BT.horizons && BT.horizons[365] ? Math.round(BT.horizons[365].bl.coverage * 100) : null;
  const tiles = [
    ['signals', 'Bottom signals', `${on} of 5 showing`, 'Readings that showed at the 2015, 2018 and 2022 lows, at the last daily close'],
    ['odds', 'Another 20% fall', `${Math.round(fs.p[1] * 100)}% within a year`, `To ${money(P * 0.8)} at some point, from the last four years of moves`],
    ['cycles', 'Halving cycle', `Day ${day}`, `Earlier cycles had made their low by day ${lastLow}`],
    ['record', 'How good is this?', cov != null ? `${cov}% in range` : 'See the record', `of 1-year forecasts since 2016 landed in the 80% range. ${good}`],
  ];
  $('summary').innerHTML = tiles.map(([id, k, b, t]) => `<button type="button" data-go="${id}"><small>${esc(k)}</small><b>${esc(b)}</b><span>${esc(t)}</span><span class="go">See details</span></button>`).join('');
}

// ----- Plain-word help -----
const GLOSS = {
  range80: ['80% range', 'The band the model expects the price to land in 8 times out of 10. In the backtest the real price landed inside it about 8 or 9 times in 10. The other times it fell outside, sometimes far outside.'],
  trend: ['Long-run trend', "A single curve fitted through all of bitcoin's history on a log chart, called a power law. The price swings far above and below it, but so far it has always come back towards it. The grey band is where the price has usually sat."],
  models: ['The three models', 'Power-law trend: the price drifts back towards its long-run curve. Halving-cycle analog: copies what earlier cycles did from the same day after their halving, shrunk for each cycle back. Last 4 years of moves: how far the price moved over the same length of time in the last four years. The blend averages all three.'],
  halving: ['Halving', 'About every four years the reward for mining bitcoin is cut in half, so new coins arrive half as fast. The last one was on 20 Apr 2024 and the next is expected around April 2028. Past bull markets came in the year or so after each halving.'],
  wma: ['200-week average', 'The average daily price over the last 200 weeks, about four years, so it smooths out a whole cycle. Past cycle lows came near it or below it.'],
  dma: ['200-day average', 'The average daily price over the last 200 days. A price far below it means a sharp recent fall.'],
  dip: ['Worst dip', 'The lowest the price closed at any point in the period, compared with the starting price, even if it came back later.'],
  backtest: ['Backtest', "The models were run as if it were the 1st of each month since 2016, using only prices known then, and each forecast was checked against what really happened. 'Miss' is the typical gap between the middle forecast and the real price."],
};
let glossFrom = null;
function showGloss(key, from) { const g = GLOSS[key]; if (!g) return; $('glossT').textContent = g[0]; $('glossX').textContent = g[1]; $('gloss').hidden = false; glossFrom = from; $('glossC').focus(); }
function hideGloss() { if ($('gloss').hidden) return; $('gloss').hidden = true; if (glossFrom) try { glossFrom.focus(); } catch (e) {} glossFrom = null; }
document.addEventListener('click', (e) => { const q = e.target.closest('button.qm'); if (q) { e.stopPropagation(); showGloss(q.dataset.g, q); return; } if (!$('gloss').hidden && !e.target.closest('#gloss')) hideGloss(); });
$('glossC').addEventListener('click', hideGloss);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideGloss(); });

// ----- Bitcoin right now: live network data from mempool.space -----
const MP = 'https://mempool.space/api';
let NET = { blocks: [], tip: null, ok: false }, netStarted = false, netNew = 0;
async function jget(path) { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); try { const r = await fetch(MP + path, { signal: c.signal, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); } }
async function netPoll() {
  try {
    const [blocks, fees, diff, hr, mp] = await Promise.all([jget('/v1/blocks'), jget('/v1/fees/recommended'), jget('/v1/difficulty-adjustment'), jget('/v1/mining/hashrate/3d').catch(() => null), jget('/mempool').catch(() => null)]);
    if (NET.tip != null && blocks[0].height > NET.tip) netNew = Date.now();
    NET = { blocks: blocks.slice(0, 8), tip: blocks[0].height, fees, diff, hr, mp, ok: true, at: Date.now() };
  } catch (e) { NET.err = String(e && e.message || e); }
  drawNet();
}
function startNet() {
  if (netStarted) return; netStarted = true; netPoll(); poolPoll(); setInterval(() => { if (!document.hidden) poolPoll(); }, 600000);
  setInterval(() => { if (!document.hidden) netPoll(); }, 60000);
  setInterval(() => { if (NET.ok && !document.hidden) netClock(); }, 1000);
  try { const ws = new WebSocket('wss://mempool.space/api/v1/ws'); ws.onopen = () => ws.send(JSON.stringify({ action: 'want', data: ['blocks'] })); ws.onmessage = (m) => { try { const j = JSON.parse(m.data); if (j.block && NET.tip != null && j.block.height > NET.tip) netPoll(); } catch (e) {} }; } catch (e) {}
}
const ago = (sec) => sec < 90 ? `${Math.max(0, Math.round(sec))} sec ago` : sec < 5400 ? `${Math.round(sec / 60)} min ago` : `${Math.round(sec / 3600)} h ago`;
const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
function supplyAt(h) { let s = 0; for (let i = 0; i < 34; i++) { const n = Math.min(210000, Math.max(0, h + 1 - i * 210000)); s += n * 50 / Math.pow(2, i); } return s; }
function netClock() { const el2 = $('nextclock'); if (el2 && NET.blocks[0]) el2.textContent = mmss(Date.now() / 1000 - NET.blocks[0].timestamp); for (const b of document.querySelectorAll('.blk[data-ts]')) b.querySelector('.ago').textContent = ago(Date.now() / 1000 - +b.dataset.ts); }
function drawNet() {
  if (!NET.ok) { $('netnote').textContent = netStarted ? 'The live network data couldn\u2019t be reached just now. It comes straight from mempool.space, and some networks and the Claude page block it.' : 'Connecting to the bitcoin network…'; return; }
  const P = Math.pow(10, S.at(LAST)), sats = (n) => n * P / 1e8, fresh = Date.now() - netNew < 4000;
  $('blocks').innerHTML = `<div class="blk next"><small>Next block</small><b id="nextclock">0:00</b><small>since the last one; the average is about 10 minutes</small></div>` + NET.blocks.map((b, i) => {
    const pool = b.extras && b.extras.pool ? b.extras.pool.name : '', med = b.extras && b.extras.medianFee != null ? Math.round(b.extras.medianFee * 10) / 10 : null;
    return `<div class="blk${i === 0 && fresh ? ' new' : ''}" data-ts="${b.timestamp}"><b>${b.height.toLocaleString('en-US')}</b><small class="ago">${ago(Date.now() / 1000 - b.timestamp)}</small><small>${b.tx_count.toLocaleString('en-US')} payments</small>${med != null ? `<small>~${med} sat/vB</small>` : ''}${pool ? `<small>${esc(pool)}</small>` : ''}</div>`;
  }).join('');
  const f = NET.fees, d = NET.diff, tip = NET.tip, left = 1050000 - tip, per = d && d.timeAvg ? d.timeAvg : 600000, hDate = new Date(Date.now() + left * per);
  const pay = (r) => money(sats(r * 140)), sup = supplyAt(tip);
  const tiles = [
    ['Fee to get in fast', `${f.fastestFee} sat/vB`, `A simple payment costs about ${pay(f.fastestFee)}; within an hour about ${pay(f.hourFee)}`],
    ['Next halving', `${left.toLocaleString('en-US')} blocks`, `About ${hDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}, when the reward drops to 1.5625 BTC`],
    ['Mining power', NET.hr ? `${Math.round(NET.hr.currentHashrate / 1e18).toLocaleString('en-US')} EH/s` : 'n/a', 'Guesses per second, in billions of billions, over the last 3 days'],
    ['Next difficulty change', d ? `${d.difficultyChange > 0 ? '+' : ''}${d.difficultyChange.toFixed(1)}%` : 'n/a', d ? `In ${d.remainingBlocks.toLocaleString('en-US')} blocks, about ${new Date(d.estimatedRetargetDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''],
    ['Bitcoin mined', `${(sup / 1e6).toFixed(3)}M`, `${(sup / 21e4).toFixed(2)}% of the 21 million that will ever exist`],
    ['Waiting to be mined', NET.mp ? `${NET.mp.count.toLocaleString('en-US')}` : 'n/a', NET.mp ? `payments, about ${(NET.mp.vsize / 1e6).toFixed(1)} MB` : ''],
    ['Block height', tip.toLocaleString('en-US'), 'Blocks found since 3 Jan 2009'],
    ['One block\u2019s new coins', '3.125 BTC', `Worth ${money(3.125 * P)} at today\u2019s price`],
  ];
  $('ntiles').innerHTML = tiles.map(([k, b, t]) => `<div><small>${esc(k)}</small><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join('');
  drawSupply();
  $('netnote').textContent = `Live from mempool.space, last checked ${new Date(NET.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. It checks again every minute while the page is open.`;
  netClock();
}

// ----- Beat the model: a weekly guessing game kept on this device -----
const GKEY = 'btc-guess-v1';
const gLoad = () => { try { return JSON.parse(localStorage.getItem(GKEY)) || []; } catch (e) { return []; } };
const gSave = (a) => { try { localStorage.setItem(GKEY, JSON.stringify(a)); } catch (e) {} };
function gTarget() { const today = M.dayOf(new Date().toISOString().slice(0, 10)); let d = today + 2; while (new Date(M.GENESIS + d * M.DAY).getUTCDay() !== 6) d++; return d; }
function drawGame() {
  const all = gLoad(), tgt = gTarget(), open = all.find((g) => g.t === tgt), mid = Math.pow(10, M.forecast(S, LAST, Math.max(2, tgt - LAST)).bl.at.mid);
  const when = fmtDate(M.isoOf(tgt));
  $('gamebox').innerHTML = `<div class="guess"><p>Your guess for the close on Saturday ${esc(when)} (UTC). The model's middle is <b>${esc(money(open ? open.m : mid))}</b>.${open ? ` Your guess is in: <b>${esc(money(open.g))}</b>. You can change it until Thursday.` : ''}</p><label>My guess (${curLab()})<input type="number" id="gin" min="1" step="100" inputmode="numeric" value="${open ? Math.round(open.g * CUR.rate) : ''}"></label><button type="button" id="gbtn">${open ? 'Change my guess' : 'Lock in my guess'}</button></div>`;
  $('gbtn').onclick = () => { const v = +$('gin').value / CUR.rate; if (!(v > 0)) { $('gamenote').textContent = 'Type a price first.'; return; } const a = gLoad().filter((g) => g.t !== tgt); a.push({ t: tgt, g: Math.round(v), m: Math.round(open ? open.m : mid), at: new Date().toISOString().slice(0, 10) }); gSave(a); tk('guess-locked'); drawGame(); };
  const done = all.filter((g) => g.t <= CLOSE).sort((a, b) => b.t - a.t);
  let wins = 0, streak = 0, run = true;
  const rows = done.map((g) => { const a = Math.pow(10, S.at(g.t)), me = Math.abs(g.g - a) / a, mo = Math.abs(g.m - a) / a, win = me < mo; if (win) wins++; if (run && win) streak++; else run = false; return `<tr><td class="l">${esc(fmtDate(M.isoOf(g.t)))}</td><td>${esc(money(a))}</td><td>${esc(money(g.g))}, off ${Math.round(me * 100)}%</td><td>${esc(money(g.m))}, off ${Math.round(mo * 100)}%</td><td class="${win ? 'up' : 'dn'}">${win ? 'You' : 'Model'}</td></tr>`; });
  $('gametab').innerHTML = done.length ? '<thead><tr><th class="l">Week</th><th>Close</th><th>You</th><th>Model</th><th>Closer</th></tr></thead><tbody>' + rows.slice(0, 8).join('') + '</tbody>' : '';
  $('shareguess').hidden = !open;
  $('gamenote').textContent = done.length ? `You beat the model in ${wins} of ${done.length} week${done.length === 1 ? '' : 's'}${streak > 1 ? `, and ${streak} in a row right now` : ''}. Results arrive with each Sunday price refresh.` : 'Results arrive with the Sunday price refresh after each Saturday close.';
}

// ----- Nasi lemak index -----
let RMI = null, NASI = null;
function drawNasi() {
  if (!RMI) { $('nasinote').textContent = 'The ringgit price data couldn\u2019t be loaded.'; return; }
  const fx = (ym) => RMI.fx[ym] || RMI.fx[RMI.fxLast], gold = (ym) => RMI.gold[ym] || RMI.gold[RMI.goldLast];
  const yr = Object.keys(RMI.plate).map(Number), thisYear = +M.isoOf(LAST).slice(0, 4);
  const Pnow = Math.pow(10, S.at(LAST)), fxNow = FX.rate, plateNow = +$('plate').value > 0 ? +$('plate').value : RMI.plate[String(thisYear)] || 3.7;
  const btcYear = (y) => { let s = 0, n = 0; for (let d = Math.max(S.day0, M.dayOf(y + '-01-01')); d <= Math.min(LAST, M.dayOf(y + '-12-31')); d++) { s += Math.pow(10, S.at(d)); n++; } return n ? s / n : NaN; };
  const fxYear = (y) => { const v = Object.entries(RMI.fx).filter(([k]) => k.startsWith(y + '-')).map(([, v]) => v); return v.length ? v.reduce((a, b) => a + b) / v.length : fxNow; };
  const pts = yr.filter((y) => y < thisYear).map((y) => [y, RMI.plate[String(y)] / (btcYear(y) * fxYear(y)) * 1e8]);
  pts.push([thisYear, plateNow / (Pnow * fxNow) * 1e8]);
  const satsNow = pts[pts.length - 1][1], first = pts[0];
  NASI = { now: satsNow, then: first[1], year: first[0], plate: plateNow };
  $('nasiTitle').textContent = `A plate of nasi lemak costs about ${Math.round(satsNow).toLocaleString('en-US')} sats today`;
  $('nasik').innerHTML = [[`${Math.round(satsNow).toLocaleString('en-US')} sats`, `for a RM${plateNow.toFixed(2)} plate at today\u2019s price`], [`${Math.round(first[1]).toLocaleString('en-US')} sats`, `for the same plate in ${first[0]} at that year\u2019s average price`], [`${Math.round(1e8 / satsNow).toLocaleString('en-US')} plates`, 'for one whole bitcoin today'], [`RM${RMI.plate[String(thisYear - 1)].toFixed(2)}`, `average plate price in ${thisYear - 1} (DOSM)`]].map(([b, t]) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join('');
  // chart: sats per plate, log scale bars
  const svg = $('nasichart'); svg.replaceChildren(); const W = svg.clientWidth, H = svg.clientHeight;
  if (W) {
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const L = 54, R = 8, T = 14, B = 26, lo = Math.floor(Math.log10(Math.min(...pts.map((p) => p[1])))), hi = Math.ceil(Math.log10(Math.max(...pts.map((p) => p[1]))));
    const y = (v) => T + (hi - Math.log10(v)) / (hi - lo) * (H - T - B), bw = (W - L - R) / pts.length;
    for (let e = lo; e <= hi; e++) { el('line', { x1: L, x2: W - R, y1: y(Math.pow(10, e)), y2: y(Math.pow(10, e)), stroke: 'var(--line)' }, svg); el('text', { x: L - 6, y: y(Math.pow(10, e)) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)' }, svg, e >= 6 ? Math.pow(10, e - 6) + 'M' : e >= 3 ? Math.pow(10, e - 3) + 'k' : String(Math.pow(10, e))); }
    pts.forEach(([yy, v], i) => { const x0 = L + bw * i; el('rect', { x: x0 + bw * 0.15, y: y(v), width: bw * 0.7, height: H - B - y(v), fill: i === pts.length - 1 ? 'var(--acc)' : 'var(--ink)', 'fill-opacity': i === pts.length - 1 ? 1 : 0.55 }, svg); if (W > 520 || i % 2 === 0 || i === pts.length - 1) el('text', { x: x0 + bw / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--mute)' }, svg, W < 520 ? "'" + String(yy).slice(2) : yy); });
    const tip = $('tip8');
    svg.onpointermove = svg.onpointerdown = (e) => { const r = svg.getBoundingClientRect(), px = e.clientX - r.left, i = Math.max(0, Math.min(pts.length - 1, Math.floor((px - L) / bw))), [yy, v] = pts[i]; tip.innerHTML = `<b>${yy === thisYear ? 'Today' : yy}</b><br>${Math.round(v).toLocaleString('en-US')} sats<br>Plate RM${(yy === thisYear ? plateNow : RMI.plate[String(yy)]).toFixed(2)}`; tip.style.display = 'block'; tip.style.left = Math.min(Math.max(0, px + 12), r.width - tip.offsetWidth) + 'px'; tip.style.top = '8px'; };
    svg.onpointerleave = () => { tip.style.display = 'none'; };
  }
  // RM1,000 table
  const sel = $('nasiy'); if (!sel.options.length) { for (let y2 = 2013; y2 < thisYear; y2++) sel.add(new Option(y2, y2)); sel.value = '2016'; }
  const y0 = +sel.value, ym = y0 + '-01', d0 = M.dayOf(y0 + '-01-01'), plate0 = RMI.plate[String(y0)];
  const btcRM0 = Math.pow(10, S.at(d0)) * fx(ym), goldRM0 = gold(ym) * fx(ym), goldNow = gold(RMI.goldLast) * fxNow;
  const rows = [['Kept as cash', 1000], ['Gold', 1000 / goldRM0 * goldNow], ['Bitcoin', 1000 / btcRM0 * Pnow * fxNow]];
  const RM = (v) => 'RM' + Math.round(v).toLocaleString('en-US');
  $('nasitab').innerHTML = `<thead><tr><th>Kept as</th><th>Worth today</th><th>Plates then</th><th>Plates today</th></tr></thead><tbody>` + rows.map(([k, v]) => `<tr${k === 'Bitcoin' ? ' class="hl"' : ''}><td>${k}</td><td>${RM(v)}</td><td>${Math.round(1000 / plate0).toLocaleString('en-US')}</td><td>${Math.round(v / plateNow).toLocaleString('en-US')}</td></tr>`).join('') + '</tbody>';
  $('nasinote').textContent = `Plate prices: RM${RMI.anchors[0][1].toFixed(2)} in ${RMI.anchors[0][0]} and RM${RMI.anchors[1][1].toFixed(2)} in ${RMI.anchors[1][0]} are DOSM averages as reported by The Star; other years are estimated from Malaysia's consumer prices (World Bank, to ${RMI.cpiLast}), so earlier years are rough. Ringgit rates are US Federal Reserve monthly averages and gold prices are monthly averages to ${fmtDate(RMI.goldLast + '-01').replace(/^1 /, '')}. Cash in a bank would also have earned some interest, which is left out. Past results don't show what comes next.`;
}

// ----- Share picture: today's outlook as an image -----
const TT = (t) => (LANG !== 'en' && typeof tr === 'function' && tr(t)) || t;
const SATS = () => LANG === 'zh' ? '\u8061' : ' sats';
function cardText(g, t, x, y, w, lh) { const words = t.split(LANG === 'zh' ? '' : ' '), sep = LANG === 'zh' ? '' : ' '; let line = ''; for (const wd of words) { if (line && g.measureText(line + wd).width > w) { g.fillText(line, x, y); line = ''; y += lh; } line += wd + sep; } g.fillText(line, x, y); return y; }
function cardFoot(g, F, H) { g.fillStyle = '#f7931a'; g.font = `700 30px ${F}`; g.fillText('bitcoin.kheai.com', 64, H - 60); g.fillStyle = '#8a8a8a'; g.font = `400 24px ${F}`; g.fillText(TT('Past patterns, not promises. Not financial advice.'), 64, H - 24); }
function nasiCard() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080; const g = c.getContext('2d'), F = 'Archivo, system-ui, sans-serif', N = NASI;
  g.fillStyle = '#111'; g.fillRect(0, 0, 1080, 1080); g.fillStyle = '#f7931a'; g.fillRect(0, 0, 1080, 14);
  g.fillStyle = '#f4f4f4'; g.font = `800 60px ${F}`; g.fillText(TT('The nasi lemak index'), 64, 120);
  g.fillStyle = '#b9b9b9'; g.font = `400 32px ${F}`; g.fillText(I18.locDate(fmtDate(M.isoOf(LAST)), LANG), 64, 170);
  g.fillStyle = '#f7931a'; g.font = `800 120px ${F}`; g.fillText(Math.round(N.now).toLocaleString('en-US') + SATS(), 64, 320);
  g.fillStyle = '#d6d6d6'; g.font = `400 38px ${F}`; cardText(g, TT(`for a RM${N.plate.toFixed(2)} plate of nasi lemak today`), 64, 380, 950, 46);
  g.fillStyle = '#f4f4f4'; g.font = `800 84px ${F}`; g.fillText(Math.round(N.then).toLocaleString('en-US') + SATS(), 64, 560);
  g.fillStyle = '#d6d6d6'; g.font = `400 38px ${F}`; cardText(g, TT(`for the same plate in ${N.year} at that year\u2019s average price`), 64, 620, 950, 46);
  g.fillStyle = '#f4f4f4'; g.font = `800 84px ${F}`; g.fillText(Math.round(1e8 / N.now).toLocaleString('en-US'), 64, 790);
  g.fillStyle = '#d6d6d6'; g.font = `400 38px ${F}`; cardText(g, TT('plates for one whole bitcoin today'), 64, 850, 950, 46);
  cardFoot(g, F, 1080); return c;
}
function guessCard() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080; const g = c.getContext('2d'), F = 'Archivo, system-ui, sans-serif';
  const all = gLoad(), tgt = gTarget(), open = all.find((x) => x.t === tgt);
  g.fillStyle = '#111'; g.fillRect(0, 0, 1080, 1080); g.fillStyle = '#f7931a'; g.fillRect(0, 0, 1080, 14);
  g.fillStyle = '#f4f4f4'; g.font = `800 60px ${F}`; g.fillText(TT('Beat the model'), 64, 120);
  g.fillStyle = '#b9b9b9'; g.font = `400 32px ${F}`; cardText(g, TT(`Bitcoin\u2019s close on Saturday ${fmtDate(M.isoOf(tgt))} (UTC)`), 64, 172, 950, 40);
  g.fillStyle = '#d6d6d6'; g.font = `400 40px ${F}`; g.fillText(TT('My guess'), 64, 300);
  g.fillStyle = '#f7931a'; g.font = `800 120px ${F}`; g.fillText(money(open.g), 64, 420);
  g.fillStyle = '#d6d6d6'; g.font = `400 40px ${F}`; g.fillText(TT('The model says'), 64, 540);
  g.fillStyle = '#f4f4f4'; g.font = `800 96px ${F}`; g.fillText(money(open.m), 64, 645);
  const done = all.filter((x) => x.t <= CLOSE); let wins = 0; for (const x of done) { const a = Math.pow(10, S.at(x.t)); if (Math.abs(x.g - a) < Math.abs(x.m - a)) wins++; }
  g.fillStyle = '#d6d6d6'; g.font = `400 38px ${F}`; cardText(g, done.length ? TT(`I beat the model in ${wins} of ${done.length} weeks so far.`) : TT('Can you get closer than the model?'), 64, 780, 950, 46);
  cardFoot(g, F, 1080); return c;
}
async function shareCard(kind) {
  tk('share-' + (kind || 'outlook'));
  const btn = $({ nasi: 'sharenasi', guess: 'shareguess', draw: 'sharedraw', myday: 'sharemd', quiz: 'sharequiz', spiral: 'spishare' }[kind] || 'shareimg'); btn.disabled = true;
  try {
    const name = { nasi: 'nasi-lemak-index.png', guess: 'my-bitcoin-guess.png', draw: 'my-bitcoin-path.png', myday: 'bitcoin-on-my-day.png', quiz: 'my-bitcoin-quiz-score.png', spiral: 'bitcoin-halving-spiral.png' }[kind] || 'bitcoin-outlook.png', label = TT({ nasi: 'The nasi lemak index', guess: 'My bitcoin guess', draw: 'My bitcoin path', myday: 'Bitcoin on my day', quiz: 'Bitcoin history quiz', spiral: 'The halving spiral' }[kind] || 'Bitcoin price outlook');
    const c = kind === 'nasi' ? nasiCard() : kind === 'guess' ? guessCard() : kind === 'draw' ? drawCard() : kind === 'myday' ? mdCard() : kind === 'quiz' ? quizCard() : kind === 'spiral' ? spiralCard() : outlookCard();
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: label }); } catch (e) {} }
    else { const u = URL.createObjectURL(blob), framed = window.top !== window, ov = document.createElement('div'); ov.className = 'picov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Share picture');
      ov.innerHTML = `<div><img alt="${esc(label)}" src="${u}"><p>${framed ? 'Press and hold, or right-click, to save the picture.' : 'Save it, then share it anywhere.'}</p>${framed ? '' : `<a class="btnlink" href="${u}" download="${name}">Save picture</a> `}<button type="button">Close</button></div>`;
      const close = () => { ov.remove(); URL.revokeObjectURL(u); btn.focus(); }; ov.querySelector('button').onclick = close; ov.addEventListener('click', (e) => { if (e.target === ov) close(); }); ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
      document.body.appendChild(ov); (ov.querySelector('a') || ov.querySelector('button')).focus(); }
  } finally { btn.disabled = false; }
}
function outlookCard() {
  {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d'), F = 'Archivo, system-ui, sans-serif';
    const P = Math.pow(10, S.at(LAST)), f = M.forecast(S, LAST, 365, st.damp).bl.at, Q = (v) => money(Math.pow(10, v));
    let ath = S.day0; for (let d = S.day0; d <= CLOSE; d++) if (S.at(d) > S.at(ath)) ath = d;
    g.fillStyle = '#111'; g.fillRect(0, 0, 1080, 1350); g.fillStyle = '#f7931a'; g.fillRect(0, 0, 1080, 14);
    g.fillStyle = '#f4f4f4'; g.font = `800 64px ${F}`; g.fillText(TT('Bitcoin price outlook'), 64, 120);
    g.fillStyle = '#b9b9b9'; g.font = `400 34px ${F}`; g.fillText(I18.locDate(fmtDate(M.isoOf(LAST)), LANG) + (LIVE ? ' · ' + TT('live price') : ''), 64, 172);
    g.fillStyle = '#f7931a'; g.font = `800 112px ${F}`; g.fillText(money(P), 64, 300);
    g.fillStyle = '#d6d6d6'; g.font = `400 36px ${F}`; g.fillText(TT(`${Math.round((1 - P / Math.pow(10, S.at(ath))) * 100)}% below the record of ${money(Math.pow(10, S.at(ath)))}`), 64, 356);
    g.fillStyle = '#f4f4f4'; g.font = `700 40px ${F}`; g.fillText(TT('Most likely in a year'), 64, 440);
    g.fillStyle = '#f7931a'; g.font = `800 56px ${F}`; g.fillText(TT(`${Q(f.lo)} to ${Q(f.hi)}`), 64, 506);
    g.fillStyle = '#d6d6d6'; g.font = `400 36px ${F}`; g.fillText(TT(`middle ${Q(f.mid)}`), 64, 556);
    // chart since 2020 with the forecast fan
    const x0 = 64, x1 = 1016, yTop = 600, yBot = 1000, d0 = M.dayOf('2020-01-01'), d1 = LAST + 365;
    const fan = []; for (let k = 15; k <= 365; k += 10) { const a = M.forecast(S, LAST, k, st.damp).bl.at; fan.push([LAST + k, a]); }
    let lo = Infinity, hi = -Infinity; for (let d = d0; d <= LAST; d += 3) { lo = Math.min(lo, S.at(d)); hi = Math.max(hi, S.at(d)); } for (const [, a] of fan) { lo = Math.min(lo, a.lo); hi = Math.max(hi, a.hi); }
    const X = (d) => x0 + (d - d0) / (d1 - d0) * (x1 - x0), Y = (v) => yBot - (v - lo) / (hi - lo) * (yBot - yTop);
    g.fillStyle = 'rgba(247,147,26,.22)'; g.beginPath(); g.moveTo(X(LAST), Y(S.at(LAST))); for (const [d, a] of fan) g.lineTo(X(d), Y(a.hi)); for (let i = fan.length - 1; i >= 0; i--) g.lineTo(X(fan[i][0]), Y(fan[i][1].lo)); g.closePath(); g.fill();
    g.strokeStyle = '#f4f4f4'; g.lineWidth = 3; g.beginPath(); for (let d = d0; d <= LAST; d += 2) { d === d0 ? g.moveTo(X(d), Y(S.at(d))) : g.lineTo(X(d), Y(S.at(d))); } g.stroke();
    g.strokeStyle = '#f7931a'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(LAST), Y(S.at(LAST))); for (const [d, a] of fan) g.lineTo(X(d), Y(a.mid)); g.stroke();
    g.fillStyle = '#8a8a8a'; g.font = `400 26px ${F}`; for (let yy = 2020; yy <= +M.isoOf(d1).slice(0, 4); yy += 2) g.fillText(String(yy), X(M.dayOf(yy + '-01-01')) - 30, 1040);
    // three facts
    const D = sigData(), on = D.sigs.filter((x) => x.on).length, fs = fallStats(LAST, LAST - 1461, 365);
    const facts = [[`${on} of ${D.sigs.length}`, 'bottom signals showing'], [`${Math.round(fs.p[1] * 100)}%`, 'odds of another 20% fall within a year'], [`Day ${LAST - M.HALVINGS[4].day}`, 'since the April 2024 halving']];
    facts.forEach(([b, t], i) => { const x = 64 + i * 330; g.fillStyle = '#f4f4f4'; g.font = `800 48px ${F}`; g.fillText(TT(b), x, 1130); g.fillStyle = '#b9b9b9'; g.font = `400 26px ${F}`; cardText(g, TT(t), x, 1172, 300, 32); });
    cardFoot(g, F, 1350); return c;
  }
}

// ----- History replay: 2010 to today on the main chart -----
let RP = null;
// ----- Hear bitcoin's history: the replay as sound, pitch following the price (log scale) -----
const SND = { on: false, ctx: null, osc: null, gain: null, lo: 0, hi: 1 };
function sndStart(lo, hi) {
  if (!SND.on) return; sndStop();
  try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; SND.ctx = SND.ctx || new C(); const ctx = SND.ctx; if (ctx.state === 'suspended') ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 0.4); o.connect(g); g.connect(ctx.destination); o.start();
    Object.assign(SND, { osc: o, gain: g, lo, hi }); } catch (e) {}
}
function sndAt(v) { if (!SND.osc) return; try { SND.osc.frequency.setTargetAtTime(110 * Math.pow(2, 3.5 * (v - SND.lo) / (SND.hi - SND.lo)), SND.ctx.currentTime, 0.04); } catch (e) {} }
function sndPing(kind) {
  if (!SND.osc) return;
  try { const ctx = SND.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = kind === 'hv' ? 1320 : kind === true ? 880 : kind === false ? 330 : 587;
    g.gain.setValueAtTime(kind === 'hv' ? 0.09 : 0.05, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (kind === 'hv' ? 0.6 : 0.25)); o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.7); } catch (e) {}
}
function sndStop() { if (!SND.osc) return; try { const t = SND.ctx.currentTime; SND.gain.gain.setTargetAtTime(0, t, 0.08); SND.osc.stop(t + 0.5); } catch (e) {} SND.osc = null; }
function sndToggle() {
  SND.on = !SND.on; tk(SND.on ? 'sound-on' : 'sound-off');
  $('sndbtn').setAttribute('aria-pressed', SND.on ? 'true' : 'false'); $('sndbtn').textContent = SND.on ? 'Sound on' : 'Hear bitcoin\u2019s history';
  if (!SND.on) { sndStop(); return; }
  if (RP) { replayStop(); }
  replayStart();
}

// ----- Replay video: bitcoin since 2010 as a short vertical clip to share -----
let VID = false;
function vidFrame(g, t, D) {
  const W = 720, H = 1280, prog = Math.min(1, t / D.grow), i = Math.max(1, Math.floor(prog * (D.xs.length - 1))), cur = D.xs[i];
  g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, W, H); g.fillStyle = '#f7931a'; g.fillRect(0, 0, W, 12);
  g.textBaseline = 'alphabetic'; g.fillStyle = '#f1f1f1'; g.font = '800 46px system-ui, sans-serif'; g.fillText(TT('Bitcoin since 2010'), 48, 100);
  const day = cur.d, y = new Date(M.GENESIS + day * M.DAY).getUTCFullYear();
  g.fillStyle = '#a3a3a3'; g.font = '600 30px system-ui, sans-serif'; g.fillText(fmtDate(M.isoOf(day)), 48, 150);
  g.fillStyle = '#f7931a'; g.font = '800 110px system-ui, sans-serif'; g.fillText(money(Math.pow(10, cur.v)), 44, 270);
  // chart
  const L = 48, R = 40, T = 340, B = 1010, x = (d) => L + (d - D.d0) / (D.d1 - D.d0) * (W - L - R), yy = (v) => T + (D.hi - v) / (D.hi - D.lo) * (B - T);
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.fillStyle = '#777'; g.font = '500 22px system-ui, sans-serif';
  for (let e = Math.ceil(D.lo); e <= D.hi; e++) { const v = e; g.beginPath(); g.moveTo(L, yy(v)); g.lineTo(W - R, yy(v)); g.stroke(); g.fillText(tickLabel(v + Math.log10(CUR.rate)), L + 4, yy(v) - 6); }
  M.HALVINGS.slice(1, 5).forEach((h) => { if (h.day > day) return; g.strokeStyle = 'rgba(247,147,26,.55)'; g.setLineDash([6, 8]); g.beginPath(); g.moveTo(x(h.day), T); g.lineTo(x(h.day), B); g.stroke(); g.setLineDash([]); g.fillStyle = '#ffb257'; g.font = '600 20px system-ui, sans-serif'; g.fillText(h.date.slice(0, 4), x(h.day) + 6, B - 12); });
  g.strokeStyle = '#f1f1f1'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); for (let k = 0; k <= i; k++) { const p = D.xs[k]; if (k) g.lineTo(x(p.d), yy(p.v)); else g.moveTo(x(p.d), yy(p.v)); } g.stroke();
  g.fillStyle = '#f7931a'; g.beginPath(); g.arc(x(day), yy(cur.v), 9, 0, 7); g.fill();
  // the latest event so far, as a caption
  const ev = D.ev.filter((e) => e.d <= day && e.d > day - 150).pop();
  g.font = '600 28px system-ui, sans-serif'; g.fillStyle = '#cfcfcf';
  if (ev && prog < 1) { const txt = TT(ev.title); let line = '', ly = 1075; for (const w of txt.split(' ')) { if (g.measureText(line + w).width > W - 96) { g.fillText(line, 48, ly); line = ''; ly += 36; } line += w + ' '; } g.fillText(line, 48, ly); }
  if (prog >= 1) {
    const a = Math.min(1, (t - D.grow) / 0.6); g.globalAlpha = a;
    g.fillStyle = 'rgba(247,147,26,.28)'; g.fillRect(W - R - 34, yy(D.fc.hi), 34, yy(D.fc.lo) - yy(D.fc.hi));
    g.fillStyle = '#f1f1f1'; g.font = '700 30px system-ui, sans-serif'; g.fillText(TT('Most likely in a year'), 48, 1070);
    g.fillStyle = '#f7931a'; g.font = '800 44px system-ui, sans-serif'; g.fillText(`${money(Math.pow(10, D.fc.lo))} \u2013 ${money(Math.pow(10, D.fc.hi))}`, 48, 1124);
    g.globalAlpha = 1;
  }
  g.fillStyle = '#f7931a'; g.font = '700 30px system-ui, sans-serif'; g.fillText('bitcoin.kheai.com', 48, 1210);
  g.fillStyle = '#8a8a8a'; g.font = '500 22px system-ui, sans-serif'; g.fillText(TT('Not financial advice'), 48, 1248);
}
async function replayVideo() {
  if (!S || VID) return; VID = true; tk('replay-video');
  const btn = $('vidbtn'), note = $('vidnote'); btn.disabled = true;
  try {
    const xs = []; for (let d = S.day0; d < LAST; d += 3) xs.push({ d, v: S.at(d) }); xs.push({ d: LAST, v: S.at(LAST) });
    const fc = fc1(); let lo = Infinity, hi = -Infinity; for (const p of xs) { lo = Math.min(lo, p.v); hi = Math.max(hi, p.v); } hi = Math.max(hi, fc.hi);
    const D = { xs, d0: S.day0, d1: LAST + 20, lo: lo - 0.1, hi: hi + 0.1, grow: 9, hold: 2.6, fc, ev: EVENTS.map((e) => ({ title: e.title, d: M.dayOf(e.date) })).sort((a, b) => a.d - b.d) };
    const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const g = c.getContext('2d');
    const can = typeof MediaRecorder !== 'undefined' && c.captureStream;
    const type = can ? (['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } }) || '') : '';
    let blob = null, ext = 'png';
    if (can) {
      let rec = null; try { rec = new MediaRecorder(c.captureStream(30), type ? { mimeType: type, videoBitsPerSecond: 2500000 } : {}); } catch (e) { rec = null; }
      if (rec) {
        const chunks = []; rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
        const stopped = new Promise((r) => { rec.onstop = r; });
        vidFrame(g, 0, D); rec.start(250);
        const total = D.grow + D.hold, t0 = performance.now();
        await new Promise((res) => { const step = () => { const t = (performance.now() - t0) / 1000; vidFrame(g, Math.min(t, total), D); note.textContent = `Recording the video, ${Math.max(0, Math.ceil(total - t))} s left.`; if (t < total) requestAnimationFrame(step); else res(); }; requestAnimationFrame(step); });
        rec.stop(); await stopped;
        const mt = (rec.mimeType || type || 'video/webm').split(';')[0];
        if (chunks.length) { blob = new Blob(chunks, { type: mt }); ext = mt.includes('mp4') ? 'mp4' : 'webm'; }
      }
    }
    if (!blob) { vidFrame(g, D.grow + D.hold, D); blob = await new Promise((r) => c.toBlob(r, 'image/png')); ext = 'png'; }
    note.textContent = ext === 'png' ? 'This browser can\u2019t record video, so here\u2019s the picture instead.' : 'Video ready.';
    vidShow(blob, ext);
  } finally { btn.disabled = false; VID = false; }
}
function vidShow(blob, ext) {
  const name = ext === 'png' ? 'bitcoin-since-2010.png' : `bitcoin-since-2010.${ext}`, file = new File([blob], name, { type: blob.type }), u = URL.createObjectURL(blob), framed = window.top !== window;
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  const ov = document.createElement('div'); ov.className = 'picov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Replay video');
  ov.innerHTML = `<div>${ext === 'png' ? `<img alt="Bitcoin since 2010" src="${u}">` : `<video src="${u}" controls playsinline loop muted autoplay style="width:100%;display:block;background:#000"></video>`}<p>${ext === 'png' ? 'This browser can\u2019t record video, so here\u2019s the picture instead.' : 'About 12 seconds of bitcoin since 2010, ready for Reels, TikTok or WhatsApp.'}</p>${canShare ? '<button type="button" data-a="share">Share</button> ' : ''}${framed ? '' : `<a class="btnlink" href="${u}" download="${name}">${ext === 'png' ? 'Save picture' : 'Save video'}</a> `}<button type="button" data-a="close">Close</button></div>`;
  const back = $('vidbtn'), close = () => { ov.remove(); URL.revokeObjectURL(u); back.focus(); };
  ov.querySelector('[data-a="close"]').onclick = close; ov.addEventListener('click', (e) => { if (e.target === ov) close(); }); ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  const sb = ov.querySelector('[data-a="share"]'); if (sb) sb.onclick = async () => { tk('share-video'); try { await navigator.share({ files: [file], title: TT('Bitcoin since 2010') }); } catch (e) {} };
  document.body.appendChild(ov); (sb || ov.querySelector('a') || ov.querySelector('button')).focus();
}

function replayStop() { if (!RP) return; cancelAnimationFrame(RP.raf); RP = null; sndStop(); $('replaybox').hidden = true; $('replay').setAttribute('aria-pressed', 'false'); $('replay').textContent = '\u25b6 Replay history'; }
function replayStart() {
  tk('replay');
  if (RP) { replayStop(); return; }
  const box = $('replaybox'); box.hidden = false; $('replay').setAttribute('aria-pressed', 'true'); $('replay').textContent = '\u25a0 Stop replay';
  const svg = $('rsvg'); svg.replaceChildren(); const W = svg.clientWidth, H = svg.clientHeight; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const d0 = S.day0, d1 = LAST, L = 52, R = 14, T = W < 600 ? 70 : 60, B = 28; let lo = Infinity, hi = -Infinity;
  for (let d = d0; d <= d1; d++) { lo = Math.min(lo, S.at(d)); hi = Math.max(hi, S.at(d)); } lo -= 0.1; hi += 0.15;
  const x = (d) => L + (d - d0) / (d1 - d0) * (W - L - R), y = (v) => T + (hi - v) / (hi - lo) * (H - T - B), off = Math.log10(CUR.rate);
  niceTicks(lo + off, hi + off).filter((v, i, a) => a.length < 9 || Math.abs(v - Math.round(v)) < 1e-9).forEach((v) => { el('line', { x1: L, x2: W - R, y1: y(v - off), y2: y(v - off), stroke: 'var(--line)' }, svg); el('text', { x: L - 6, y: y(v - off) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)' }, svg, tickLabel(v)); });
  const ys = Math.max(1, Math.ceil(17 / (W / 60)));
  for (let yr = 2011; yr <= +M.isoOf(d1).slice(0, 4); yr += ys) el('text', { x: x(M.dayOf(yr + '-01-01')), y: H - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)' }, svg, W < 520 ? "'" + String(yr).slice(2) : yr);
  const lineEl = el('polyline', { fill: 'none', stroke: 'var(--acc)', 'stroke-width': 2.2 }, svg), dots = el('g', {}, svg), head = el('circle', { r: 5, fill: 'var(--acc)', stroke: 'var(--bg)', 'stroke-width': 2 }, svg);
  const step = Math.max(1, Math.floor((d1 - d0) / (W * 1.5))), pts = []; for (let d = d0; d <= d1; d += step) pts.push([d, x(d).toFixed(1) + ',' + y(S.at(d)).toFixed(1)]); pts.push([d1, x(d1).toFixed(1) + ',' + y(S.at(d1)).toFixed(1)]);
  const marks = EVENTS.map((e) => ({ d: M.dayOf(e.date), t: e.title, kind: 'ev', up: e.m30 == null ? null : e.m30 >= 0 })).concat(M.HALVINGS.slice(1).filter((h) => !h.estimate).map((h, i) => ({ d: h.day, t: `${['First', 'Second', 'Third', 'Fourth'][i]} halving: the reward falls to ${h.reward} BTC`, kind: 'hv' }))).filter((m) => m.d >= d0 && m.d <= d1).sort((a, b) => a.d - b.d);
  let ath = d0, scanned = d0; const dur = 22000, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  RP = { raf: 0, t0: performance.now(), mi: 0, pi: 0, s: '' }; sndStart(lo, hi);
  const frame = (now) => {
    if (!RP) return; const t = reduce ? 1 : Math.max(0, Math.min(1, (now - RP.t0) / dur)), dc = Math.round(d0 + (d1 - d0) * t);
    while (RP.pi < pts.length && pts[RP.pi][0] <= dc) { RP.s += pts[RP.pi][1] + ' '; RP.pi++; } lineEl.setAttribute('points', RP.s);
    for (; scanned <= dc; scanned++) if (S.at(scanned) > S.at(ath)) ath = scanned;
    head.setAttribute('cx', x(dc)); head.setAttribute('cy', y(S.at(dc))); sndAt(S.at(dc));
    while (RP.mi < marks.length && marks[RP.mi].d <= dc) { const m = marks[RP.mi++]; sndPing(m.kind === 'hv' ? 'hv' : m.up);
      if (m.kind === 'hv') { el('line', { x1: x(m.d), x2: x(m.d), y1: T, y2: H - B, stroke: 'var(--acc2)', 'stroke-dasharray': '3 4', class: 'pop' }, dots); }
      else el('circle', { cx: x(m.d), cy: y(S.at(m.d)), r: 4.5, fill: m.up == null ? 'var(--mute)' : m.up ? 'var(--up)' : 'var(--dn)', stroke: 'var(--bg)', 'stroke-width': 1.5, class: 'pop' }, dots);
      if (!reduce) $('rev').textContent = `${fmtDate(M.isoOf(m.d))}: ${m.t}`; }
    $('ryear').textContent = M.isoOf(dc).slice(0, 4); $('rprice').textContent = money(Math.pow(10, S.at(dc)));
    $('rath').textContent = dc === ath ? 'New record' : `${Math.round((1 - Math.pow(10, S.at(dc) - S.at(ath))) * 100)}% below the record`;
    if (t < 1) RP.raf = requestAnimationFrame(frame);
    else { $('rev').textContent = `${fmtDate(M.isoOf(d1))}: ${money(Math.pow(10, S.at(d1)))}, after ${marks.filter((m) => m.kind === 'hv').length} halvings and ${marks.filter((m) => m.kind === 'ev').length} of the app's events.`; $('replay').textContent = '\u25b6 Replay again'; $('replay').setAttribute('aria-pressed', 'false'); RP.done = true; }
  };
  RP.raf = requestAnimationFrame(frame);
}

// ----- Daily moves heatmap -----
let DAYS_ALL = false;
function dayMoves() { const out = new Map(); for (let d = Math.max(S.day0 + 1, M.dayOf('2013-01-01')); d <= CLOSE; d++) out.set(d, Math.pow(10, S.at(d) - S.at(d - 1)) - 1); return out; }
function drawDays() {
  const svg = $('dayschart'); svg.replaceChildren(); const W = svg.clientWidth; if (!W) return;
  const mv = dayMoves(), lastY = +M.isoOf(CLOSE).slice(0, 4), years = []; for (let y = lastY; y >= (DAYS_ALL ? 2013 : lastY - 2); y--) years.push(y);
  const LBL = 40, cs = Math.max(4, Math.min(16, Math.floor((W - LBL) / 53))), gap = cs > 6 ? 1.5 : 1, blockH = 7 * cs + 22, H = years.length * blockH;
  svg.style.height = H + 'px'; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const cells = [];
  years.forEach((yr, bi) => {
    const top = bi * blockH + 16, jan1 = M.dayOf(yr + '-01-01'), wd0 = new Date(M.GENESIS + jan1 * M.DAY).getUTCDay();
    el('text', { x: 0, y: top + 3.5 * cs + 4, 'font-size': 13, 'font-weight': 700, fill: 'var(--ink)' }, svg, yr);
    const g = el('g', {}, svg);
    for (let d = jan1; d <= Math.min(CLOSE, M.dayOf(yr + '-12-31')); d++) {
      const v = mv.get(d); if (v == null) continue; const i = d - jan1 + wd0, c = Math.floor(i / 7), r = i % 7, a = Math.min(1, 0.18 + Math.abs(v) / 0.08 * 0.82);
      const cx = LBL + c * cs, cy = top + r * cs; cells.push([cx, cy, d, v]);
      el('rect', { x: cx, y: cy, width: cs - gap, height: cs - gap, fill: Math.abs(v) < 0.0005 ? 'var(--line)' : v > 0 ? 'var(--up)' : 'var(--dn)', 'fill-opacity': Math.abs(v) < 0.0005 ? 1 : a.toFixed(2) }, g);
    }
    for (let m = 0; m < 12; m += (cs < 8 ? 3 : 1)) { const dm = M.dayOf(`${yr}-${String(m + 1).padStart(2, '0')}-01`), c = Math.floor((dm - jan1 + wd0) / 7); el('text', { x: LBL + c * cs, y: top - 4, 'font-size': 11, fill: 'var(--mute)' }, svg, new Date(Date.UTC(2000, m, 1)).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })); }
  });
  const tip = $('tip9');
  svg.onpointermove = svg.onpointerdown = (e) => { const r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; const hit = cells.find(([cx, cy]) => px >= cx && px < cx + cs && py >= cy && py < cy + cs); if (!hit) { tip.style.display = 'none'; return; } tip.innerHTML = `<b>${esc(fmtDate(M.isoOf(hit[2])))}</b><br>${pct(hit[3])} · ${money(Math.pow(10, S.at(hit[2])))}`; tip.style.display = 'block'; tip.style.left = Math.min(Math.max(0, px + 12), r.width - tip.offsetWidth) + 'px'; tip.style.top = Math.max(0, py - 50) + 'px'; };
  svg.onpointerleave = () => { tip.style.display = 'none'; };
  const all = [...mv.entries()], up = all.filter(([, v]) => v > 0).length, best = all.reduce((a, b) => b[1] > a[1] ? b : a), worst = all.reduce((a, b) => b[1] < a[1] ? b : a), big = all.filter(([, v]) => Math.abs(v) >= 0.1).length;
  const bigLast = all.filter(([d, v]) => Math.abs(v) >= 0.1 && d > CLOSE - 1461).length;
  $('daysk').innerHTML = [[`${Math.round(up / all.length * 100)}%`, `of days since 2013 closed higher`], [pct(best[1]), `best day, ${fmtDate(M.isoOf(best[0]))}`], [pct(worst[1]), `worst day, ${fmtDate(M.isoOf(worst[0]))}`], [`${big} days`, `moved 10% or more, ${bigLast} of them in the last four years`]].map(([b, t]) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join('');
  $('daysmore').textContent = DAYS_ALL ? 'Show the last 3 years' : 'Show every year since 2013';
}

// ----- RM1,000 in bitcoin, gold, US shares or cash -----
const VSC = { btc: 'var(--acc)', gold: 'var(--gold)', sp: 'var(--blue)', cash: 'var(--mute)', real: 'var(--mute)' };
function vsData(y0) {
  const fx = (ym) => RMI.fx[ym] || RMI.fx[RMI.fxLast], cpiY = (y) => RMI.cpi[String(Math.min(y, +RMI.cpiLast))];
  const months = []; for (let y = y0; y <= +M.isoOf(LAST).slice(0, 4); y++) for (let m = 1; m <= 12; m++) { const ym = `${y}-${String(m).padStart(2, '0')}`; if (M.dayOf(ym + '-01') > CLOSE) break; months.push(ym); }
  const val = { btc: (ym) => Math.pow(10, S.at(M.dayOf(ym + '-01'))) * fx(ym), gold: (ym) => RMI.gold[ym] && RMI.gold[ym] * fx(ym), sp: (ym) => RMI.sp[ym] && RMI.sp[ym] * fx(ym), cash: () => 1, real: (ym) => cpiY(y0) / cpiY(+ym.slice(0, 4)) };
  const now = { btc: Math.pow(10, S.at(LAST)) * FX.rate, gold: RMI.gold[RMI.goldLast] * FX.rate, sp: RMI.sp[RMI.spLast] * FX.rate, cash: 1, real: cpiY(y0) / cpiY(9999) };
  const base = {}; for (const k in val) base[k] = val[k](months[0]);
  const series = {}; for (const k in val) { series[k] = months.map((ym) => { const v = val[k](ym); return v ? [M.dayOf(ym + '-01'), 1000 * (k === 'real' ? v : v / base[k])] : null; }).filter(Boolean); series[k].push([LAST, 1000 * (k === 'real' ? now.real : now[k] / base[k])]); }
  return series;
}
function drawVS() {
  if (!RMI || !RMI.sp) { $('vsnote').textContent = 'The comparison data couldn\u2019t be loaded.'; return; }
  const sel = $('vsy'), thisYear = +M.isoOf(LAST).slice(0, 4); if (!sel.options.length) { for (let y = 2013; y < thisYear; y++) sel.add(new Option(y, y)); sel.value = '2018'; }
  const y0 = +sel.value, ser = vsData(y0), NAMES = { btc: 'Bitcoin', gold: 'Gold', sp: 'US shares (S&P 500)', cash: 'Cash', real: 'Cash, after price rises' };
  const endv = (k) => 'RM' + Math.round(ser[k][ser[k].length - 1][1]).toLocaleString('en-US');
  $('vsTitle').textContent = `RM1,000 in bitcoin from 1 January ${y0} is worth ${endv('btc')} today, against ${endv('sp')} in US shares and ${endv('gold')} in gold`;
  const svg = $('vschart'); svg.replaceChildren(); const W = svg.clientWidth, H = svg.clientHeight;
  if (W) {
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); const L = 58, R = W < 520 ? 62 : 150, T = 14, B = 26, d0 = ser.btc[0][0], d1 = LAST;
    let lo = Infinity, hi = -Infinity; for (const k in ser) for (const [, v] of ser[k]) { lo = Math.min(lo, Math.log10(v)); hi = Math.max(hi, Math.log10(v)); } lo -= 0.05; hi += 0.05;
    const x = (d) => L + (d - d0) / (d1 - d0) * (W - L - R), y = (v) => T + (hi - Math.log10(v)) / (hi - lo) * (H - T - B);
    niceTicks(lo, hi).forEach((v) => { el('line', { x1: L, x2: W - R, y1: y(Math.pow(10, v)), y2: y(Math.pow(10, v)), stroke: 'var(--line)' }, svg); const p = Number(Math.pow(10, v).toPrecision(2)); el('text', { x: L - 6, y: y(Math.pow(10, v)) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)' }, svg, 'RM' + (p >= 1e6 ? p / 1e6 + 'M' : p >= 1000 ? p / 1000 + 'k' : p)); });
    for (let yr = y0 + 1; yr <= thisYear; yr += Math.max(1, Math.ceil((thisYear - y0) / (W / 70)))) el('text', { x: x(M.dayOf(yr + '-01-01')), y: H - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)' }, svg, yr);
    const ends = [];
    for (const k of ['real', 'cash', 'gold', 'sp', 'btc']) { el('polyline', { points: ser[k].map(([d, v]) => `${x(d).toFixed(1)},${y(v).toFixed(1)}`).join(' '), fill: 'none', stroke: VSC[k], 'stroke-width': k === 'btc' ? 2.6 : 2, 'stroke-dasharray': k === 'real' ? '5 4' : null }, svg); const v = ser[k][ser[k].length - 1][1]; ends.push([k, y(v), v]); }
    ends.sort((a, b) => a[1] - b[1]); for (let i = 1; i < ends.length; i++) if (ends[i][1] - ends[i - 1][1] < 15) ends[i][1] = ends[i - 1][1] + 15;
    for (const [k, yy, v] of ends) el('text', { x: W - R + 6, y: yy + 4, 'font-size': 12, 'font-weight': k === 'btc' ? 700 : 400, fill: VSC[k] === 'var(--mute)' ? 'var(--mute)' : VSC[k] }, svg, W < 520 ? { btc: 'BTC', gold: 'Gold', sp: 'S&P', cash: 'Cash', real: 'Real' }[k] : `${NAMES[k].replace(' (S&P 500)', '').replace(', after price rises', ' (real)')} RM${Math.round(v).toLocaleString('en-US')}`);
    const tip = $('tip10');
    svg.onpointermove = svg.onpointerdown = (e) => { const r = svg.getBoundingClientRect(), px = e.clientX - r.left, d = d0 + (px - L) / (W - L - R) * (d1 - d0); if (d < d0 || d > d1) { tip.style.display = 'none'; return; } const at = (k) => { const s = ser[k]; let best = s[0]; for (const p of s) if (Math.abs(p[0] - d) < Math.abs(best[0] - d)) best = p; return best; }; const b = at('btc'); tip.innerHTML = `<b>${esc(fmtDate(M.isoOf(b[0])))}</b>` + ['btc', 'sp', 'gold', 'real'].map((k) => `<br>${esc(NAMES[k])}: RM${Math.round(at(k)[1]).toLocaleString('en-US')}`).join(''); tip.style.display = 'block'; tip.style.left = Math.min(Math.max(0, px + 12), r.width - tip.offsetWidth) + 'px'; tip.style.top = '8px'; };
    svg.onpointerleave = () => { tip.style.display = 'none'; };
  }
  const dd = (s) => { let pk = 0, worst = 0; for (const [, v] of s) { pk = Math.max(pk, v); worst = Math.min(worst, v / pk - 1); } return worst; };
  $('vstab').innerHTML = '<thead><tr><th>Kept as</th><th>Worth today</th><th>Change</th><th>Worst fall along the way</th></tr></thead><tbody>' + ['btc', 'sp', 'gold', 'cash', 'real'].map((k) => { const v = ser[k][ser[k].length - 1][1]; return `<tr${k === 'btc' ? ' class="hl"' : ''}><td><i class="sw" style="background:${VSC[k]}"></i>${esc(NAMES[k])}</td><td>RM${Math.round(v).toLocaleString('en-US')}</td><td>${pct(v / 1000 - 1)}</td><td>${k === 'cash' || k === 'real' ? '\u2013' : pct(dd(ser[k]))}</td></tr>`; }).join('') + '</tbody>';
  $('vsnote').textContent = `Everything is in ringgit at the monthly average rate, so a weaker ringgit lifts all three. Bitcoin uses the close on the 1st of each month; gold and the S&P 500 use monthly averages (gold to ${fmtDate(RMI.goldLast + '-01').replace(/^1 /, '')}), and the last point uses today's prices where known. The S&P 500 line leaves out dividends, which would add about 1 to 2% a year. "Cash, after price rises" is what RM1,000 still buys, from Malaysia's consumer prices (World Bank, to ${RMI.cpiLast}). The KLCI and fixed deposits are left out because no free data with a clear licence could be found. Worst falls are measured month to month, so daily dips were deeper. Past results don't show what comes next.`;
}

// ----- Price alerts while the page is open -----
const AKEY = 'btc-alerts-v1';
let ALERTS = (() => { try { return JSON.parse(localStorage.getItem(AKEY)) || []; } catch (e) { return []; } })(), aTimer = 0;
const aSave = () => { try { localStorage.setItem(AKEY, JSON.stringify(ALERTS)); } catch (e) {} };
function drawAlerts() {
  $('alabel').textContent = `Price (${curLab()})`;
  $('alist').innerHTML = ALERTS.map((a, i) => `<li>${a.dir === 'above' ? 'Above' : 'Below'} <b>${esc(money(a.usd))}</b>${a.hit ? ` <span class="${a.dir === 'above' ? 'up' : 'dn'}">reached ${esc(fmtDate(a.hit))}</span>` : ''} <button type="button" data-ai="${i}">Remove</button></li>`).join('');
  const on = ALERTS.filter((a) => !a.hit).length;
  if (!$('anote').dataset.msg) $('anote').textContent = on ? `Watching ${on} alert${on > 1 ? 's' : ''}: the price is checked every minute while this page is open.` : 'No alerts set.';
  clearInterval(aTimer); if (on) aTimer = setInterval(() => { if (!document.hidden) checkAlerts(); }, 60000);
}
async function notify(text) {
  if (LANG !== 'en') text = tr(text) || text; $('anote').dataset.msg = '1'; $('anote').textContent = text; if (!/^\u{1F514}/u.test(document.title)) document.title = '\u{1F514} ' + document.title;
  try { if ('Notification' in window && Notification.permission === 'granted') { const r = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (r) r.showNotification(LANG !== 'en' ? tr('Bitcoin price alert') : 'Bitcoin price alert', { body: text, icon: 'icon-192.png', tag: 'btc-alert' }); else new Notification(LANG !== 'en' ? tr('Bitcoin price alert') : 'Bitcoin price alert', { body: text, icon: 'icon-192.png' }); } } catch (e) {}
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
}
async function checkAlerts(p) {
  if (p == null) { const live = await livePrice(); if (!live) return; p = live.price; }
  let fired = false;
  for (const a of ALERTS) if (!a.hit && ((a.dir === 'above' && p >= a.usd) || (a.dir === 'below' && p <= a.usd))) { a.hit = new Date().toISOString().slice(0, 10); fired = true; notify(`Bitcoin is ${money(p)}, ${a.dir} your ${money(a.usd)} alert.`); }
  if (fired) { aSave(); drawAlerts(); }
}
function addAlert() {
  tk('alert-set');
  const v = +$('aprice').value / CUR.rate, dir = $('adir').value; $('anote').dataset.msg = '';
  if (!(v > 0)) { $('anote').textContent = 'Type a price first.'; return; }
  const now = LIVE ? LIVE.price : Math.pow(10, S.at(LAST));
  if ((dir === 'above' && now >= v) || (dir === 'below' && now <= v)) { $('anote').dataset.msg = '1'; $('anote').textContent = `Bitcoin is already ${dir} ${money(v)} (${money(now)} now), so that alert would go off at once.`; return; }
  ALERTS.push({ dir, usd: Math.round(v), set: new Date().toISOString().slice(0, 10) }); aSave(); $('aprice').value = ''; drawAlerts();
  if ('Notification' in window && Notification.permission === 'default') try { Notification.requestPermission().then(() => {}); } catch (e) {}
}

// ----- Language switch -----
const I18 = window.BTCI18N; let LANG = 'en', DICT = null, MO = null;
const LNOTE = { ms: 'Terjemahan ini dibuat dengan AI dan belum disemak oleh penutur asli. Sesetengah nota panjang masih dalam bahasa Inggeris.', zh: '此翻译由AI完成，尚待母语人士审阅。部分较长的说明仍为英文。' };
function tr(s) { const { key, vals } = I18.template(s); const t = DICT && DICT[key]; return t == null ? null : I18.tidy(t.replace(/\{(\d+)\}/g, (_, i) => vals[+i] == null ? '' : I18.loc(vals[+i], LANG)), LANG); }
function trNode(n) {
  if (n.nodeType === 3) { const p = n.parentNode, raw = n.textContent; if (!p || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || !/[A-Za-z]{2}/.test(raw)) return; const out = tr(raw); if (out != null && out !== raw.trim()) n.textContent = raw.match(/^\s*/)[0] + out + raw.match(/\s*$/)[0]; return; }
  if (n.nodeType !== 1 || n.hasAttribute('data-noi18n')) return;
  for (const a of ['aria-label', 'title', 'placeholder', 'alt']) { const v = n.getAttribute(a); if (v) { const o = tr(v); if (o != null) n.setAttribute(a, o); } }
  n.childNodes.forEach(trNode);
}
async function setLang(l, fromLoad) {
  if (!fromLoad) tk('language-' + l);
  if (!fromLoad) {
    try { localStorage.setItem('btc-lang', l); } catch (e) {}
    if (CANPAGES) { if (l !== PAGELANG) location.href = (ROOT || './') + (l === 'en' ? '' : l + '/') + '#' + viewHash(); return; }
    if (l !== LANG) location.reload(); return;
  }
  if (l === 'en' || l === LANG) return;
  try { DICT = await (await fetch(ROOT + 'lang/' + l + '.json', { cache: 'no-cache' })).json(); } catch (e) { return; }
  LANG = l; document.documentElement.lang = l === 'zh' ? 'zh-Hans' : 'ms';
  for (const b of document.querySelectorAll('#langseg button')) b.setAttribute('aria-pressed', b.dataset.lang === l ? 'true' : 'false');
  $('langnote').textContent = LNOTE[l]; $('langnote').hidden = false;
  trNode(document.body); document.title = tr(document.title) || document.title;
  MO = new MutationObserver((ms) => { MO.disconnect(); for (const m of ms) { if (m.type === 'characterData') trNode(m.target); else m.addedNodes.forEach(trNode); } MO.observe(document.body, { childList: true, subtree: true, characterData: true }); });
  MO.observe(document.body, { childList: true, subtree: true, characterData: true });
}

// Charts by keyboard: arrow keys move a cursor across the chart and read the values aloud.
function chartKeys() {
  for (const svg of document.querySelectorAll('.chartbox svg')) {
    if (svg.dataset.kb) continue; svg.dataset.kb = '1'; svg.tabIndex = 0;
    svg.setAttribute('aria-roledescription', 'chart'); svg.setAttribute('aria-describedby', 'kbhint');
    let kx = null;
    const show = () => { const r = svg.getBoundingClientRect(); if (!svg.onpointermove) return; svg.onpointermove({ clientX: r.left + kx, clientY: r.top + r.height / 2, target: svg }); const tip = svg.parentElement.querySelector('.tip'); if (tip && tip.style.display !== 'none') $('srlive').textContent = tip.innerText || tip.textContent; };
    svg.addEventListener('keydown', (e) => {
      const W = svg.getBoundingClientRect().width || svg.clientWidth, step = W / 60;
      if (kx == null) kx = W - 20;
      if (e.key === 'ArrowLeft') kx = Math.max(50, kx - (e.shiftKey ? step * 5 : step));
      else if (e.key === 'ArrowRight') kx = Math.min(W - 10, kx + (e.shiftKey ? step * 5 : step));
      else if (e.key === 'Home') kx = 50; else if (e.key === 'End') kx = W - 10;
      else if (e.key === 'Escape') { if (svg.onpointerleave) svg.onpointerleave(); return; } else return;
      e.preventDefault(); show();
    });
    svg.addEventListener('blur', () => { if (svg.onpointerleave) svg.onpointerleave(); });
  }
}

function render() { $('asofOut').textContent = fmtDate(M.isoOf(st.asOf)); $('dampOut').textContent = Math.round(st.damp * 100) + '%'; drawMain(); drawTable(); drawOdds(); fallOdds(); saveHash(); }

// Sharable links: the view lives in the address as #v-h365-bl-z2020[-a20250117][-c60][-t100000-d20271231]
const HKEYS = { h: ['90', '180', '365', 'next', '730'], m: ['bl', 'pl', 'ca', 'rh'], z: ['all', '2016', '2020', '3y', '1y'] };
function viewHash() {
  let s = `v-h${st.h}-${st.m}-z${st.z}`;
  if (st.asOf !== LAST) s += '-a' + M.isoOf(st.asOf).replace(/-/g, '');
  if (Math.round(st.damp * 100) !== 60) s += '-c' + Math.round(st.damp * 100);
  const t = Math.round(+$('target').value), d = $('tdate').value;
  if (t > 0 && /^\d{4}-\d{2}-\d{2}$/.test(d) && (t !== Math.round(100000 * CUR.rate / 100) * 100 || d !== '2027-12-31')) s += `-t${t}-d${d.replace(/-/g, '')}`;
  const pa = Math.round(+$('damt').value), pf = $('dfreq').value === '30' ? 'm' : 'w', ps = $('dstart').value;
  if (pa > 0 && /^\d{4}-\d{2}-\d{2}$/.test(ps) && (pa !== Math.round(100 * CUR.rate) || pf !== 'w' || ps !== '2022-01-01')) s += `-p${pa}${pf}${ps.replace(/-/g, '')}`;
  if (CUR.code !== 'USD') s += '-' + CUR.code.toLowerCase();
  if (tab !== 'o') s += '-g' + tab;
  return s;
}
function saveHash() { if (!S) return; const hh = '#' + viewHash(); if (location.hash === hh) return; try { history.replaceState(null, '', hh); } catch (e) { try { location.hash = hh; } catch (e2) {} } }
let wantCur = null, gotT = false, gotP = false, wantLang = (() => { try { const l = localStorage.getItem('btc-lang'); return l === 'ms' || l === 'zh' ? l : null; } catch (e) { return null; } })();
function readHash() {
  const m = /^#v-(.+)$/.exec(location.hash || ''); if (!m) return; let gotG = 'o';
  const iso = (x) => x.slice(0, 4) + '-' + x.slice(4, 6) + '-' + x.slice(6, 8);
  for (const p of m[1].split('-')) {
    if (p[0] === 'h' && HKEYS.h.includes(p.slice(1))) st.h = p.slice(1);
    else if (HKEYS.m.includes(p)) st.m = p;
    else if (p[0] === 'z' && HKEYS.z.includes(p.slice(1))) st.z = p.slice(1);
    else if (/^a\d{8}$/.test(p)) { const d = M.dayOf(iso(p.slice(1))); if (d >= M.dayOf('2016-01-01') && d <= LAST) st.asOf = d; }
    else if (/^c\d{2,3}$/.test(p)) { const c = +p.slice(1); if (c >= 30 && c <= 100) st.damp = c / 100; }
    else if (/^t\d{1,9}$/.test(p)) { $('target').value = p.slice(1); gotT = true; }
    else if (/^d\d{8}$/.test(p)) $('tdate').value = iso(p.slice(1));
    else if (/^p\d{1,9}[wm]\d{8}$/.test(p)) { const mm = /^p(\d+)([wm])(\d{8})$/.exec(p); $('damt').value = mm[1]; $('dfreq').value = mm[2] === 'm' ? '30' : '7'; $('dstart').value = iso(mm[3]); gotP = true; }
    else if (CURS[p.toUpperCase()] && p !== 'usd') wantCur = p.toUpperCase();
    else if (p === 'ms' || p === 'zh') wantLang = p;
    else if (/^g[ldyt]$/.test(p)) gotG = p[1];
  }
  $('h').value = st.h; $('m').value = st.m; $('z').value = st.z; $('asof').value = st.asOf; $('damp').value = st.damp;
  if (gotG !== tab) { tab = gotG; document.body.dataset.tab = gotG; for (const b of document.querySelectorAll('#tabbar button')) { const on = b.dataset.t === gotG; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; } for (const b of document.querySelectorAll('nav.jump button[data-t]')) { if (b.dataset.t === gotG) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); } drawToc(); drawTab(gotG); }
}

// Live price: on the GitHub copy, today's price from a public service extends the daily closes.
async function livePrice() {
  const get = async (url, pick) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); try { const r = await fetch(url, { signal: c.signal, cache: 'no-store' }); if (!r.ok) return null; const v = pick(await r.json()); return v > 0 && isFinite(v) ? v : null; } catch (e) { return null; } finally { clearTimeout(t); } };
  let v = await get('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd', (j) => +j.bitcoin.usd), src = 'CoinGecko';
  if (!v) { v = await get('https://api.coinbase.com/v2/prices/BTC-USD/spot', (j) => +j.data.amount); src = 'Coinbase'; }
  return v ? { price: v, src } : null;
}
function extendWithLive(rows, live) {
  const today = M.dayOf(new Date().toISOString().slice(0, 10)), last = M.dayOf(rows[rows.length - 1][0]);
  if (!live || today <= last || today - last > 45) return rows;
  const y0 = Math.log10(rows[rows.length - 1][1]), y1 = Math.log10(live.price), n = today - last, out = rows.slice();
  for (let k = 1; k <= n; k++) out.push([M.isoOf(last + k), Math.pow(10, y0 + (y1 - y0) * k / n)]); // days in between: a straight line on the log scale
  return out;
}

function measureEvents() {
  EVENTS.forEach((e) => { const d = M.dayOf(e.date), v = S.at(d); e.p0 = Math.pow(10, v); const a = S.at(d + 30), b = S.at(d + 90); e.m30 = isNaN(a) || d + 30 > CLOSE ? null : Math.pow(10, a - v) - 1; e.m90 = isNaN(b) || d + 90 > CLOSE ? null : Math.pow(10, b - v) - 1; });
}
// ----- Draw your own path -----
const DR = { pts: null, past: [], drawing: false };
function drawGeo() {
  const svg = $('drawsvg'), W = svg.clientWidth || 600, H = svg.clientHeight || 340, P0 = S.at(LAST);
  const d0 = LAST - 365, d1 = LAST + 365, L = 54, R = 10, T = 12, B = 26;
  let lo = P0 - 0.62, hi = P0 + 0.62; for (let d = d0; d <= LAST; d += 3) { lo = Math.min(lo, S.at(d) - 0.05); hi = Math.max(hi, S.at(d) + 0.05); }
  const X = (d) => L + (d - d0) / (d1 - d0) * (W - L - R), Y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
  return { svg, W, H, L, R, T, B, d0, d1, lo, hi, X, Y, P0, ix: (px) => d0 + (px - L) / (W - L - R) * (d1 - d0), iy: (py) => hi - (py - T) / (H - T - B) * (hi - lo) };
}
const DSTEP = 5, DN = 73; // a point every 5 days, 365 days ahead
function drawPath() {
  const g = drawGeo(), { svg, W, H, L, R, T, B, X, Y } = g; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.replaceChildren();
  el('rect', { x: X(LAST), y: T, width: W - R - X(LAST), height: H - T - B, fill: 'var(--acc)', 'fill-opacity': DR.pts ? 0.03 : 0.07 }, svg);
  for (const t of niceTicks(g.lo, g.hi)) { el('line', { x1: L, x2: W - R, y1: Y(t), y2: Y(t), stroke: 'var(--line)' }, svg); el('text', { x: L - 6, y: Y(t) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)' }, svg, tickLabel(t)); }
  for (let y = +M.isoOf(g.d0).slice(0, 4) + 1; y <= +M.isoOf(g.d1).slice(0, 4); y++) { const x = X(M.dayOf(y + '-01-01')); el('text', { x, y: H - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)' }, svg, String(y)); }
  // blend 80% range, faint
  const fan = []; for (let k = 10; k <= 365; k += 10) fan.push([LAST + k, M.forecast(S, LAST, k, st.damp).bl.at]);
  el('path', { d: `M${X(LAST)},${Y(g.P0)}` + fan.map(([d, a]) => `L${X(d)},${Y(a.hi)}`).join('') + fan.slice().reverse().map(([d, a]) => `L${X(d)},${Y(a.lo)}`).join('') + 'Z', fill: 'var(--band)', 'fill-opacity': 0.6 }, svg);
  let hp = ''; for (let d = g.d0; d <= LAST; d += 2) hp += (hp ? 'L' : 'M') + X(d) + ',' + Y(S.at(d)); el('path', { d: hp, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2 }, svg);
  DR.past.forEach((p, i) => { el('path', { d: `M${X(LAST)},${Y(g.P0)}` + p.path.map((v, k) => `L${X(LAST + (k + 1) * DSTEP)},${Y(g.P0 + v)}`).join(''), fill: 'none', stroke: 'var(--mute)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, svg); const k = p.path.length - 1; el('text', { x: X(LAST + (k + 1) * DSTEP) - 4, y: Y(g.P0 + p.path[k]) - 5, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--mute)' }, svg, String(+M.isoOf(p.s).slice(0, 4))); });
  if (DR.pts) { let d = `M${X(LAST)},${Y(g.P0)}`; DR.pts.forEach((v, k) => { if (v != null) d += `L${X(LAST + (k + 1) * DSTEP)},${Y(g.P0 + v)}`; }); el('path', { d, fill: 'none', stroke: 'var(--acc)', 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg); }
  el('circle', { cx: X(LAST), cy: Y(g.P0), r: 6, fill: 'var(--acc)' }, svg);
  el('text', { x: X(LAST) + 8, y: T + 14, 'font-size': 12, fill: 'var(--mute)' }, svg, DR.pts ? '' : 'Draw here \u2192');
}
function drawSet(px, py, start) {
  const g = drawGeo(), k = Math.round((g.ix(px) - LAST) / DSTEP) - 1; if (k < 0 || k >= DN) return;
  const v = Math.max(g.lo, Math.min(g.hi, g.iy(py))) - g.P0;
  if (!DR.pts) DR.pts = Array(DN).fill(null);
  if (start) { let n = 0; while (n < DN && DR.pts[n] != null) n++; DR.lastK = Math.min(n, k + 1) - 1; DR.lastV = DR.lastK < 0 ? 0 : DR.pts[DR.lastK]; if (DR.lastK === k) { DR.lastK = k - 1; DR.lastV = k > 0 ? DR.pts[k - 1] : 0; } }
  if (k === DR.lastK) { DR.pts[k] = v; DR.lastV = v; return; }
  const a = DR.lastK, va = DR.lastV, step = k > a ? 1 : -1;
  for (let i = a + step; i !== k; i += step) if (i >= 0) DR.pts[i] = va + (v - va) * (i - a) / (k - a);
  DR.pts[k] = v; DR.lastK = k; DR.lastV = v;
}
function drawPreset(kind) {
  DR.pts = Array.from({ length: DN }, (_, k) => { const t = (k + 1) / DN; return kind === 'up' ? Math.log10(2) * t : kind === 'down' ? Math.log10(0.5) * t : kind === 'v' ? (t < 0.4 ? Math.log10(0.7) * t / 0.4 : Math.log10(0.7) + (Math.log10(1.25) - Math.log10(0.7)) * (t - 0.4) / 0.6) : 0; });
  drawScore();
}
function drawScore() {
  const pts = DR.pts; if (!pts) { DR.past = []; $('drawk').hidden = true; $('sharedraw').hidden = true; $('drawv').textContent = 'Start at today\'s price and drag to the right.'; $('drawnote').textContent = ''; drawPath(); return; }
  let n = 0; while (n < DN && pts[n] != null) n++;
  if (n < 6) { $('drawv').textContent = 'Keep going: draw at least a month ahead.'; drawPath(); return; }
  const path = pts.slice(0, n), h = n * DSTEP, end = path[n - 1], P0 = S.at(LAST), endP = Math.pow(10, P0 + end);
  let worst = 0; for (const v of path) worst = Math.min(worst, v);
  // compare with every stretch of the same length since 2013
  const res = []; let sameEnd = 0, deep = 0, tot = 0;
  for (let s = M.dayOf('2013-01-01'); s + h <= CLOSE; s++) {
    const b = S.at(s); let e2 = 0, w = 0;
    for (let k = 0; k < n; k++) { const v = S.at(s + (k + 1) * DSTEP) - b; e2 += (v - path[k]) * (v - path[k]); if (v < w) w = v; }
    const ve = S.at(s + h) - b; tot++; if (end >= 0 ? ve >= end : ve <= end) sameEnd++; if (w <= worst) deep++;
    res.push([Math.sqrt(e2 / n), s]);
  }
  res.sort((a, b) => a[0] - b[0]); const pick = [];
  for (const [e, s] of res) { if (pick.every((p) => Math.abs(p.s - s) > 90)) pick.push({ s, e }); if (pick.length === 3) break; }
  DR.past = pick.map((p) => ({ ...p, path: Array.from({ length: n }, (_, k) => S.at(p.s + (k + 1) * DSTEP) - S.at(p.s)) }));
  const o = M.odds(S, LAST, h, endP, st.damp), P = (x) => x < 0.01 ? 'under 1%' : x > 0.99 ? 'over 99%' : Math.round(x * 100) + '%';
  const pc = (v) => Math.round(Math.abs(Math.pow(10, v) - 1) * 100) + '%', endIso = M.isoOf(LAST + h);
  const share = tot ? sameEnd / tot : 0, best = pick[0];
  $('drawk').hidden = false;
  $('drawk').innerHTML = [[money(endP), `your price on ${fmtDate(endIso)}, ${end >= 0 ? 'up' : 'down'} ${pc(end)}`], [P(end >= 0 ? o.bl : 1 - o.bl), `the blend's chance of a close ${end >= 0 ? 'at or above' : 'at or below'} that`], [P(share), `of ${h}-day stretches since 2013 ended ${end >= 0 ? 'up' : 'down'} at least that much`], [worst < -0.004 ? '\u2212' + pc(worst) : 'none', worst < -0.004 ? `deepest fall on your path; ${P(tot ? deep / tot : 0)} of past stretches fell this far` : 'your path never dips below today']].map(([b, t]) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join('');
  $('drawv').textContent = best ? `Your path looks most like the ${h} days from ${fmtDate(M.isoOf(best.s))}, when bitcoin went from ${money(Math.pow(10, S.at(best.s)))} to ${money(Math.pow(10, S.at(best.s + h)))}. The dashed lines are the three closest stretches since 2013.` : '';
  $('drawnote').textContent = `Odds come from the blend model; history counts every starting day since 1 Jan 2013, so neighbouring stretches overlap. Past moves are not a promise.`;
  $('sharedraw').hidden = false; drawPath();
}
function drawEvents() {
  const svg = $('drawsvg'), pos = (e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  svg.addEventListener('pointerdown', (e) => { const [x, y] = pos(e), g = drawGeo(); if (g.ix(x) < LAST - 60) return; DR.drawing = true; DR.past = []; if (g.ix(x) < LAST + DSTEP * 3) DR.pts = null; try { svg.setPointerCapture(e.pointerId); } catch (er) {} drawSet(Math.max(x, g.X(LAST + DSTEP)), y, true); drawPath(); e.preventDefault(); });
  svg.addEventListener('pointermove', (e) => { if (!DR.drawing) return; const [x, y] = pos(e); drawSet(x, y); drawPath(); });
  const end = () => { if (!DR.drawing) return; DR.drawing = false; drawScore(); tk('draw-path'); }; svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  $('drawpre').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'drawclear') { DR.pts = null; drawScore(); } else drawPreset(b.dataset.p); });
}
function drawCard() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080; const g = c.getContext('2d'), F = 'Archivo, system-ui, sans-serif';
  g.fillStyle = '#111'; g.fillRect(0, 0, 1080, 1080); g.fillStyle = '#f7931a'; g.fillRect(0, 0, 1080, 14);
  g.fillStyle = '#f4f4f4'; g.font = `800 60px ${F}`; g.fillText(TT('My bitcoin path'), 64, 120);
  let n = 0; while (n < DN && DR.pts[n] != null) n++; const h = n * DSTEP, endP = Math.pow(10, S.at(LAST) + DR.pts[n - 1]);
  g.fillStyle = '#b9b9b9'; g.font = `400 32px ${F}`; cardText(g, TT(`From ${money(Math.pow(10, S.at(LAST)))} today to ${money(endP)} on ${fmtDate(M.isoOf(LAST + h))}`), 64, 172, 950, 40);
  const x0 = 64, x1 = 1016, y0 = 250, y1 = 820, d0 = LAST - 365, d1 = LAST + 365; let lo = Infinity, hi = -Infinity;
  for (let d = d0; d <= LAST; d += 2) { lo = Math.min(lo, S.at(d)); hi = Math.max(hi, S.at(d)); } for (const v of DR.pts.slice(0, n)) { lo = Math.min(lo, S.at(LAST) + v); hi = Math.max(hi, S.at(LAST) + v); }
  lo -= 0.05; hi += 0.05; const X = (d) => x0 + (d - d0) / (d1 - d0) * (x1 - x0), Y = (v) => y1 - (v - lo) / (hi - lo) * (y1 - y0);
  g.strokeStyle = '#f4f4f4'; g.lineWidth = 4; g.beginPath(); for (let d = d0; d <= LAST; d += 2) d === d0 ? g.moveTo(X(d), Y(S.at(d))) : g.lineTo(X(d), Y(S.at(d))); g.stroke();
  g.strokeStyle = '#8a8a8a'; g.lineWidth = 2; g.setLineDash([10, 8]); for (const p of DR.past) { g.beginPath(); g.moveTo(X(LAST), Y(S.at(LAST))); p.path.forEach((v, k) => g.lineTo(X(LAST + (k + 1) * DSTEP), Y(S.at(LAST) + v))); g.stroke(); } g.setLineDash([]);
  g.strokeStyle = '#f7931a'; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath(); g.moveTo(X(LAST), Y(S.at(LAST))); DR.pts.slice(0, n).forEach((v, k) => g.lineTo(X(LAST + (k + 1) * DSTEP), Y(S.at(LAST) + v))); g.stroke();
  g.fillStyle = '#d6d6d6'; g.font = `400 34px ${F}`; cardText(g, TT('Can you draw a better one?'), 64, 900, 950, 42);
  cardFoot(g, F, 1080); return c;
}

// ----- The supply clock -----
const HALF_BLOCK = 1050000, MAX_SUPPLY = 20999999.9769;
function tipNow() { if (NET.ok && NET.tip) return { h: NET.tip, live: true, ts: NET.blocks[0] ? NET.blocks[0].timestamp * 1000 : Date.now() }; const est = 840000 + Math.floor((Date.now() - 1713571767000) / 600000); return { h: est, live: false, ts: Date.now() }; }
function drawSupply() {
  const t = tipNow(), sup = supplyAt(t.h), left = MAX_SUPPLY - sup, P = Math.pow(10, S.at(LAST)), svg = $('supsvg');
  const W = svg.clientWidth || 600, cols = W < 520 ? 42 : 60, rows = Math.ceil(2100 / cols), sz = W / cols, gap = Math.max(1, sz * 0.14);
  svg.setAttribute('viewBox', `0 0 ${W} ${rows * sz}`); svg.style.height = rows * sz + 'px'; svg.replaceChildren();
  const mined = Math.round(sup / 1e4), lost = 320; // about 3.2 million, the middle of Chainalysis's 2.8 to 3.8 million
  for (let i = 0; i < 2100; i++) { const x = (i % cols) * sz, y = Math.floor(i / cols) * sz; const isLost = i < lost, isMined = i < mined;
    el('rect', isMined ? { x: x + gap / 2, y: y + gap / 2, width: sz - gap, height: sz - gap, fill: isLost ? 'var(--lost)' : 'var(--acc)' } : { x: x + gap, y: y + gap, width: sz - 2 * gap, height: sz - 2 * gap, fill: 'none', stroke: 'var(--mute)', 'stroke-width': 1 }, svg); }
  const day = 144 * 3.125, nf = (v, d) => v.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
  $('supTitle').textContent = `${nf(sup / 1e6, 3)} million of 21 million bitcoin are mined`;
  $('supk').innerHTML = [[`${nf(sup / MAX_SUPPLY * 100, 2)}%`, 'of all bitcoin are already mined'], [`${nf(left, 0)} BTC`, 'still to be mined, over the next 114 years or so'], [`About ${nf(day, 0)} BTC`, `new each day (144 blocks), worth ${money(day * P)}`], ['2.8M to 3.8M', 'probably lost for good, Chainalysis estimates'], ['About 2140', 'when the last fraction of a bitcoin is mined'], [`${nf(day / 2, 0)} BTC a day`, 'after the next halving']].map(([b, s]) => `<div><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('');
  $('supnote').textContent = (t.live ? `Block ${nf(t.h, 0)}, live from mempool.space.` : `Block ${nf(t.h, 0)} is an estimate from the usual pace of one block every 10 minutes, because the live network data couldn\u2019t be reached.`) + ' Each square is 10,000 BTC. The grey squares show about 3.2 million lost coins, the middle of the range in Chainalysis\u2019s 2017 study; nobody knows the true number or which coins they are.';
  hTick();
}
function hTick() {
  const t = tipNow(), left = HALF_BLOCK - t.h, per = NET.ok && NET.diff && NET.diff.timeAvg ? NET.diff.timeAvg : 600000, at = t.ts + left * per, s = Math.max(0, (at - Date.now()) / 1000);
  const dd = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), mm = Math.floor(s % 3600 / 60), ss = Math.floor(s % 60), p2 = (v) => String(v).padStart(2, '0');
  $('hclock').textContent = `${dd} days ${p2(hh)}:${p2(mm)}:${p2(ss)}`;
  $('hclocks').textContent = `${left.toLocaleString('en-US')} blocks to go, to block 1,050,000 around ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}. The reward then drops from 3.125 to 1.5625 BTC.`;
}

// ----- Malaysian prices in bitcoin -----
const PLIST = {
  pay: { name: 'Median monthly pay', short: 'A month\u2019s median pay', v: { 2011: 1500, 2012: 1566, 2013: 1700, 2014: 1800, 2015: 1942, 2016: 2000, 2017: 2160, 2018: 2308, 2019: 2442, 2020: 2076, 2021: 2256, 2022: 2429, 2023: 2602, 2024: 2793, 2025: 2940 }, src: 'DOSM Salaries & Wages Survey, median for Malaysian citizens (2020 to 2022 as revised)' },
  myvi: { name: 'Perodua Myvi', short: 'The cheapest new Myvi', v: { 2011: 43900, 2014: 40650, 2015: 39515, 2016: 39515, 2017: 44300, 2018: 41808, 2020: 41292, 2021: 45700, 2022: 45700, 2023: 46500, 2026: 46500 }, src: 'cheapest version, on the road without insurance, from The Star (2011) and paultan.org price lists' },
  teh: { name: 'Teh tarik', short: 'A glass of teh tarik', v: { 2018: 1.55, 2019: 1.59, 2020: 1.61, 2023: 2.05, 2024: 2.16, 2025: 2.17 }, src: 'DOSM average prices, one month in each year' },
  house: { name: 'KL terrace house', short: 'An average KL terrace house', v: { 2015: 759051, 2018: 864465, 2024: 937267 }, src: 'NAPIC average prices for Kuala Lumpur (late 2015, early 2018 and mid 2024)' },
};
function btcRM(y) { // average bitcoin price in ringgit over a year (this year: up to the last close)
  const fxs = Object.entries(RMI.fx).filter(([k]) => k.startsWith(y + '-')).map(([, v]) => v), fx = fxs.length ? fxs.reduce((a, b) => a + b) / fxs.length : FX.rate;
  let s = 0, n = 0; for (let d = Math.max(S.day0, M.dayOf(y + '-01-01')); d <= Math.min(LAST, M.dayOf(y + '-12-31')); d++) { s += Math.pow(10, S.at(d)); n++; } return n ? s / n * fx : NaN;
}
const btcAmt = (b) => b >= 100 ? Math.round(b).toLocaleString('en-US') + ' BTC' : b >= 1 ? (+b.toPrecision(3)).toLocaleString('en-US') + ' BTC' : b >= 0.01 ? (+b.toPrecision(2)) + ' BTC' : Math.round(b * 1e8).toLocaleString('en-US') + ' sats';
function drawPlist() {
  if (!RMI) { $('plnote').textContent = 'The ringgit price data couldn\u2019t be loaded.'; return; }
  const nowRM = Math.pow(10, S.at(LAST)) * FX.rate, rm = (v) => 'RM' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
  const rows = Object.entries(PLIST).map(([k, it]) => { const ys = Object.keys(it.v).map(Number), y0 = ys[0], yl = ys[ys.length - 1]; return { k, it, y0, yl, then: it.v[y0] / btcRM(y0), now: it.v[yl] / nowRM }; });
  $('pltab').innerHTML = '<thead><tr><th>Item</th><th>Latest price</th><th>In bitcoin today</th><th>Earliest year here</th></tr></thead><tbody>' + rows.map((r) => `<tr><td>${esc(r.it.name)}</td><td>${rm(r.it.v[r.yl])} (${r.yl})</td><td><b>${btcAmt(r.now)}</b></td><td>${btcAmt(r.then)} in ${r.y0}</td></tr>`).join('') + '</tbody>';
  const pay = rows[0]; $('plTitle').textContent = `A month's median pay in Malaysia is ${btcAmt(pay.now)} today; in ${pay.y0} it was ${btcAmt(pay.then)}`;
  const it = PLIST[$('plsel').value], thisYear = +M.isoOf(LAST).slice(0, 4), pts = Object.entries(it.v).filter(([y]) => +y < thisYear).map(([y, v]) => [String(y), v, v / btcRM(+y)]);
  const latest = Object.values(it.v).pop(); pts.push([TT('Today'), latest, latest / nowRM]);
  const svg = $('plchart'); svg.replaceChildren(); const W = svg.clientWidth, H = svg.clientHeight;
  if (W) {
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); const L = 62, R = 8, T = 14, B = 26, vals = pts.map((p) => Math.log10(p[2] * 1e8)), lo = Math.floor(Math.min(...vals)), hi = Math.ceil(Math.max(...vals));
    const y = (v) => T + (hi - v) / (hi - lo || 1) * (H - T - B), bw = (W - L - R) / pts.length;
    for (let e = lo; e <= hi; e++) { el('line', { x1: L, x2: W - R, y1: y(e), y2: y(e), stroke: 'var(--line)' }, svg); el('text', { x: L - 6, y: y(e) + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--mute)' }, svg, btcAmt(Math.pow(10, e) / 1e8).replace(' sats', ' sat').replace(/^(\d+),000,000 sat$/, '$1M sat').replace(/^(\d+),000 sat$/, '$1k sat')); }
    pts.forEach(([lab, v, b], i) => { const x0 = L + bw * i, last = i === pts.length - 1, top = y(Math.log10(b * 1e8)); el('rect', { x: x0 + bw * 0.18, y: top, width: bw * 0.64, height: H - B - top, fill: last ? 'var(--acc)' : 'var(--ink)', 'fill-opacity': last ? 1 : 0.55 }, svg); el('text', { x: x0 + bw / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--mute)' }, svg, last ? lab : (W > 520 || pts.length < 8 ? lab : "'" + lab.slice(2))); });
    const tip = $('tip10');
    svg.onpointermove = svg.onpointerdown = (e) => { const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(pts.length - 1, Math.floor((e.clientX - r.left - L) / bw))), [lab, v, b] = pts[i]; tip.innerHTML = `<b>${esc(lab)}</b><br>${esc(rm(v))}<br>${esc(btcAmt(b))}`; tip.style.display = 'block'; tip.style.left = Math.min(r.width - 120, Math.max(0, e.clientX - r.left + 12)) + 'px'; tip.style.top = '10px'; };
    svg.onpointerleave = () => { tip.style.display = 'none'; };
  }
  $('plnote').innerHTML = `<span>${esc(it.name)}</span>: <span>${esc(it.src)}</span>. <span>Bitcoin is that year's average closing price in ringgit; "Today" uses the latest price and the latest published item price. Years with no published price are left out rather than guessed.</span>`;
}

// ----- Bitcoin on your day -----
const MDKEY = 'btc-myday';
function drawMyDay() {
  const iso = $('mdate').value, what = $('mwhat').value.trim(), out = $('mdv'), k = $('mdk'), ev = $('mdev');
  try { localStorage.setItem(MDKEY, JSON.stringify({ iso, what })); } catch (e) {}
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) { k.innerHTML = ''; ev.innerHTML = ''; out.textContent = 'Pick a date to begin.'; $('sharemd').hidden = true; return; }
  const d = M.dayOf(iso);
  if (d < S.day0) { k.innerHTML = ''; ev.innerHTML = ''; $('sharemd').hidden = true; out.textContent = `The first daily price on record is from ${fmtDate(M.isoOf(S.day0))}, at ${money(Math.pow(10, S.at(S.day0)))}. Before that bitcoin had no market price; the network started on 3 Jan 2009.`; return; }
  if (d > LAST) { k.innerHTML = ''; ev.innerHTML = ''; $('sharemd').hidden = true; out.textContent = 'Pick a day up to today.'; return; }
  const p = Math.pow(10, S.at(d)), now = Math.pow(10, S.at(LAST)), mult = now / p;
  let rec = S.day0; for (let x = S.day0; x <= d; x++) if (S.at(x) > S.at(rec)) rec = x;
  const below = 1 - p / Math.pow(10, S.at(rec)), hv = M.HALVINGS.filter((x) => x.day <= d && !x.estimate).pop(), hi = M.HALVINGS.indexOf(hv);
  const ym = iso.slice(0, 7), fx0 = RMI ? (RMI.fx[ym] || RMI.fx[RMI.fxLast]) : FX.rate, rm100 = 100 / (p * fx0) * now * FX.rate;
  const label = what || fmtDate(iso);
  k.innerHTML = [[money(p), `bitcoin's close on ${fmtDate(iso)}`], [mult >= 1 ? `${mult >= 10 ? Math.round(mult).toLocaleString('en-US') : mult.toFixed(1)}x` : `\u2212${Math.round((1 - mult) * 100)}%`, `from then to today's ${money(now)}`], [`RM${Math.round(rm100).toLocaleString('en-US')}`, 'what RM100 of bitcoin bought that day is worth now'], [below < 0.005 ? 'A record' : `\u2212${Math.round(below * 100)}%`, below < 0.005 ? 'that day was at or near its highest close so far' : `below the record of ${money(Math.pow(10, S.at(rec)))} at the time`]].map(([b, s]) => `<div><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('');
  out.innerHTML = `<b data-noi18n>${esc(label)}</b> <span>${esc(hi > 0 ? `Day ${(d - hv.day).toLocaleString('en-US')} after the ${hv.date.slice(0, 4)} halving, when each block paid ${hv.reward} BTC.` : 'Before the first halving, when each block paid 50 BTC.')}</span>`;
  const near = EVENTS.map((e) => ({ e, gap: M.dayOf(e.date) - d })).filter((x) => Math.abs(x.gap) <= 60).sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap)).slice(0, 3);
  ev.innerHTML = near.length ? near.map(({ e, gap }) => `<li><b>${esc(I18.locDate(fmtDate(e.date), LANG))}</b>: <b data-noi18n>${esc(e.title)}</b><small><span>${gap === 0 ? 'That same day.' : `${Math.abs(gap)} days ${gap < 0 ? 'before' : 'after'}.`}</span> <span data-noi18n>${esc(e.note || '')}</span></small></li>`).join('') : `<li><small>No event from the app's list falls within two months of that day.</small></li>`;
  $('sharemd').hidden = false; MD = { iso, what, p, now, mult, rm100 };
}
let MD = null;
function mdCard() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080; const g = c.getContext('2d'), F = 'Archivo, system-ui, sans-serif';
  g.fillStyle = '#111'; g.fillRect(0, 0, 1080, 1080); g.fillStyle = '#f7931a'; g.fillRect(0, 0, 1080, 14);
  g.fillStyle = '#f4f4f4'; g.font = `800 56px ${F}`; cardText(g, MD.what ? MD.what : TT('Bitcoin on my day'), 64, 120, 950, 64);
  g.fillStyle = '#b9b9b9'; g.font = `400 34px ${F}`; g.fillText(I18.locDate(fmtDate(MD.iso), LANG), 64, 200);
  g.fillStyle = '#d6d6d6'; g.font = `400 40px ${F}`; g.fillText(TT('One bitcoin cost'), 64, 320);
  g.fillStyle = '#f7931a'; g.font = `800 130px ${F}`; g.fillText(money(MD.p), 64, 450);
  g.fillStyle = '#d6d6d6'; g.font = `400 40px ${F}`; g.fillText(TT('Today it is'), 64, 570);
  g.fillStyle = '#f4f4f4'; g.font = `800 96px ${F}`; g.fillText(money(MD.now), 64, 675);
  g.fillStyle = '#d6d6d6'; g.font = `400 38px ${F}`; cardText(g, TT(`RM100 of bitcoin from that day would be worth RM${Math.round(MD.rm100).toLocaleString('en-US')} now.`), 64, 800, 950, 46);
  cardFoot(g, F, 1080); return c;
}

// ----- Put it on your site -----
function drawEmbed() {
  const src = (CANPAGES ? location.origin + '/' : 'https://bitcoin.kheai.com/') + 'embed.html' + (LANG !== 'en' ? '?lang=' + LANG : '');
  $('embedcode').textContent = `<iframe src="${src}" width="340" height="210" style="border:0;max-width:100%" title="Bitcoin price outlook" loading="lazy"></iframe>`;
  if (CANPAGES && LANG !== 'en' && !$('embedprev').src.includes('lang=')) $('embedprev').src = ROOT + 'embed.html?lang=' + LANG;
}

// ----- Sats converter -----
let CV = 'RM';
function convPrice() { return Math.pow(10, S.at(LAST)); }
function drawConv(from) {
  if (from) CV = from;
  const P = convPrice(), fx = FX.rate, ids = { RM: 'cvRM', USD: 'cvUSD', SAT: 'cvSAT', BTC: 'cvBTC' }, v = +$(ids[CV]).value;
  if (!$(ids[CV]).value) { $('cvRM').value = '10'; CV = 'RM'; return drawConv(); }
  const btc = !(v >= 0) ? NaN : CV === 'RM' ? v / fx / P : CV === 'USD' ? v / P : CV === 'SAT' ? v / 1e8 : v;
  const out = { RM: +(btc * P * fx).toFixed(2), USD: +(btc * P).toFixed(2), SAT: Math.round(btc * 1e8), BTC: +btc.toFixed(8) };
  for (const [k, id] of Object.entries(ids)) if (k !== CV && isFinite(btc)) $(id).value = out[k];
  $('cvnote').textContent = `${LIVE ? `Live price ${money(P)}` : `Last daily close ${money(P)}`} and ${fx.toFixed(4)} ringgit per US dollar. One sat is a hundred-millionth of a bitcoin, about RM${(P * fx / 1e8).toFixed(5)} now.`;
}

// ----- Who mines bitcoin -----
let POOLS = null, poolsAt = 0;
async function poolPoll() { if (Date.now() - poolsAt < 600000 && POOLS) return; try { POOLS = await jget('/v1/mining/pools/1w'); poolsAt = Date.now(); } catch (e) { POOLS = POOLS || null; } drawPools(); }
function drawPools() {
  if (!POOLS || !POOLS.pools) { $('poolnote').textContent = netStarted ? 'The mining data couldn\u2019t be reached just now. It comes straight from mempool.space, and some networks and the Claude page block it.' : 'Loading the last week\u2019s blocks…'; return; }
  const tot = POOLS.blockCount || POOLS.pools.reduce((a, p) => a + p.blockCount, 0), ps = POOLS.pools.slice().sort((a, b) => b.blockCount - a.blockCount);
  const top = ps.slice(0, 8), rest = ps.slice(8).reduce((a, p) => a + p.blockCount, 0), max = top[0].blockCount, pc = (n) => Math.round(n / tot * 100);
  $('poolTitle').innerHTML = `<span data-noi18n>${esc(top[0].name)}</span> <span>found ${pc(top[0].blockCount)}% of last week's blocks</span>`;
  $('poolbars').innerHTML = top.concat(rest ? [{ name: 'Others', blockCount: rest }] : []).map((p) => `<div><b data-noi18n>${esc(p.name === 'Others' ? '' : p.name)}</b>${p.name === 'Others' ? '<b>Others</b>' : ''}<i style="width:${Math.max(2, p.blockCount / max * 100)}%"></i><span>${pc(p.blockCount)}% \u00b7 ${p.blockCount} blocks</span></div>`).join('').replace(/<b data-noi18n><\/b>/g, '');
  const two = pc(top[0].blockCount + (top[1] ? top[1].blockCount : 0));
  $('poolnote').textContent = `${tot.toLocaleString('en-US')} blocks in the last 7 days, live from mempool.space. The two biggest pools found ${two}% of them. Pools only coordinate the work; each miner can switch pools at any time.`;
}

// ----- Bitcoin history quiz -----
const QKEY = 'btc-quiz-best';
let QZ = null;
const rnd = (n) => Math.floor(Math.random() * n), pickOne = (a) => a[rnd(a.length)], shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function quizMake() {
  const qs = [], d0 = M.dayOf('2013-01-01'), evs = EVENTS.filter((e) => M.dayOf(e.date) <= CLOSE), meas = EVENTS.filter((e) => e.m30 != null && Math.abs(e.m30) > 0.05);
  const priceQ = () => { const d = d0 + rnd(CLOSE - d0), p = Math.pow(10, S.at(d)), f = pickOne([3, 4, 5, 8]), opts = shuffle([p, p * f, p / f]), r = (v) => money(Number(v.toPrecision(2))); return { q: `About what did one bitcoin cost on ${fmtDate(M.isoOf(d))}?`, o: opts.map(r), a: opts.indexOf(p), ex: `It closed at ${money(p)} that day.` }; };
  const hlQ = () => { let a, b; do { a = d0 + rnd(CLOSE - d0); b = d0 + rnd(CLOSE - d0); } while (Math.abs(a - b) < 180 || Math.abs(S.at(a) - S.at(b)) < 0.03); const o = [fmtDate(M.isoOf(a)), fmtDate(M.isoOf(b))]; return { q: 'On which day did bitcoin close higher?', o, a: S.at(a) > S.at(b) ? 0 : 1, ex: `${o[0]}: ${money(Math.pow(10, S.at(a)))}. ${o[1]}: ${money(Math.pow(10, S.at(b)))}.` }; };
  const firstQ = () => { let a, b; do { a = pickOne(evs); b = pickOne(evs); } while (a === b || Math.abs(M.dayOf(a.date) - M.dayOf(b.date)) < 60); return { q: 'Which came first?', o: [a.title, b.title], ev: true, a: a.date < b.date ? 0 : 1, ex: `${a.title}: ${fmtDate(a.date)}. ${b.title}: ${fmtDate(b.date)}.`, exev: true }; };
  const afterQ = () => { const e = pickOne(meas); return { q: `30 days after this event, was bitcoin higher or lower?`, sub: e.title, subd: fmtDate(e.date), o: ['Higher', 'Lower'], a: e.m30 > 0 ? 0 : 1, ex: `It was ${e.m30 > 0 ? 'up' : 'down'} ${Math.round(Math.abs(e.m30) * 100)}% 30 days later.` }; };
  const kinds = shuffle([hlQ, hlQ, hlQ, firstQ, firstQ, afterQ, afterQ, afterQ, priceQ, priceQ]);
  for (const k of kinds) qs.push(k());
  QZ = { qs, i: 0, score: 0, answered: null };
}
function drawQuiz() {
  const box = $('quizbox'); if (!QZ) { const best = +localStorage.getItem(QKEY) || 0; box.innerHTML = `<p class="q">Ten questions, about two minutes.</p>${best ? `<p><small>Your best so far: ${best} of 10.</small></p>` : ''}<button type="button" id="qstart">Start the quiz</button>`; return; }
  if (QZ.i >= QZ.qs.length) {
    let best = 0; try { best = Math.max(+localStorage.getItem(QKEY) || 0, QZ.score); localStorage.setItem(QKEY, best); } catch (e) {}
    const msg = QZ.score >= 9 ? 'You know your bitcoin history.' : QZ.score >= 6 ? 'A solid score.' : 'Bitcoin history is full of surprises.';
    box.innerHTML = `<p class="big">${QZ.score} of 10</p><p class="q">${esc(msg)}</p><p><small>Your best so far: ${best} of 10.</small></p><div class="opts"><button type="button" id="qagain">New questions</button><button type="button" id="sharequiz">Share my score</button></div>`; return;
  }
  const q = QZ.qs[QZ.i], ans = QZ.answered;
  box.innerHTML = `<small>Question ${QZ.i + 1} of 10 \u00b7 Score ${QZ.score}</small><p class="q">${esc(q.q)}</p>${q.sub ? `<p><b data-noi18n>${esc(q.sub)}</b> <small>${esc(q.subd)}</small></p>` : ''}<div class="opts">${q.o.map((o, k) => `<button type="button" data-k="${k}"${q.ev ? ' data-noi18n' : ''}${ans != null ? ` disabled class="${k === q.a ? 'right' : k === ans ? 'wrong' : ''}"` : ''}>${esc(o)}</button>`).join('')}</div>${ans != null ? `<p class="ex"${q.exev ? ' data-noi18n' : ''}><b>${ans === q.a ? 'Right.' : 'Not quite.'}</b> ${esc(q.ex)}</p><button type="button" id="qnext">${QZ.i === 9 ? 'See my score' : 'Next question'}</button>` : ''}`;
  const nb = $('qnext'); if (nb) nb.focus();
}
function quizClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'qstart' || b.id === 'qagain') { tk('quiz-start'); quizMake(); drawQuiz(); const f = $('quizbox').querySelector('.opts button'); if (f) f.focus(); return; }
  if (b.id === 'qnext') { QZ.i++; if (QZ.i >= QZ.qs.length) tk('quiz-finish'); QZ.answered = null; drawQuiz(); const f = $('quizbox').querySelector('.opts button, #qagain'); if (f) f.focus(); return; }
  if (b.id === 'sharequiz') { shareCard('quiz').catch(() => {}); return; }
  if (b.dataset.k != null && QZ && QZ.answered == null) { QZ.answered = +b.dataset.k; if (QZ.answered === QZ.qs[QZ.i].a) QZ.score++; drawQuiz(); }
}
function quizCard() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080; const g = c.getContext('2d'), F = 'Archivo, system-ui, sans-serif';
  g.fillStyle = '#111'; g.fillRect(0, 0, 1080, 1080); g.fillStyle = '#f7931a'; g.fillRect(0, 0, 1080, 14);
  g.fillStyle = '#f4f4f4'; g.font = `800 60px ${F}`; g.fillText(TT('Bitcoin history quiz'), 64, 120);
  g.fillStyle = '#d6d6d6'; g.font = `400 40px ${F}`; g.fillText(TT('I scored'), 64, 300);
  g.fillStyle = '#f7931a'; g.font = `800 220px ${F}`; g.fillText(`${QZ.score}/10`, 64, 520);
  g.fillStyle = '#d6d6d6'; g.font = `400 40px ${F}`; cardText(g, TT('Ten questions on 16 years of bitcoin prices and news. Can you beat me?'), 64, 650, 950, 50);
  cardFoot(g, F, 1080); return c;
}

// Each screen is drawn when it is first opened, and again after the data changes, so a first visit does less work.
const TABDRAW = {
  o: () => { backtestTable(); drawDiary(); },
  l: () => { drawGame(); drawAlerts(); if (NET.ok) drawNet(); drawSupply(); drawConv(); drawPools(); },
  d: () => { drawPath(); drawScore(); },
  y: () => { drawCycles(); drawSpiral(); drawUS(); cycleTable(); eventsTable(); drawDrawdown(); drawSignals(); drawMonths(); drawDays(); drawMyDay(); drawQuiz(); },
  t: () => { drawNasi(); drawPlist(); drawVS(); drawDCA(); drawStack(); drawGoal(); drawEmbed(); },
};

// ----- the halving spiral: one lap per four-year cycle, price on a log scale from the centre -----
const SPCOL = ['var(--mute)', 'var(--blue)', 'var(--gold)', 'var(--acc)'], SPHEX = ['#9a9a9a', '#6ea8ff', '#e2bb4d', '#f7931a'];
let SPIRAL = null;
function spiralGeo(W, pad) {   // laps of [x, y] points, peaks and today, for a square of side W
  const c = W / 2, R = W / 2 - pad, r0 = R * 0.1, L0 = 1, L1 = 5.4, H = M.HALVINGS, end = S.day0 + S.n - 1;
  const rad = (lv) => r0 + (Math.max(lv, L0) - L0) / (L1 - L0) * (R - r0);
  const pt = (d) => { const k = M.cycleOf(d), a = H[k], b = H[k + 1] || { day: a.day + 1460 }; const ang = -Math.PI / 2 + 2 * Math.PI * (d - a.day) / (b.day - a.day), r = rad(S.at(d)); return [c + r * Math.cos(ang), c + r * Math.sin(ang)]; };
  const laps = [];
  for (let k = 1; k <= 4; k++) { const a = H[k].day, b = Math.min(end, (H[k + 1] || { day: end + 1 }).day - 1); if (a > end) break; const pts = []; let pk = a; for (let d = a; d <= b; d += 2) pts.push(pt(d)); for (let d = a; d <= Math.min(b, a + 800); d++) if (S.at(d) > S.at(pk)) pk = d; laps.push({ k, yr: H[k].date.slice(0, 4), pts, pk, pkPt: pt(pk) }); }
  return { c, R, r0, rad, laps, end, today: pt(end), angOf: (t) => -Math.PI / 2 + 2 * Math.PI * t };
}
function drawSpiral() {
  const svg = $('spi'); if (!svg || !S) return; svg.innerHTML = '';
  const W = 520, G = spiralGeo(W, 34), c = G.c; svg.setAttribute('viewBox', `0 0 ${W} ${W}`);
  for (const v of [100, 1e3, 1e4, 1e5]) { const r = G.rad(Math.log10(v)); el('circle', { cx: c, cy: c, r, fill: 'none', stroke: 'var(--line)', 'stroke-width': 1 }, svg); el('text', { x: c + 4, y: c - r - 3, 'font-size': 12, fill: 'var(--mute)' }, svg, money(v)); }
  el('line', { x1: c, y1: c - G.r0, x2: c, y2: c - G.R - 6, stroke: 'var(--acc2)', 'stroke-width': 1, 'stroke-dasharray': '3 4' }, svg);
  el('text', { x: c, y: c - G.R - 12, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600, fill: 'var(--acc2)' }, svg, TT('Halving day'));
  [['1 year', 0.25], ['2 years', 0.5], ['3 years', 0.75]].forEach(([lb, t]) => { const ang = G.angOf(t), x = t === 0.5 ? c : t < 0.5 ? W - 2 : 2, y = c + (G.R + 18) * Math.sin(ang) + 4; el('text', { x, y: t === 0.5 ? y : c - 8, 'text-anchor': t === 0.5 ? 'middle' : t < 0.5 ? 'end' : 'start', 'font-size': 12, fill: 'var(--mute)' }, svg, TT(lb)); });
  const paths = G.laps.map((L) => { const pth = el('path', { d: 'M' + L.pts.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join('L'), fill: 'none', stroke: SPCOL[L.k - 1], 'stroke-width': L.k === 4 ? 2.6 : 1.8, 'stroke-linejoin': 'round' }, svg); el('title', {}, pth, TT(`Cycle from the ${L.yr} halving`)); return pth; });
  G.laps.forEach((L) => { const g = el('circle', { cx: L.pkPt[0], cy: L.pkPt[1], r: 4, fill: SPCOL[L.k - 1], stroke: 'var(--bg)', 'stroke-width': 1.5 }, svg); el('title', {}, g, TT(`Peak of the ${L.yr} cycle`) + ': ' + money(Math.pow(10, S.at(L.pk))) + ', ' + fmtDate(M.isoOf(L.pk))); });
  const [tx, ty] = G.today; el('circle', { cx: tx, cy: ty, r: 7, fill: 'var(--acc)', stroke: 'var(--bg)', 'stroke-width': 2 }, svg);
  el('text', { x: tx + (tx > c ? 10 : -10), y: ty + 4, 'text-anchor': tx > c ? 'start' : 'end', 'font-size': 13, 'font-weight': 700, fill: 'var(--acc2)' }, svg, money(Math.pow(10, S.at(G.end))));
  $('spileg').innerHTML = G.laps.map((L) => `<span><i style="background:${SPCOL[L.k - 1]};height:3px"></i>${esc(TT(`Cycle from the ${L.yr} halving`))}</span>`).join('');
  SPIRAL = paths;
}
function spiralPlay() {
  const ps = SPIRAL || []; if (!ps.length || typeof ps[0].getTotalLength !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const lens = ps.map((p) => p.getTotalLength()), tot = lens.reduce((a, b) => a + b, 0), dur = 7000, t0 = performance.now();
  ps.forEach((p, i) => { p.style.strokeDasharray = lens[i]; p.style.strokeDashoffset = lens[i]; });
  const step = (now) => { let left = (now - t0) / dur * tot; ps.forEach((p, i) => { p.style.strokeDashoffset = lens[i] - Math.max(0, Math.min(lens[i], left)); left -= lens[i]; }); if (now - t0 < dur) requestAnimationFrame(step); else ps.forEach((p) => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; }); };
  requestAnimationFrame(step); tk('spiral-play');
}
function spiralCard() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d'), F = 'Archivo, system-ui, sans-serif';
  g.fillStyle = '#111'; g.fillRect(0, 0, 1080, 1350); g.fillStyle = '#f7931a'; g.fillRect(0, 0, 1080, 14);
  g.fillStyle = '#f4f4f4'; g.font = `800 64px ${F}`; g.fillText(TT('The halving spiral'), 64, 120);
  g.fillStyle = '#b9b9b9'; g.font = `400 32px ${F}`; cardText(g, TT('One lap for each four-year cycle; further out means a higher price'), 64, 172, 952, 40);
  const G = spiralGeo(860, 40), ox = 110, oy = 250;
  g.strokeStyle = '#2b2b2b'; g.lineWidth = 2; for (const v of [100, 1e3, 1e4, 1e5]) { const r = G.rad(Math.log10(v)); g.beginPath(); g.arc(ox + G.c, oy + G.c, r, 0, 2 * Math.PI); g.stroke(); g.fillStyle = '#8a8a8a'; g.font = `400 22px ${F}`; g.fillText(money(v), ox + G.c + 6, oy + G.c - r - 6); }
  G.laps.forEach((L) => { g.strokeStyle = SPHEX[L.k - 1]; g.lineWidth = L.k === 4 ? 5 : 3.5; g.lineJoin = 'round'; g.beginPath(); L.pts.forEach(([x, y], i) => i ? g.lineTo(ox + x, oy + y) : g.moveTo(ox + x, oy + y)); g.stroke(); });
  const [tx, ty] = G.today; g.fillStyle = '#f7931a'; g.beginPath(); g.arc(ox + tx, oy + ty, 12, 0, 2 * Math.PI); g.fill();
  g.font = `800 34px ${F}`; g.textAlign = tx > G.c ? 'left' : 'right'; g.fillText(money(Math.pow(10, S.at(G.end))), ox + tx + (tx > G.c ? 20 : -20), oy + ty + 12); g.textAlign = 'left';
  G.laps.forEach((L, i) => { const x = 64 + i * 250; g.fillStyle = SPHEX[L.k - 1]; g.fillRect(x, 1158, 40, 6); g.fillStyle = '#d6d6d6'; g.font = `400 26px ${F}`; g.fillText(L.yr, x + 52, 1168); });
  g.fillStyle = '#f7931a'; g.font = `700 30px ${F}`; g.fillText('bitcoin.kheai.com', 64, 1290); g.fillStyle = '#8a8a8a'; g.font = `400 24px ${F}`; g.textAlign = 'right'; g.fillText(TT('Not financial advice'), 1016, 1290); g.textAlign = 'left';
  return c;
}
if ($('tipcopy')) $('tipcopy').addEventListener('click', async () => { tk('tip-copy'); const a = $('tipaddr').textContent; try { await navigator.clipboard.writeText(a); $('tipok').textContent = ' ' + TT('Copied'); } catch (e) { $('tipok').textContent = ' ' + a; } setTimeout(() => { $('tipok').textContent = ''; }, 2500); });
if ($('tiplink')) $('tiplink').addEventListener('click', () => tk('tip-open'));
if ($('mailform')) $('mailform').addEventListener('submit', () => tk('mail-subscribe'));
$('spiplay').addEventListener('click', () => { if (!SPIRAL) drawSpiral(); spiralPlay(); });
$('spishare').addEventListener('click', () => { shareCard('spiral').catch(() => {}); });

// ----- Bitcoin and the US economy, and the macro weather card (data/us.json from build/us.js, figures from FRED) -----
let US = null, USK = 'rates';
const median = (a) => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
function usPrep(u) {   // derived monthly columns
  const n = u.months.length, chg = (a, k, rel) => a.map((v, i) => (i >= k && v != null && a[i - k] != null ? (rel ? v / a[i - k] - 1 : v - a[i - k]) : null));
  u.m2y = chg(u.m2, 12, true); u.cpiy = chg(u.cpi, 12, true); u.ff6 = chg(u.ff, 6).map((v) => (v == null ? null : Math.round(v * 100) / 100)); u.un6 = chg(u.un, 6).map((v) => (v == null ? null : Math.round(v * 10) / 10)); u.usd6 = chg(u.usd, 6, true);
  u.fwd = u.btc.map((v, i) => (i + 12 < n ? u.btc[i + 12] / v - 1 : null)); u.btcy = chg(u.btc, 12, true);
  u.fac = u.philly.map((v, i) => (v != null && u.empire[i] != null ? (v + u.empire[i]) / 2 : null));
  const lastCpi = u.cpi.reduce((a, v) => (v != null ? v : a), null); u.real = u.btc.map((v, i) => (u.cpi[i] != null ? v * lastCpi / u.cpi[i] : null));
  return u;
}
function usCase(pred) {   // bitcoin's next-12-month change in past months where pred(i) held: median, months, separate stretches
  const u = US, r = []; let runs = 0, prev = false;
  const i0 = Math.max(0, u.months.indexOf('2014-01'));
  for (let i = i0; i < u.months.length; i++) { const ok = !!pred(i); if (ok && u.fwd[i] != null) { r.push(u.fwd[i]); if (!prev) runs++; } prev = ok && u.fwd[i] != null; }
  return { med: median(r), n: r.length, runs };
}
const usMonth = (k) => fmtDate(k + '-15').replace(/^\d+ /, '');
function corr(a, b) { const x = [], y = []; a.forEach((v, i) => { if (v != null && b[i] != null) { x.push(v); y.push(b[i]); } }); const n = x.length; if (n < 24) return null; const mx = x.reduce((p, q) => p + q) / n, my = y.reduce((p, q) => p + q) / n; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); }
const stx = (c) => `${c.n} months, ${c.runs} ${c.runs === 1 ? 'stretch' : 'stretches'}`;
const caseTxt = (c) => c.n ? TT(`Bitcoin's next year: median ${pct(c.med)}, from ${c.n} months in ${c.runs} separate ${c.runs === 1 ? 'stretch' : 'stretches'}`) : TT('no past months like this since 2014');
function drawUS() {
  if (!US) return; const u = US, svg = $('uschart'); svg.innerHTML = '';
  const W = 640, H = 300, L = 54, Rr = 54, T = 14, B = 28, i0 = u.months.indexOf('2013-01'), n = u.months.length;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const SER = { rates: [['ff', 'Fed funds rate', 'var(--blue)', 1], ['m2y', 'Money supply (M2), yearly change', 'var(--gold)', 100]], surveys: [['philly', 'Philadelphia Fed factory survey', 'var(--blue)', 1], ['empire', 'New York Fed factory survey', 'var(--gold)', 1]], infl: [['cpiy', 'US inflation (CPI), yearly change', 'var(--blue)', 100]], usd: [['usd', 'Broad US dollar index', 'var(--blue)', 1]] }[USK];
  const xs = (i) => L + (i - i0) / (n - 1 - i0) * (W - L - Rr);
  const bl = []; for (let i = i0; i < n; i++) bl.push(Math.log10(u.btc[i])); if (USK === 'infl') for (let i = i0; i < n; i++) if (u.real[i]) bl.push(Math.log10(u.real[i]));
  const bMin = Math.floor(Math.min(...bl)), bMax = Math.ceil(Math.max(...bl)), yb = (v) => H - B - (Math.log10(v) - bMin) / (bMax - bMin) * (H - B - T);
  const rv = []; for (const [k, , , f] of SER) for (let i = i0; i < n; i++) if (u[k][i] != null) rv.push(u[k][i] * f);
  if (!rv.length) { svg.innerHTML = ''; $('usleg').innerHTML = ''; $('uskpi').innerHTML = ''; $('usnote').textContent = TT('These figures haven\u2019t downloaded yet. They should appear after the next weekly update.'); return; } let rMin = Math.min(...rv), rMax = Math.max(...rv); const pad = (rMax - rMin) * 0.08 || 1; rMin -= pad; rMax += pad; const yr = (v) => H - B - (v - rMin) / (rMax - rMin) * (H - B - T);
  for (let e = bMin; e <= bMax; e++) { const y = yb(Math.pow(10, e)); el('line', { x1: L, x2: W - Rr, y1: y, y2: y, stroke: 'var(--line)' }, svg); el('text', { x: L - 6, y: y + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--acc2)' }, svg, money(Math.pow(10, e))); }
  for (let k = 0; k <= 4; k++) { const v = rMin + (rMax - rMin) * k / 4; el('text', { x: W - Rr + 6, y: yr(v) + 4, 'font-size': 11, fill: 'var(--mute)' }, svg, (Math.abs(v) >= 100 ? Math.round(v) : v.toFixed(1)) + (SER[0][3] === 100 || USK === 'rates' ? '%' : '')); }
  if (rMin < 0 && rMax > 0) el('line', { x1: L, x2: W - Rr, y1: yr(0), y2: yr(0), stroke: 'var(--mute)', 'stroke-dasharray': '2 4' }, svg);
  for (let y = 2014; y <= +u.months[n - 1].slice(0, 4); y += 2) { const i = u.months.indexOf(y + '-01'); if (i > 0) el('text', { x: xs(i), y: H - 8, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--mute)' }, svg, String(y)); }
  const line = (vals, f, y, attrs) => { let d = ''; for (let i = i0; i < n; i++) { const v = vals[i]; if (v == null) { continue; } d += (d ? 'L' : 'M') + xs(i).toFixed(1) + ',' + y(v * f).toFixed(1); } if (d) el('path', { d, fill: 'none', ...attrs }, svg); };
  for (const [k, , c, f] of SER) line(u[k], f, yr, { stroke: c, 'stroke-width': 2 });
  line(u.btc, 1, yb, { stroke: 'var(--acc)', 'stroke-width': 2.5 });
  if (USK === 'infl') line(u.real, 1, yb, { stroke: 'var(--acc)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' });
  $('usleg').innerHTML = [`<span><i style="background:var(--acc);height:3px"></i>${esc(TT('Bitcoin, month-end price'))}</span>`].concat(USK === 'infl' ? [`<span><i style="background:var(--acc);height:2px;opacity:.6"></i>${esc(TT('Bitcoin in today\u2019s dollars'))}</span>`] : []).concat(SER.map(([, lb, c]) => `<span><i style="background:${c};height:3px"></i>${esc(TT(lb))}</span>`)).join('');
  const kp = (b, t) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`;
  let K = [], note = '';
  if (USK === 'rates') { const fall = usCase((i) => u.ff6[i] != null && u.ff6[i] <= -0.25), rise = usCase((i) => u.ff6[i] != null && u.ff6[i] >= 0.25), fast = usCase((i) => u.m2y[i] != null && u.m2y[i] > 0.06), slow = usCase((i) => u.m2y[i] != null && u.m2y[i] < 0.03);
    K = [kp(fall.n ? pct(fall.med) : '–', TT(`next year, median, after the Fed rate fell over six months (${stx(fall)})`)), kp(rise.n ? pct(rise.med) : '–', TT(`after it rose (${stx(rise)})`)), kp(fast.n ? pct(fast.med) : '–', TT(`when money supply grew over 6% a year (${stx(fast)})`)), kp(slow.n ? pct(slow.med) : '–', TT(`when it grew under 3% (${stx(slow)})`))];
    note = TT('Since 2013 there have been only a few rate cycles, so each figure rests on a handful of separate stretches. The money supply figure comes out a few weeks after the month ends.'); }
  if (USK === 'surveys') { const up = usCase((i) => u.philly[i] != null && u.empire[i] != null && u.philly[i] > 0 && u.empire[i] > 0), dn = usCase((i) => u.philly[i] != null && u.empire[i] != null && u.philly[i] < 0 && u.empire[i] < 0), c = corr(u.fac, u.btcy);
    K = [kp(up.n ? pct(up.med) : '–', TT(`next year, median, when both surveys were above zero (${stx(up)})`)), kp(dn.n ? pct(dn.med) : '–', TT(`when both were below zero (${stx(dn)})`)), kp(c == null ? '–' : c.toFixed(2), TT('how closely the surveys moved with bitcoin\u2019s yearly change (1 = in step, 0 = no link)'))];
    note = TT('Above zero means more factories in that region reported business getting better than worse. These two regional surveys stand in for the national PMI, which is not free to republish.'); }
  if (USK === 'infl') { let rec = i0, rr = i0; for (let i = i0; i < n; i++) { if (u.btc[i] > u.btc[rec]) rec = i; if (u.real[i] != null && u.real[i] > (u.real[rr] || 0)) rr = i; } const c = corr(u.cpiy, u.btcy);
    K = [kp(money(u.real[rr]), TT(`highest month-end price in today\u2019s dollars, ${usMonth(u.months[rr])}`)), kp(money(u.btc[rec]), TT(`highest month-end price in the dollars of the day, ${usMonth(u.months[rec])}`)), kp(c == null ? '–' : c.toFixed(2), TT('how closely bitcoin\u2019s yearly change moved with US inflation (1 = in step, 0 = no link)'))];
    note = TT('If bitcoin reliably rose with prices, that last figure would be well above zero. Prices are adjusted with the US consumer price index.'); }
  if (USK === 'usd') { const dn = usCase((i) => u.usd6[i] != null && u.usd6[i] <= -0.02), upc = usCase((i) => u.usd6[i] != null && u.usd6[i] >= 0.02), c = corr(u.usd.map((v, i) => (i >= 12 && v != null && u.usd[i - 12] != null ? v / u.usd[i - 12] - 1 : null)), u.btcy);
    K = [kp(dn.n ? pct(dn.med) : '–', TT(`next year, median, after the dollar fell 2% or more over six months (${stx(dn)})`)), kp(upc.n ? pct(upc.med) : '–', TT(`after it rose 2% or more (${stx(upc)})`)), kp(c == null ? '–' : c.toFixed(2), TT('how closely the dollar\u2019s yearly change moved with bitcoin\u2019s (1 = in step, \u22121 = opposite)'))];
    note = TT('The broad dollar index compares the dollar with the currencies of the main US trading partners. The link with bitcoin has come and gone over the years.'); }
  $('uskpi').innerHTML = K.join(''); $('usnote').innerHTML = `<span>${esc(note)}</span> <span>${esc(TT('Overlapping months share the same moves, so the real number of examples is the count of stretches.'))}</span>`;
}
function drawWeather() {
  if (!US) return; const u = US, n = u.months.length, at = (a) => { for (let i = n - 1; i >= 0; i--) if (a[i] != null) return i; return -1; };
  const rows = [];
  { const i = at(u.ff6); if (i >= 0) { const v = u.ff6[i], st = v <= -0.25 ? 'falling' : v >= 0.25 ? 'rising' : 'flat', c = usCase((j) => u.ff6[j] != null && (st === 'falling' ? u.ff6[j] <= -0.25 : st === 'rising' ? u.ff6[j] >= 0.25 : Math.abs(u.ff6[j]) < 0.25)); rows.push([TT(`Fed interest rate: ${st}`), TT(`${u.ff[i].toFixed(2)}% in ${usMonth(u.months[i])}, ${v >= 0 ? 'up' : 'down'} ${Math.abs(v).toFixed(2)} points in six months`), c]); } }
  { const i = at(u.m2y); if (i >= 0) { const v = u.m2y[i], st = v > 0.06 ? 'growing fast' : v < 0.03 ? 'growing slowly' : 'growing steadily', c = usCase((j) => u.m2y[j] != null && (v > 0.06 ? u.m2y[j] > 0.06 : v < 0.03 ? u.m2y[j] < 0.03 : u.m2y[j] >= 0.03 && u.m2y[j] <= 0.06)); rows.push([TT(`Money supply: ${st}`), TT(`${pct(v)} over the year to ${usMonth(u.months[i])}`), c]); } }
  { const i = at(u.usd6); if (i >= 0) { const v = u.usd6[i], st = v <= -0.02 ? 'weakening' : v >= 0.02 ? 'strengthening' : 'steady', c = usCase((j) => u.usd6[j] != null && (st === 'weakening' ? u.usd6[j] <= -0.02 : st === 'strengthening' ? u.usd6[j] >= 0.02 : Math.abs(u.usd6[j]) < 0.02)); rows.push([TT(`US dollar: ${st}`), TT(`${pct(v)} over the six months to ${usMonth(u.months[i])}`), c]); } }
  { const i = at(u.un6); if (i >= 0) { const v = u.un6[i], st = v >= 0.3 ? 'rising' : v <= -0.3 ? 'falling' : 'steady', c = usCase((j) => u.un6[j] != null && (st === 'rising' ? u.un6[j] >= 0.3 : st === 'falling' ? u.un6[j] <= -0.3 : Math.abs(u.un6[j]) < 0.3)); rows.push([TT(`Unemployment: ${st}`), TT(`${u.un[i].toFixed(1)}% in ${usMonth(u.months[i])}, ${v >= 0 ? 'up' : 'down'} ${Math.abs(v).toFixed(1)} points in six months`), c]); } }
  { const i = at(u.fac); if (i >= 0) { const v = u.fac[i], st = v > 0 ? 'growing' : 'shrinking', c = usCase((j) => u.fac[j] != null && (v > 0 ? u.fac[j] > 0 : u.fac[j] <= 0)); rows.push([TT(`Factories: ${st}`), TT(`Philadelphia and New York Fed surveys average ${v.toFixed(1)} in ${usMonth(u.months[i])}`), c]); } }
  if (!rows.length) return;
  $('wxlist').innerHTML = rows.map(([h, d, c]) => `<li><b>${esc(h)}</b><span>${esc(d)}</span><span>${esc(caseTxt(c))}</span></li>`).join('');
  $('wxnote').textContent = TT('Each reading uses the latest month published. The past months counted start in 2014, so each line rests on a few separate stretches. Updated every Saturday.');
  $('weather').hidden = false;
}
async function loadUS() {
  try { const r = await fetch(ROOT + 'data/us.json', { cache: 'no-cache' }); if (!r.ok) return; US = usPrep(await r.json()); } catch (e) { return; }
  $('usecon').hidden = false; drawWeather(); if (DRAWN.has('y')) drawUS();
  $('ussrc').innerHTML = `<span>${esc(TT('Sources, via FRED (Federal Reserve Bank of St. Louis):'))}</span> <span data-noi18n>Board of Governors of the Federal Reserve System; US Bureau of Labor Statistics;</span> <span>${esc(TT('Federal Reserve Bank of Philadelphia, Manufacturing Business Outlook Survey; Federal Reserve Bank of New York, Empire State Manufacturing Survey.'))}</span>`;
}
for (const b of document.querySelectorAll('#usseg button')) b.addEventListener('click', () => { USK = b.dataset.u; for (const x of document.querySelectorAll('#usseg button')) x.setAttribute('aria-pressed', String(x === b)); drawUS(); tk('us-' + USK); });
const DRAWN = new Set();
function drawTab(t) { if (!S || DRAWN.has(t) || !TABDRAW[t]) return; DRAWN.add(t); TABDRAW[t](); }
// ----- Start here, for a first visit -----
const SKEY = 'btc-seen-start';
function startInit() { let seen = false; try { seen = !!localStorage.getItem(SKEY); } catch (e) {} if (!seen) $('start').hidden = false; }
function startDone() { $('start').hidden = true; try { localStorage.setItem(SKEY, '1'); } catch (e) {} }

// ----- Find anything -----
const FINDKW = { stack: 'portfolio holdings my stack bought tracker wallet', goal: 'goal plan planner save saving target monthly how much', today: 'summary today big screen tv', forecast: 'forecast prediction price outlook chart', record: 'accuracy backtest track record diary trust', live: 'blocks fees mempool network live', alerts: 'alert notify notification', game: 'guess game beat', conv: 'sats satoshi convert converter ringgit rm usd dollar', supply: '21 million supply halving countdown lost coins mined', pools: 'mining miners pools hashrate who mines', odds: 'target odds chance probability fall', draw: 'draw path sketch', cycles: 'halving cycle peak low', signals: 'bottom signals 200-week average', events: 'news events', months: 'month seasonality calendar', days: 'daily moves heatmap', myday: 'birthday wedding date your day', quiz: 'quiz test game questions', nasi: 'nasi lemak sats plate', plist: 'myvi teh tarik salary pay house prices malaysia', vs: 'gold s&p shares stocks compare cash', dcasec: 'dca regular buy calculator', recaps: 'weekly recap summary sunday calendar reminder', embedsec: 'embed widget iframe blog card feed rss', faq: 'questions faq answers' };
const TABNAME = { o: 'Outlook', l: 'Live', d: 'Odds', y: 'History', t: 'Tools' };
let FINDIX = null, findSel = 0, findHits = [];
function findIndex() {
  const out = [];
  for (const [t, list] of Object.entries(TOC)) for (const [id, label] of list) { const el = document.getElementById(id); if (!el) continue; out.push({ id, t, el, label: TT(label), hay: (label + ' ' + (FINDKW[id] || '') + ' ' + (el.querySelector('h2,h3') ? el.querySelector('h2,h3').textContent : '') + ' ' + tr2(label)).toLowerCase() }); }
  document.querySelectorAll('#faq h3').forEach((h) => out.push({ id: 'faq', t: 't', el: h, label: h.textContent, hay: h.textContent.toLowerCase() }));
  return out;
}
const tr2 = (x) => (LANG !== 'en' && typeof tr === 'function' && tr(x)) || '';
function findRun() {
  const q = $('find').value.trim().toLowerCase(), box = $('findres');
  if (!q) { box.hidden = true; return; }
  if (!FINDIX) FINDIX = findIndex();
  const words = q.split(/\s+/).filter(Boolean);
  findHits = FINDIX.map((e) => ({ e, sc: words.reduce((a, w) => a + (e.hay.includes(w) ? (e.label.toLowerCase().includes(w) ? 2 : 1) : 0), 0) })).filter((x) => x.sc >= words.length).sort((a, b) => b.sc - a.sc).slice(0, 7).map((x) => x.e);
  findSel = 0;
  box.innerHTML = findHits.length ? findHits.map((e, i) => `<button type="button" data-i="${i}"${i === 0 ? ' class="on"' : ''}>${esc(e.label)}<small>${esc(TT(TABNAME[e.t]))}</small></button>`).join('') : `<p>Nothing found. Try halving, forecast, nasi or quiz.</p>`;
  box.hidden = false;
}
function findGo(i) { const e = findHits[i]; if (!e) return; $('findres').hidden = true; $('find').value = ''; tk('find'); setTab(e.t, false, true); e.el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }

// ----- The halving in your calendar -----
function halvingIcs() {
  const t = tipNow(), per = NET.ok && NET.diff && NET.diff.timeAvg ? NET.diff.timeAvg : 600000, at = new Date(t.ts + (HALF_BLOCK - t.h) * per);
  const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, ''), next = new Date(at.getTime() + 86400000), stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//bitcoin.kheai.com//Bitcoin price outlook//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:halving-5@bitcoin.kheai.com', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + ymd(at), 'DTEND;VALUE=DATE:' + ymd(next), 'SUMMARY:Bitcoin halving (estimate)', `DESCRIPTION:Block 1\\,050\\,000 is expected around this day\\, when the reward per block drops from 3.125 to 1.5625 BTC. This date is an estimate made on ${new Date().toISOString().slice(0, 10)} and can shift by days. The countdown on bitcoin.kheai.com tracks it.`, 'URL:https://bitcoin.kheai.com/', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); a.download = 'bitcoin-halving-2028.ics'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); tk('calendar-halving');
}

function drawAll() { drawToc(); presets(); headline(); render(); drawSummary(); staleNote(); statusNote(); DRAWN.clear(); drawTab(tab); }
function statusNote() { $('status').textContent = LIVE ? `Daily closes to ${fmtDate(M.isoOf(CLOSE))}; today's price is live from ${LIVE.src}${LAST - CLOSE > 1 ? `, with the ${LAST - CLOSE - 1} days in between drawn as a straight line` : ''}.` : `Daily closes to ${fmtDate(M.isoOf(CLOSE))}.`; }
function staleNote() {
  const today = M.dayOf(new Date().toISOString().slice(0, 10)), age = today - CLOSE, el2 = $('stale');
  if (age > 9) { el2.hidden = false; el2.textContent = `Daily prices were last updated on ${fmtDate(M.isoOf(CLOSE))}, ${age} days ago. The weekly refresh may have missed a run, so the forecasts use older prices${LIVE ? ', with today\u2019s live price joined on by a straight line' : ''}.`; }
  else el2.hidden = true;
}
let ROWS = null;
function applyLive(live, fx) {
  let changed = false;
  if (fx) { const old = CUR.rate; FX = fx; const nr = rateOf(CUR.code); if (CUR.code !== 'USD' && CUR.rate !== nr) {
    if (+$('target').value === Math.round(100000 * old / 100) * 100) $('target').value = Math.round(100000 * nr / 100) * 100;
    if (+$('damt').value === Math.round(100 * old)) $('damt').value = Math.round(100 * nr);
    CUR.rate = nr; changed = true; } fxNote(); }
  const rows = extendWithLive(ROWS, live);
  if (rows.length !== ROWS.length) {
    const wasToday = st.asOf === LAST;
    S = M.makeSeries(rows); LAST = S.day0 + S.n - 1;
    LIVE = { ...live, when: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
    if (wasToday) st.asOf = LAST; $('asof').max = LAST; $('asof').value = st.asOf;
    measureEvents(); changed = true;
  }
  if (changed) drawAll();
}
async function load() {
  const liveP = Promise.all([livePrice(), liveFX()]);
  const res = await fetch(ROOT + 'data/btc_daily.csv', { cache: 'no-cache' });
  let text = '';
  if (res.body && res.body.getReader) { const rd = res.body.getReader(), dec = new TextDecoder(); let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; got += value.length; text += dec.decode(value, { stream: true }); if (!SNAP) $('answer').textContent = `Loading daily prices… ${Math.round(got / 1024)} KB`; } text += dec.decode(); } else text = await res.text();
  let rows = text.trim().split('\n').slice(1).map((l) => { const p = l.split(','); return [p[0], +p[1]]; });
  CLOSE = M.dayOf(rows[rows.length - 1][0]); ROWS = rows;
  S = M.makeSeries(rows); LAST = S.day0 + S.n - 1;
  const [evR, btR, diR, rmR] = await Promise.all(['data/events.json', 'data/backtest.json', 'data/diary.csv', 'data/rm_index.json'].map((u) => fetch(ROOT + u, { cache: 'no-cache' }).catch(() => null)));
  try { RMI = await rmR.json(); } catch (e) { RMI = null; }
  try { EVENTS = await evR.json(); } catch (e) { EVENTS = []; }
  try { BT = await btR.json(); } catch (e) { BT = null; }
  try { const r = diR; if (r.ok) DIARY = (await r.text()).trim().split('\n').slice(1).map((l) => { const c = l.split(','); return { made: c[0], close: +c[1], r90: [+c[2], +c[3], +c[4]], r365: [+c[5], +c[6], +c[7]] }; }).filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.made) && r.close > 0); } catch (e) { DIARY = []; }
  measureEvents();
  EVENTS.sort((a, b) => a.date < b.date ? -1 : 1).forEach((e, i) => { e.i = i; });
  const cats = [...new Set(EVENTS.map((e) => e.cat))].sort();
  $('cat').insertAdjacentHTML('beforeend', cats.map((c) => `<option value="${esc(c)}">${esc(c[0].toUpperCase() + c.slice(1))}</option>`).join(''));
  const measured = EVENTS.filter((e) => e.m30 != null);
  $('evsub').textContent = `${EVENTS.length} dated events since 2011. Of the ${measured.length} old enough to measure, ${measured.filter((e) => e.m30 < 0).length} were followed by a lower price 30 days later, but where the cycle stood mattered more than the news itself. Each event links to its source.`;
  const a = $('asof'); a.min = M.dayOf('2016-01-01'); a.max = LAST;
  st.h = $('h').value; st.m = $('m').value; st.z = $('z').value; st.damp = +$('damp').value;
  st.asOf = LAST; readHash(); if (wantCur) { setCurrency(wantCur, false); if (!gotT) $('target').value = Math.round(100000 * CUR.rate / 100) * 100; if (!gotP) $('damt').value = Math.round(100 * CUR.rate); } if (st.asOf < M.dayOf('2016-01-01') || st.asOf > LAST) st.asOf = LAST; a.value = st.asOf;
  if (location.hash.startsWith('#v-') && (st.asOf !== LAST || Math.round(st.damp * 100) !== 60)) document.querySelector('details.more').open = true;
  try { const m = JSON.parse(localStorage.getItem(MDKEY)); if (m && m.iso) { $('mdate').value = m.iso; $('mwhat').value = m.what || ''; } } catch (e) {}
  drawAll(); chartKeys(); startInit(); loadUS(); if (wantBig) bigOpen(); if (wantSec) secGo(wantSec); offlineNote(); addEventListener('online', offlineNote); addEventListener('offline', offlineNote);
  if ('IntersectionObserver' in window) new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) startNet(); }).observe($('live')); else startNet();
  new ResizeObserver(() => { drawNasi(); }).observe($('nasichart'));
  new ResizeObserver(() => { drawPath(); }).observe($('drawsvg')); new ResizeObserver(() => { drawSupply(); }).observe($('supsvg')); new ResizeObserver(() => { drawPlist(); }).observe($('plchart'));
  new ResizeObserver(() => { drawVS(); }).observe($('vschart'));
  let dW = 0; new ResizeObserver(() => { const w = $('dayschart').clientWidth; if (w !== dW) { dW = w; drawDays(); } }).observe($('dayschart'));
  if (PAGELANG !== 'en') setLang(PAGELANG, true); else if (!CANPAGES && wantLang) setLang(wantLang, true);
  liveP.then(([live, fx]) => applyLive(live, fx)).catch(() => {});
  new ResizeObserver(() => { drawMain(); }).observe($('main'));
  new ResizeObserver(() => { drawCycles(); }).observe($('cyc'));
  new ResizeObserver(() => { drawDrawdown(); }).observe($('dd'));
  new ResizeObserver(() => { drawEventPaths(); }).observe($('evpath'));
  new ResizeObserver(() => { drawDCA(); }).observe($('dca'));
  new ResizeObserver(() => { drawSignals(); }).observe($('wma'));
  new ResizeObserver(() => { drawMonths(); }).observe($('mon'));
}

$('h').addEventListener('change', (e) => { st.h = e.target.value; ZOOM = null; render(); });
$('m').addEventListener('change', (e) => { st.m = e.target.value; render(); });
$('z').addEventListener('change', (e) => { st.z = e.target.value; ZOOM = null; drawMain(); });
zoomInit();
$('sadd').addEventListener('click', stkAdd);
for (const id of ['spaid', 'sbtc']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') stkAdd(); });
let gRaf = 0; for (const id of ['ggoal', 'ghave', 'gby']) $(id).addEventListener('input', () => { if (!gRaf) gRaf = requestAnimationFrame(() => { gRaf = 0; if (S) drawGoal(); }); });
document.querySelectorAll('[data-big]').forEach((b) => b.addEventListener('click', bigOpen));
$('bigclose').addEventListener('click', bigClose);
$('big').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); bigClose(); } else if (e.key === 'Tab') { e.preventDefault(); $('bigclose').focus(); } });
document.addEventListener('visibilitychange', () => { if (BIG && !document.hidden) { bigLock(); bigPrice(); } });
let rafA = 0; $('asof').addEventListener('input', (e) => { st.asOf = +e.target.value; if (!rafA) rafA = requestAnimationFrame(() => { rafA = 0; render(); }); });
$('damp').addEventListener('input', (e) => { st.damp = +e.target.value; render(); });
$('backtoday').addEventListener('click', () => { st.asOf = LAST; $('asof').value = LAST; render(); });
$('cat').addEventListener('change', eventsTable);
$('target').addEventListener('input', drawOdds);
$('tdate').addEventListener('input', drawOdds);
addEventListener('claude:export', (e) => e.detail.setRows('#evtab', EVENTS.slice().reverse().map((v) => ({ Date: v.date, Event: v.title, Kind: v.cat, Note: v.note, 'Price that day': money(v.p0), '30 days later': v.m30 == null ? 'not yet' : pct(v.m30), '90 days later': v.m90 == null ? 'not yet' : pct(v.m90), Source: v.src }))));
$('cUSD').addEventListener('click', () => { setCurrency('USD', true); saveHash(); });
$('cMYR').addEventListener('click', () => { setCurrency('MYR', true); saveHash(); });
$('cMore').addEventListener('change', (e) => { setCurrency(e.target.value || 'USD', true); saveHash(); });
for (const id of ['damt', 'dstart', 'dfreq']) { $(id).addEventListener('input', drawDCA); $(id).addEventListener('change', () => { drawDCA(); saveHash(); }); }
$('evmore').addEventListener('click', () => { evAll = !evAll; eventsTable(); });
$('cat').addEventListener('change', () => { evAll = false; });
$('tabbar').addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (b) setTab(b.dataset.t, true, true); });
$('tabbar').addEventListener('keydown', (e) => { const order = ['o', 'l', 'd', 'y', 't']; let i = order.indexOf(tab); if (e.key === 'ArrowRight') i = (i + 1) % 5; else if (e.key === 'ArrowLeft') i = (i + 4) % 5; else if (e.key === 'Home') i = 0; else if (e.key === 'End') i = 4; else return; e.preventDefault(); setTab(order[i], true, true); document.querySelector(`#tabbar button[data-t="${order[i]}"]`).focus(); });
$('toc').addEventListener('click', (e) => { const b = e.target.closest('button[data-go]'); if (b) { tk('jump-' + b.dataset.go); $(b.dataset.go).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } });
$('summary').addEventListener('click', (e) => { const b = e.target.closest('button[data-go]'); if (b) go(b.dataset.go); });
document.querySelector('nav.jump').addEventListener('click', (e) => { const t = e.target.closest('button[data-t]'); if (t) { setTab(t.dataset.t, false, true); return; } const b = e.target.closest('button[data-go]'); if (b) { setTab(TABOF[b.dataset.go] || 'o', false, true); } if (b) $(b.dataset.go).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
$('replay').addEventListener('click', () => replayStart());
$('vidbtn').addEventListener('click', replayVideo);
$('sndbtn').addEventListener('click', sndToggle);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && RP) replayStop(); });
$('daysmore').addEventListener('click', () => { DAYS_ALL = !DAYS_ALL; drawDays(); });
$('vsy').addEventListener('change', () => drawVS());
$('aset').addEventListener('click', addAlert);
$('aprice').addEventListener('keydown', (e) => { if (e.key === 'Enter') addAlert(); });
$('alist').addEventListener('click', (e) => { const i = e.target.dataset && e.target.dataset.ai; if (i == null) return; ALERTS.splice(+i, 1); aSave(); $('anote').dataset.msg = ''; drawAlerts(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && ALERTS.some((a) => !a.hit)) checkAlerts(); });
for (const b of document.querySelectorAll('#langseg button')) b.addEventListener('click', () => setLang(b.dataset.lang));
$('shareimg').addEventListener('click', () => { shareCard('outlook').catch(() => {}); });
$('sharenasi').addEventListener('click', () => { if (NASI) shareCard('nasi').catch(() => {}); });
$('shareguess').addEventListener('click', () => { shareCard('guess').catch(() => {}); });
$('plate').addEventListener('input', () => drawNasi());
drawEvents();
$('start').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) { tk('start-' + b.dataset.go); startDone(); go(b.dataset.go); } else if (b.id === 'startclose') { tk('start-close'); startDone(); } });
$('find').addEventListener('input', findRun);
$('find').addEventListener('keydown', (e) => { if ($('findres').hidden) return; const n = findHits.length; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); findSel = (findSel + (e.key === 'ArrowDown' ? 1 : n - 1)) % Math.max(1, n); $('findres').querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === findSel)); } else if (e.key === 'Enter') { e.preventDefault(); findGo(findSel); } else if (e.key === 'Escape') { $('findres').hidden = true; } });
$('findres').addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b) findGo(+b.dataset.i); });
document.addEventListener('click', (e) => { if (!e.target.closest('.find')) $('findres').hidden = true; });
$('halvcal').addEventListener('click', halvingIcs);
$('sundaycal').addEventListener('click', () => tk('calendar-sunday'));
for (const [id, k] of [['cvRM', 'RM'], ['cvUSD', 'USD'], ['cvSAT', 'SAT'], ['cvBTC', 'BTC']]) $(id).addEventListener('input', () => { if ($(id).value !== '') drawConv(k); });
$('conv').addEventListener('change', () => tk('converter'), { once: true });
$('quizbox').addEventListener('click', quizClick);
$('plsel').addEventListener('change', () => drawPlist());
$('mdate').addEventListener('change', () => { drawMyDay(); tk('your-day'); }); $('mwhat').addEventListener('input', () => drawMyDay());
$('sharedraw').addEventListener('click', () => { shareCard('draw').catch(() => {}); });
$('sharemd').addEventListener('click', () => { shareCard('myday').catch(() => {}); });
$('embedcopy').addEventListener('click', async () => { tk('embed-copy'); try { await navigator.clipboard.writeText($('embedcode').textContent); $('embedok').textContent = 'Copied'; } catch (e) { const r = document.createRange(); r.selectNodeContents($('embedcode')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); $('embedok').textContent = 'Selected: press Ctrl+C or Copy'; } });
setInterval(() => { if (S && !document.hidden && tab === 'l') hTick(); }, 1000);
$('nasiy').addEventListener('change', () => drawNasi());
$('share').addEventListener('click', () => {
  saveHash(); const url = location.href.split('#')[0] + '#' + viewHash();
  const done = (msg) => { $('copied').textContent = msg; setTimeout(() => { $('copied').textContent = ''; }, 2500); };
  try { navigator.clipboard.writeText(url).then(() => done('Link copied'), () => done(url)); } catch (e) { done(url); }
});
// one-tap share links: the forecast line and the current view's link, filled in just before the tap opens them
function shareLinks() { saveHash(); const url = location.href.split('#')[0] + '#' + viewHash(), u = encodeURIComponent(url), t = encodeURIComponent(TT('Bitcoin price outlook') + ': ' + ($('answer').textContent || '').trim());
  $('shwa').href = `https://wa.me/?text=${t}%20${u}`; $('shtg').href = `https://t.me/share/url?url=${u}&text=${t}`; $('shx').href = `https://x.com/intent/post?text=${t}&url=${u}`; $('shfb').href = `https://www.facebook.com/sharer/sharer.php?u=${u}`; }
for (const [id, n] of [['shwa', 'whatsapp'], ['shtg', 'telegram'], ['shx', 'x'], ['shfb', 'facebook']]) { const a = $(id); if (!a) continue; const go = () => { try { if (S) shareLinks(); } catch (e) {} }; a.addEventListener('pointerdown', go); a.addEventListener('focus', go); a.addEventListener('click', () => { go(); tk('share-' + n); }); }
$('target').addEventListener('change', saveHash);
$('tdate').addEventListener('change', saveHash);
$('z').addEventListener('change', saveHash);
const onNav = () => { if (S && location.hash.startsWith('#v-') && location.hash !== '#' + viewHash()) { readHash(); render(); } };
addEventListener('hashchange', onNav); addEventListener('popstate', onNav);
if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude\.(ai|site)|claudeusercontent/.test(location.hostname)) { try { navigator.serviceWorker.register(ROOT + 'sw.js', { scope: ROOT || './' }).catch(() => {}); } catch (e) {} }
load().catch((err) => { $('answer').textContent = 'The price data could not be loaded. Try reloading the page.'; console.error(err); });
}
