// The code for the Live, Odds, History and Tools screens, loaded by app.js the first time one opens or once the page is idle.
// It shares app.js's globals; see loadMore() in app.js.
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

// ----- Month patterns -----
let MON = null;
const MNAME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function monthData() {
  if (MON && MON.last === LAST) return MON;
  const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const endOf = (y, m) => M.dayOf(new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)); // m is 1-based
  const by = Array.from({ length: 12 }, () => []); let cur = null;
  for (let y = 2012; ; y++) { let stop = false; for (let m = 1; m <= 12; m++) {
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
    const tip = $('tip11');
    svg.onpointermove = svg.onpointerdown = (e) => { const r = svg.getBoundingClientRect(), px = e.clientX - r.left, d = d0 + (px - L) / (W - L - R) * (d1 - d0); if (d < d0 || d > d1) { tip.style.display = 'none'; return; } const at = (k) => { const s = ser[k]; let best = s[0]; for (const p of s) if (Math.abs(p[0] - d) < Math.abs(best[0] - d)) best = p; return best; }; const b = at('btc'); tip.innerHTML = `<b>${esc(fmtDate(M.isoOf(b[0])))}</b>` + ['btc', 'sp', 'gold', 'real'].map((k) => `<br>${esc(NAMES[k])}: RM${Math.round(at(k)[1]).toLocaleString('en-US')}`).join(''); tip.style.display = 'block'; tip.style.left = Math.min(Math.max(0, px + 12), r.width - tip.offsetWidth) + 'px'; tip.style.top = '8px'; };
    svg.onpointerleave = () => { tip.style.display = 'none'; };
  }
  const dd = (s) => { let pk = 0, worst = 0; for (const [, v] of s) { pk = Math.max(pk, v); worst = Math.min(worst, v / pk - 1); } return worst; };
  $('vstab').innerHTML = '<thead><tr><th>Kept as</th><th>Worth today</th><th>Change</th><th>Worst fall along the way</th></tr></thead><tbody>' + ['btc', 'sp', 'gold', 'cash', 'real'].map((k) => { const v = ser[k][ser[k].length - 1][1]; return `<tr${k === 'btc' ? ' class="hl"' : ''}><td><i class="sw" style="background:${VSC[k]}"></i>${esc(NAMES[k])}</td><td>RM${Math.round(v).toLocaleString('en-US')}</td><td>${pct(v / 1000 - 1)}</td><td>${k === 'cash' || k === 'real' ? '\u2013' : pct(dd(ser[k]))}</td></tr>`; }).join('') + '</tbody>';
  $('vsnote').textContent = `Everything is in ringgit at the monthly average rate, so a weaker ringgit lifts all three. Bitcoin uses the close on the 1st of each month; gold and the S&P 500 use monthly averages (gold to ${fmtDate(RMI.goldLast + '-01').replace(/^1 /, '')}), and the last point uses today's prices where known. The S&P 500 line leaves out dividends, which would add about 1 to 2% a year. "Cash, after price rises" is what RM1,000 still buys, from Malaysia's consumer prices (World Bank, to ${RMI.cpiLast}). The KLCI and fixed deposits are left out because no free data with a clear licence could be found. Worst falls are measured month to month, so daily dips were deeper. Past results don't show what comes next.`;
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

// ----- Malaysian prices in bitcoin -----
const PLIST = {
  pay: { name: 'Median monthly pay', short: 'A month\u2019s median pay', v: { 2012: 1566, 2013: 1700, 2014: 1800, 2015: 1942, 2016: 2000, 2017: 2160, 2018: 2308, 2019: 2442, 2020: 2076, 2021: 2256, 2022: 2429, 2023: 2602, 2024: 2793, 2025: 2940 }, src: 'DOSM Salaries & Wages Survey, median for Malaysian citizens (2020 to 2022 as revised)' },
  myvi: { name: 'Perodua Myvi', short: 'The cheapest new Myvi', v: { 2014: 40650, 2015: 39515, 2016: 39515, 2017: 44300, 2018: 41808, 2020: 41292, 2021: 45700, 2022: 45700, 2023: 46500, 2026: 46500 }, src: 'cheapest version, on the road without insurance, from The Star (2011) and paultan.org price lists' },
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

// ----- Beat holding: a history game with pretend money -----
// A year of real daily closes from a hidden start, played a week at a time. The start date and prices stay hidden
// (the chart is rebased to 100) until the end. A link ?hold=STARTDAY.RETURN#hold gives a friend the same year.
const HCH = (() => { const m = /[?&]hold=(\d{4,6})\.(-?\d{1,5})(?:&|$)/.exec(location.search); return m ? { start: +m[1], ret: +m[2] } : null; })();
let HG = null;
const rmOf = (d) => Math.pow(10, S.at(d)) * fxOn('MYR', M.isoOf(d)), rmTxt = (v) => 'RM' + Math.round(v).toLocaleString('en-US');
function holdNew(ch) {
  const lo = Math.max(S.day0 + 120, M.dayOf('2013-01-01')), hi = CLOSE - 365;
  const start = ch && ch.start >= lo && ch.start <= hi ? ch.start : lo + Math.floor(Math.random() * (hi - lo));
  HG = { start, wk: 0, cash: 1000, btc: 0, trades: 0, friend: ch ? ch.ret : null, done: false };
}
const holdDay = () => HG.start + HG.wk * 7, holdVal = (d) => HG.cash + HG.btc * rmOf(d);
function holdChart() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), W = 600, H = 220, P = 30, a = HG.start - 90, b = HG.start + 364, now = HG.done ? b : holdDay(), base = S.at(HG.start);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', TT('Price so far, with the start at 100'));
  let lo = Infinity, hi = -Infinity; for (let d = a; d <= now; d++) { const v = S.at(d) - base; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  lo = Math.min(lo, -0.15) - 0.03; hi = Math.max(hi, 0.15) + 0.03;
  const x = (d) => 4 + (d - a) / (b - a) * (W - 8 - P), y = (v) => 8 + (hi - v) / (hi - lo) * (H - 30);
  for (const g of [50, 100, 200, 400]) { const v = Math.log10(g / 100); if (v > lo && v < hi) { el('line', { x1: 4, x2: W - P, y1: y(v), y2: y(v), stroke: 'var(--line)', 'stroke-width': 1 }, svg); el('text', { x: W - P + 4, y: y(v) + 4, 'font-size': 13, fill: 'var(--mute)' }, svg, String(g)); } }
  el('line', { x1: x(HG.start), x2: x(HG.start), y1: 4, y2: H - 22, stroke: 'var(--acc)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }, svg);
  let pth = ''; for (let d = a; d <= now; d++) pth += (pth ? 'L' : 'M') + `${x(d).toFixed(1)},${y(S.at(d) - base).toFixed(1)}`;
  el('path', { d: pth, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
  for (const t of HG.marks || []) el('circle', { cx: x(t.d), cy: y(S.at(t.d) - base), r: 5, fill: t.buy ? 'var(--up)' : 'var(--dn)' }, svg);
  el('text', { x: x(HG.start), y: H - 6, 'font-size': 13, 'text-anchor': 'middle', fill: 'var(--mute)' }, svg, HG.done ? I18.loc(fmtDate(M.isoOf(HG.start)), LANG) : TT('Day one'));
  if (HG.done) el('text', { x: x(b), y: H - 6, 'font-size': 13, 'text-anchor': 'end', fill: 'var(--mute)' }, svg, I18.loc(fmtDate(M.isoOf(b)), LANG));
  return svg;
}
function drawHold() {
  const box = $('holdbox'); if (!box || !S) return;
  if (!HG) { box.innerHTML = HCH ? `<p class="q">${esc(TT(`A friend got ${pct(HCH.ret / 100)} from the same hidden year. Can you do better?`))}</p><div class="opts"><button type="button" id="hstart" data-ch="1">Take the challenge</button></div>` : `<p class="q">${esc(TT('52 weeks, about three minutes.'))}</p><div class="opts"><button type="button" id="hstart">Start the game</button></div>`; return; }
  const d = holdDay(), v = holdVal(d), end = HG.start + 364;
  if (HG.done) {
    const hold = 1000 * rmOf(end) / rmOf(HG.start), mine = holdVal(end), r = mine / 1000 - 1, rh = hold / 1000 - 1, beat = mine > hold;
    HG.ret = Math.round(r * 100);
    box.innerHTML = `<p class="big">${rmTxt(mine)}</p><p class="q">${esc(TT(beat ? `You beat holding. Buying on day one and holding would have made ${rmTxt(hold)}.` : `Holding won this time. Buying on day one and holding would have made ${rmTxt(hold)}.`))}</p><p>${esc(TT(`These were real prices from ${fmtDate(M.isoOf(HG.start))} to ${fmtDate(M.isoOf(end))}. You made ${HG.trades} trades; your result was ${pct(r)} against ${pct(rh)} for holding.`))}</p>${HG.friend != null ? `<p class="q">${esc(TT(HG.ret > HG.friend ? `You beat your friend's ${pct(HG.friend / 100)}.` : HG.ret === HG.friend ? `A tie with your friend's ${pct(HG.friend / 100)}.` : `Your friend's ${pct(HG.friend / 100)} still stands.`))}</p>` : ''}<div id="hchart"></div><div class="opts"><button type="button" id="hchal">Challenge a friend</button><button type="button" id="hagain">Play another year</button><button type="button" id="sharehold">Share my result</button></div><p class="ex" id="hok" role="status"></p><p><small>${esc(TT('A game with past prices. It shows how hard timing is, not what to do next.'))}</small></p>`;
    $('hchart').appendChild(holdChart()); return;
  }
  box.innerHTML = `<p><b>${esc(TT(`Week ${HG.wk + 1} of 52`))}</b> \u00b7 ${esc(TT(`You have ${rmTxt(v)}`))} ${HG.btc > 0 ? esc(TT('(in bitcoin)')) : esc(TT('(in cash)'))}</p><div id="hchart"></div><div class="opts">${HG.btc > 0 ? '<button type="button" id="hsell">Sell everything</button>' : '<button type="button" id="hbuy">Buy with all my cash</button>'}<button type="button" id="hnext">Next week</button><button type="button" id="hjump">Skip 4 weeks</button></div>`;
  $('hchart').appendChild(holdChart());
}
function holdStep(n) { HG.wk = Math.min(52, HG.wk + n); if (HG.wk >= 52) { HG.done = true; tk('hold-finish'); } drawHold(); }
function holdClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'hstart' || b.id === 'hagain') { tk(b.dataset.ch ? 'hold-challenge-take' : 'hold-start'); holdNew(b.dataset.ch ? HCH : null); drawHold(); const f = $('holdbox').querySelector('.opts button'); if (f) f.focus(); return; }
  if (!HG) return;
  const d = holdDay();
  if (b.id === 'hbuy' && HG.cash > 0) { HG.btc = HG.cash / rmOf(d); HG.cash = 0; HG.trades++; (HG.marks = HG.marks || []).push({ d, buy: true }); drawHold(); $('hnext').focus(); return; }
  if (b.id === 'hsell' && HG.btc > 0) { HG.cash = HG.btc * rmOf(d); HG.btc = 0; HG.trades++; (HG.marks = HG.marks || []).push({ d, buy: false }); drawHold(); $('hnext').focus(); return; }
  if (b.id === 'hnext') { holdStep(1); const f = $('hnext') || $('hchal'); if (f) f.focus(); return; }
  if (b.id === 'hjump') { holdStep(4); const f = $('hjump') || $('hchal'); if (f) f.focus(); return; }
  if (b.id === 'sharehold') { shareCard('hold').catch(() => {}); return; }
  if (b.id === 'hchal') { tk('hold-challenge-send'); const url = `${location.origin}${location.pathname}?hold=${HG.start}.${HG.ret}#hold`, text = TT(`I got ${pct(HG.ret / 100)} trading a hidden year of real bitcoin prices with pretend money. Same year for you: can you beat me?`), say = (t) => { const o = $('hok'); if (o) o.textContent = t; };
    if (navigator.share) { navigator.share({ title: TT('Beat holding'), text, url }).catch(() => {}); return; }
    try { navigator.clipboard.writeText(text + ' ' + url).then(() => say(TT('Link copied. Send it to a friend.')), () => say(url)); } catch (e2) { say(url); } }
}
function holdCard() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080; const g = c.getContext('2d'), F = 'Archivo, system-ui, sans-serif', end = HG.start + 364, hold = 1000 * rmOf(end) / rmOf(HG.start), mine = holdVal(end);
  g.fillStyle = '#111'; g.fillRect(0, 0, 1080, 1080); g.fillStyle = '#f7931a'; g.fillRect(0, 0, 1080, 14);
  g.fillStyle = '#f4f4f4'; g.font = `800 60px ${F}`; g.fillText(TT('Beat holding'), 64, 120);
  g.fillStyle = '#d6d6d6'; g.font = `400 40px ${F}`; g.fillText(TT('My pretend RM1,000 became'), 64, 300);
  g.fillStyle = '#f7931a'; g.font = `800 180px ${F}`; g.fillText(rmTxt(mine), 64, 490);
  g.fillStyle = '#d6d6d6'; g.font = `400 40px ${F}`; cardText(g, TT(`Holding would have made ${rmTxt(hold)}. A game with real past prices. Can you beat me?`), 64, 620, 950, 50);
  cardFoot(g, F, 1080); return c;
}

// ----- Put it on your site -----
function drawEmbed() {
  const k = ($('embedkind') && $('embedkind').value) || 'card', card = k === 'card', ln = LANG !== 'en' ? 'lang=' + LANG : '';
  const qs = card ? (ln ? '?' + ln : '') : '?c=' + k + (ln ? '&' + ln : ''), file = card ? 'embed.html' : 'chart.html', src = (CANPAGES ? location.origin + '/' : 'https://bitcoin.kheai.com/') + file + qs;
  const w = card ? 340 : 640, h = card ? 210 : 430, title = card ? 'Bitcoin price outlook' : { history: 'Bitcoin price since 2012', cycles: 'Bitcoin after each halving', range: 'Where bitcoin may be in a year' }[k];
  $('embedcode').textContent = `<iframe src="${src}" width="${w}" height="${h}" style="border:0;max-width:100%" title="${title}" loading="lazy"></iframe>`;
  if (CANPAGES) { const want = ROOT + file + qs, f = $('embedprev'); if (f.getAttribute('src') !== want) { f.setAttribute('src', want); f.width = w; f.height = h; f.title = TT(title); } }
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
let RNG = Math.random;
const seeded = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// A challenge link carries the friend's score, the question seed and the last day used, so the same ten questions come back: ?beat=7-123456-17500#quiz
const QCH = (() => { const m = /[?&]beat=(\d{1,2})-(\d{1,10})-(\d{4,6})(?:&|$)/.exec(location.search); return m && +m[1] <= 10 ? { score: +m[1], seed: +m[2], end: +m[3] } : null; })();
const rnd = (n) => Math.floor(RNG() * n), pickOne = (a) => a[rnd(a.length)], shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function quizMake(ch) {
  const seed = ch ? ch.seed : Math.floor(Math.random() * 2147483647), END = ch && ch.end <= CLOSE && ch.end > M.dayOf('2014-01-01') ? ch.end : CLOSE; RNG = seeded(seed);
  const CLOSE_ = END, qs = [], d0 = M.dayOf('2013-01-01'), evs = EVENTS.filter((e) => M.dayOf(e.date) <= END), meas = EVENTS.filter((e) => e.m30 != null && Math.abs(e.m30) > 0.05 && M.dayOf(e.date) + 30 <= END);
  const priceQ = () => { const d = d0 + rnd(CLOSE_ - d0), p = Math.pow(10, S.at(d)), f = pickOne([3, 4, 5, 8]), opts = shuffle([p, p * f, p / f]), r = (v) => money(Number(v.toPrecision(2))); return { q: `About what did one bitcoin cost on ${fmtDate(M.isoOf(d))}?`, o: opts.map(r), a: opts.indexOf(p), ex: `It closed at ${money(p)} that day.` }; };
  const hlQ = () => { let a, b; do { a = d0 + rnd(CLOSE_ - d0); b = d0 + rnd(CLOSE_ - d0); } while (Math.abs(a - b) < 180 || Math.abs(S.at(a) - S.at(b)) < 0.03); const o = [fmtDate(M.isoOf(a)), fmtDate(M.isoOf(b))]; return { q: 'On which day did bitcoin close higher?', o, a: S.at(a) > S.at(b) ? 0 : 1, ex: `${o[0]}: ${money(Math.pow(10, S.at(a)))}. ${o[1]}: ${money(Math.pow(10, S.at(b)))}.` }; };
  const firstQ = () => { let a, b; do { a = pickOne(evs); b = pickOne(evs); } while (a === b || Math.abs(M.dayOf(a.date) - M.dayOf(b.date)) < 60); return { q: 'Which came first?', o: [a.title, b.title], ev: true, a: a.date < b.date ? 0 : 1, ex: `${a.title}: ${fmtDate(a.date)}. ${b.title}: ${fmtDate(b.date)}.`, exev: true }; };
  const afterQ = () => { const e = pickOne(meas); return { q: `30 days after this event, was bitcoin higher or lower?`, sub: e.title, subd: fmtDate(e.date), o: ['Higher', 'Lower'], a: e.m30 > 0 ? 0 : 1, ex: `It was ${e.m30 > 0 ? 'up' : 'down'} ${Math.round(Math.abs(e.m30) * 100)}% 30 days later.` }; };
  const kinds = shuffle([hlQ, hlQ, hlQ, firstQ, firstQ, afterQ, afterQ, afterQ, priceQ, priceQ]);
  for (const k of kinds) qs.push(k());
  RNG = Math.random; QZ = { qs, i: 0, score: 0, answered: null, seed, end: END, beat: ch ? ch.score : null };
}
function quizLink() { return `${location.origin}${location.pathname}?beat=${QZ.score}-${QZ.seed}-${QZ.end}#quiz`; }
function drawQuiz() {
  const box = $('quizbox'); if (!QZ && QCH) { box.innerHTML = `<p class="q">${esc(TT(`A friend scored ${QCH.score} of 10 on these ten questions. Can you beat that?`))}</p><button type="button" id="qchal">Take the challenge</button>`; return; }
  if (!QZ) { const best = +localStorage.getItem(QKEY) || 0; box.innerHTML = `<p class="q">Ten questions, about two minutes.</p>${best ? `<p><small>Your best so far: ${best} of 10.</small></p>` : ''}<button type="button" id="qstart">Start the quiz</button>`; return; }
  if (QZ.i >= QZ.qs.length) {
    let best = 0; try { best = Math.max(+localStorage.getItem(QKEY) || 0, QZ.score); localStorage.setItem(QKEY, best); } catch (e) {}
    const msg = QZ.score >= 9 ? 'You know your bitcoin history.' : QZ.score >= 6 ? 'A solid score.' : 'Bitcoin history is full of surprises.';
    const vs = QZ.beat == null ? '' : `<p class="q">${esc(QZ.score > QZ.beat ? TT(`You beat your friend's ${QZ.beat} of 10.`) : QZ.score === QZ.beat ? TT(`A tie with your friend's ${QZ.beat} of 10.`) : TT(`Your friend's ${QZ.beat} of 10 still stands.`))}</p>`;
    box.innerHTML = `<p class="big">${QZ.score} of 10</p>${vs}<p class="q">${esc(msg)}</p><p><small>Your best so far: ${best} of 10.</small></p><div class="opts"><button type="button" id="qchallenge">Challenge a friend</button><button type="button" id="qagain">New questions</button><button type="button" id="sharequiz">Share my score</button></div><p class="ex" id="qchalok" role="status"></p>`; return;
  }
  const q = QZ.qs[QZ.i], ans = QZ.answered;
  box.innerHTML = `<small>Question ${QZ.i + 1} of 10 \u00b7 Score ${QZ.score}</small><p class="q">${esc(q.q)}</p>${q.sub ? `<p><b data-noi18n>${esc(q.sub)}</b> <small>${esc(q.subd)}</small></p>` : ''}<div class="opts">${q.o.map((o, k) => `<button type="button" data-k="${k}"${q.ev ? ' data-noi18n' : ''}${ans != null ? ` disabled class="${k === q.a ? 'right' : k === ans ? 'wrong' : ''}"` : ''}>${esc(o)}</button>`).join('')}</div>${ans != null ? `<p class="ex"${q.exev ? ' data-noi18n' : ''}><b>${ans === q.a ? 'Right.' : 'Not quite.'}</b> ${esc(q.ex)}</p><button type="button" id="qnext">${QZ.i === 9 ? 'See my score' : 'Next question'}</button>` : ''}`;
  const nb = $('qnext'); if (nb) nb.focus();
}
function quizClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'qchal') { tk('quiz-challenge-take'); quizMake(QCH); drawQuiz(); const f = $('quizbox').querySelector('.opts button'); if (f) f.focus(); return; }
  if (b.id === 'qchallenge') { tk('quiz-challenge-send'); const url = quizLink(), text = TT(`I scored ${QZ.score} of 10 on this bitcoin history quiz. Same ten questions for you: can you beat me?`), say = (t) => { const o = $('qchalok'); if (o) o.textContent = t; };
    if (navigator.share) { navigator.share({ title: TT('Bitcoin history quiz'), text, url }).catch(() => {}); return; }
    try { navigator.clipboard.writeText(text + ' ' + url).then(() => say(TT('Link copied. Send it to a friend.')), () => say(url)); } catch (e) { say(url); } return; }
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
  g.fillStyle = '#d6d6d6'; g.font = `400 40px ${F}`; cardText(g, TT('Ten questions on 15 years of bitcoin prices and news. Can you beat me?'), 64, 650, 950, 50);
  cardFoot(g, F, 1080); return c;
}

// Each screen is drawn when it is first opened, and again after the data changes, so a first visit does less work.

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

// ----- the mining picture: hash rate (data/hashrate.csv, from the chain's difficulty changes) against the price, with miner-stress stretches -----
let HR = null;
async function loadHash() {
  try { const r = await fetch(ROOT + 'data/hashrate.csv', { cache: 'no-cache' }); if (!r.ok) return; const t = await r.text(); const d0 = M.dayOf('2013-01-01'); const v = [];
    for (const line of t.trim().split('\n').slice(1)) { const [d, x] = line.split(','); const k = M.dayOf(d); if (k >= d0) v.push([k, +x]); }
    if (v.length < 400) return; const day0 = v[0][0], arr = new Float64Array(v[v.length - 1][0] - day0 + 1); for (const [k, x] of v) arr[k - day0] = x;
    const ma = (n) => { const o = new Float64Array(arr.length); let s = 0; for (let i = 0; i < arr.length; i++) { s += arr[i]; if (i >= n) s -= arr[i - n]; o[i] = i >= n - 1 ? s / n : NaN; } return o; };
    HR = { day0, v: arr, m30: ma(30), m60: ma(60), end: day0 + arr.length - 1 };
  } catch (e) { return; }
  $('mining').hidden = false; if (DRAWN.has('y')) drawMining();
}
function mineStats() {
  const h = HR, d0 = M.dayOf('2014-01-01'), rec = [], spells = []; let inS = false, st = 0;
  for (let d = Math.max(d0, h.day0 + 60); d <= h.end; d++) { const i = d - h.day0, stress = h.m30[i] < h.m60[i]; if (stress && !inS) { inS = true; st = d; } if (!stress && inS) { inS = false; if (d - st >= 14) { spells.push([st, d]); rec.push(d); } } }
  if (inS) spells.push([st, h.end]);
  const fwd = (d) => (d + 365 <= LAST ? Math.pow(10, S.at(d + 365) - S.at(d)) - 1 : null);
  const after = rec.map(fwd).filter((x) => x != null), all = []; for (let d = d0; d + 365 <= LAST; d++) all.push(fwd(d));
  return { spells, rec, after, all, now: inS };
}
function drawMining() {
  if (!HR || !S) return; const svg = $('minechart'); svg.innerHTML = '';
  const W = 640, H = 300, L = 54, R = 58, T = 14, B = 28, d0 = M.dayOf('2014-01-01'), d1 = LAST, xs = (d) => L + (d - d0) / (d1 - d0) * (W - L - R);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  let pl = Infinity, ph = -Infinity; for (let d = d0; d <= d1; d++) { pl = Math.min(pl, S.at(d)); ph = Math.max(ph, S.at(d)); } pl = Math.floor(pl); ph = Math.ceil(ph);
  const yp = (lv) => H - B - (lv - pl) / (ph - pl) * (H - B - T);
  let hl = Infinity, hh = -Infinity; for (let d = d0; d <= HR.end; d++) { const x = HR.m30[d - HR.day0]; if (x > 0) { hl = Math.min(hl, Math.log10(x)); hh = Math.max(hh, Math.log10(x)); } } hl = Math.floor(hl); hh = Math.ceil(hh);
  const yh = (x) => H - B - (Math.log10(x) - hl) / (hh - hl) * (H - B - T);
  const st = mineStats();
  for (const [a, b] of st.spells) el('rect', { x: xs(a), y: T, width: Math.max(1, xs(b) - xs(a)), height: H - B - T, fill: 'var(--band)' }, svg);
  for (let e = pl; e <= ph; e++) { const y = yp(e); el('line', { x1: L, x2: W - R, y1: y, y2: y, stroke: 'var(--line)' }, svg); el('text', { x: L - 6, y: y + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--acc2)' }, svg, money(Math.pow(10, e))); }
  for (let e = hl; e <= hh; e++) { const v = Math.pow(10, e) / 1e6; el('text', { x: W - R + 6, y: yh(Math.pow(10, e)) + 4, 'font-size': 11, fill: 'var(--blue)' }, svg, (v >= 1 ? Math.round(v).toLocaleString('en-US') : v.toPrecision(1)) + ' EH/s'); }
  for (let y = 2014; y <= +M.isoOf(d1).slice(0, 4); y += 2) el('text', { x: xs(M.dayOf(y + '-01-01')), y: H - 8, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--mute)' }, svg, String(y));
  let dh = ''; for (let d = d0; d <= HR.end; d += 3) { const x = HR.m30[d - HR.day0]; if (x > 0) dh += (dh ? 'L' : 'M') + xs(d).toFixed(1) + ',' + yh(x).toFixed(1); } el('path', { d: dh, fill: 'none', stroke: 'var(--blue)', 'stroke-width': 2 }, svg);
  let dp = ''; for (let d = d0; d <= d1; d += 3) dp += (dp ? 'L' : 'M') + xs(d).toFixed(1) + ',' + yp(S.at(d)).toFixed(1); el('path', { d: dp, fill: 'none', stroke: 'var(--acc)', 'stroke-width': 2.5 }, svg);
  $('mineleg').innerHTML = `<span><i style="background:var(--acc);height:3px"></i>${esc(TT('Bitcoin price'))}</span><span><i style="background:var(--blue);height:3px"></i>${esc(TT('Mining power, 30-day average'))}</span><span><i style="background:var(--band);height:10px"></i>${esc(TT('Miner stress'))}</span>`;
  const md = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
  const kp = (b, t) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`;
  $('minekpi').innerHTML = kp(String(st.spells.length), TT('stretches of miner stress since 2014 (two weeks or longer)')) + kp(st.after.length ? pct(md(st.after)) : '\u2013', TT(`bitcoin's median change in the year after stress ended (${st.after.length} cases)`)) + kp(pct(md(st.all)), TT('bitcoin\u2019s median change a year after any day since 2014'));
  $('minenote').innerHTML = `<span>${esc(TT(`Mining power is worked out from the blockchain\u2019s own difficulty changes, as an average over each two-week stretch, up to ${fmtDate(M.isoOf(HR.end))}.`))}</span> <span>${esc(TT(st.now ? 'At that point miners were in a stress stretch.' : 'At that point miners were not in a stress stretch.'))}</span> <span>${esc(TT('The live screen shows today\u2019s mining power from mempool.space. Few cases, so this is a study, not a signal.'))}</span>`;
}
// ----- run once this file has loaded -----
try { const m = JSON.parse(localStorage.getItem(MDKEY)); if (m && m.iso && !$('mdate').value) { $('mdate').value = m.iso; $('mwhat').value = m.what || ''; } } catch (e) {}
// ----- Your bitcoin year: a recap of the visitor's own year from the buys in My stack (btc-stack in localStorage).
// Worked out on the device; nothing is sent. The share picture leaves amounts out unless the visitor unticks the box.
let MINE_DEMO = null;
const mineYear = () => +M.isoOf(Math.max(S.day0, LAST - 20)).slice(0, 4);
function mineData() {
  const Y = mineYear(), a0 = M.dayOf(`${Y}-01-01`), yEnd = M.dayOf(`${Y}-12-31`), end = Math.min(LAST, yEnd), Pd = (d) => Math.pow(10, S.at(d));
  const list = (MINE_DEMO || stkLoad()).filter((b) => M.dayOf(b.d) <= end).map((b) => ({ ...b, k: M.dayOf(b.d), usd: b.paid / fxOn(b.c, b.d) }));
  if (!list.length) return null;
  const inY = list.filter((b) => b.k >= a0).sort((x, y) => x.k - y.k), before = list.filter((b) => b.k < a0);
  const sum = (a, f) => a.reduce((t, b) => t + f(b), 0);
  const btc0 = sum(before, (b) => b.btc), btc1 = sum(list, (b) => b.btc), btcY = sum(inY, (b) => b.btc), paidY = sum(inY, (b) => b.usd);
  let avgY = 0; for (let d = a0; d <= end; d++) avgY += Pd(d); avgY /= end - a0 + 1;
  const per = (b) => b.btc > 0 ? b.usd / b.btc : Infinity;
  const best = inY.length ? inY.reduce((x, y) => per(y) < per(x) ? y : x) : null, worst = inY.length ? inY.reduce((x, y) => per(y) > per(x) ? y : x) : null;
  return { Y, end, done: LAST >= yEnd, a0, btc0, btc1, btcY, paidY, n: inY.length, avgPaid: btcY > 0 ? paidY / btcY : null, avgY, best, worst, per, P0: Pd(a0 - 1), P1: Pd(end), v0: btc0 * Pd(a0 - 1), v1: btc1 * Pd(end) };
}
function drawMine() {
  const box = $('minebox'); if (!box || typeof S === 'undefined' || !S) return; const m = mineData();
  $('mineshare').disabled = !m;
  if (!m) { box.innerHTML = `<p class="note">${esc(TT(`Add what you bought to My stack above, and your ${mineYear()} recap appears here. Or try it with an example.`))}</p>`; return; }
  const so = m.done ? '' : ' so far', lines = [];
  lines.push([pct(m.P1 / m.P0 - 1), TT(`bitcoin itself in ${m.Y}${so}`)]);
  if (m.btc0 > 0) lines.push([pct(m.v1 / (m.v0 + m.paidY) - 1), TT(`your whole stack, against its value on 31 Dec ${m.Y - 1} plus what you put in`)]);
  if (m.n) {
    lines.push([String(m.n), TT(m.n === 1 ? `buy in ${m.Y}` : `buys in ${m.Y}`)]);
    lines.push([pct(m.btcY * m.P1 / m.paidY - 1), TT(`on what you paid in ${m.Y}, at the close on ${fmtDate(M.isoOf(m.end))}`)]);
    lines.push([money(m.avgPaid), TT(`your average price, against an average close of ${money(m.avgY)} this year`)]);
  }
  const extra = [];
  if (m.n) { extra.push(TT(`Best buy: ${fmtDate(m.best.d)}, at ${money(m.per(m.best))} a bitcoin.`)); if (m.n > 1) extra.push(TT(`Dearest buy: ${fmtDate(m.worst.d)}, at ${money(m.per(m.worst))} a bitcoin.`)); }
  extra.push(TT(`You hold ${Math.round(m.btc1 * 1e8).toLocaleString('en-US')} sats, worth ${money(m.v1)} at that close.`));
  if (MINE_DEMO) extra.unshift(TT(`Example: RM100 bought on the first day of every month of ${m.Y}. Your own buys are not changed.`));
  box.innerHTML = `<div class="kpis">${lines.map(([b, t]) => `<div class="kpi"><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join('')}</div>${extra.map((t) => `<p>${esc(t)}</p>`).join('')}`;
}
function mineCard() {
  const m = mineData(), hide = $('minehide').checked, c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d'), F = 'Archivo, system-ui, sans-serif';
  g.fillStyle = '#111'; g.fillRect(0, 0, 1080, 1350); g.fillStyle = '#f7931a'; g.fillRect(0, 0, 1080, 14);
  g.fillStyle = '#a3a3a3'; g.font = `400 40px ${F}`; g.fillText(TT(m.done ? `My bitcoin ${m.Y}` : `My bitcoin ${m.Y} so far`), 64, 120);
  let big, sub;
  if (m.n && m.avgPaid) { const r = m.avgPaid / m.avgY - 1; big = pct(r); sub = TT(r <= 0 ? 'below the year\u2019s average price, on my buys' : 'above the year\u2019s average price, on my buys'); }
  else { big = pct(m.P1 / m.P0 - 1); sub = TT(`bitcoin in ${m.Y}`); }
  g.fillStyle = '#f7931a'; g.font = `800 150px ${F}`; g.fillText(big, 64, 330);
  g.fillStyle = '#f4f4f4'; g.font = `400 44px ${F}`; cardText(g, sub, 64, 410, 950, 54);
  const rows = [];
  if (m.n) rows.push(TT(m.n === 1 ? `1 buy in ${m.Y}` : `${m.n} buys in ${m.Y}`));
  if (m.best) rows.push(TT(`Best buy: ${fmtDate(m.best.d)}, at ${money(m.per(m.best))}`));
  if (m.n) rows.push(TT(`Result on my ${m.Y} buys: ${pct(m.btcY * m.P1 / m.paidY - 1)}`));
  rows.push(TT(`Bitcoin itself: ${pct(m.P1 / m.P0 - 1)}`));
  if (!hide) rows.push(TT(`I hold ${Math.round(m.btc1 * 1e8).toLocaleString('en-US')} sats`));
  g.fillStyle = '#d6d6d6'; g.font = `400 42px ${F}`; let y = 600; for (const r of rows) { cardText(g, r, 64, y, 950, 52); y += 92; }
  cardFoot(g, F, 1350); return c;
}
$('mineshare').addEventListener('click', () => { if (mineData()) shareCard('mine'); });
$('minedemo').addEventListener('click', () => {
  if (MINE_DEMO) { MINE_DEMO = null; $('minedemo').textContent = TT('Try it with an example'); drawMine(); return; }
  const Y = mineYear(), out = []; for (let mo = 1; mo <= 12; mo++) { const iso = `${Y}-${String(mo).padStart(2, '0')}-01`, k = M.dayOf(iso); if (k > LAST) break; const usd = 100 / fxOn('MYR', iso); out.push({ d: iso, paid: 100, c: 'MYR', btc: usd / Math.pow(10, S.at(k)) }); }
  MINE_DEMO = out; $('minedemo').textContent = TT('Back to my own buys'); drawMine();
});
drawMine();
if ($('embedkind')) $('embedkind').addEventListener('change', () => { tk('embed-' + $('embedkind').value); drawEmbed(); });
drawEvents();
loadHash();
window.MORE_OK = true;
