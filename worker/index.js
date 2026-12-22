// Live odds API and MCP server for bitcoin.kheai.com, as one Cloudflare Worker.
// It reads the site's own daily closes (data/btc_daily.csv) and events, and runs the same models as the app (models.js).
// Routes: GET /outlook, GET /odds?price=&date=, GET /forecast?date=, GET /halving, GET /events?year=, POST /mcp (Model Context Protocol).
// Deploy steps are in worker/README.md. A study of past patterns, not financial advice.
import M from '../models.js';

const SITE = 'https://bitcoin.kheai.com/';
const NOTE = 'A study of past patterns from daily closes since January 2012, the halving cycles and market events. Not financial advice. Ranges are 80% ranges by design (the 10th to 90th percentile of the models). In tests since 2016 the real price landed outside the one-year range about 1 time in 13; only about ten separate years could be tested, so that rate is rough.';
const HEAD = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id' };
let DATA = { at: 0 };

async function load(env) {
  if (DATA.S && Date.now() - DATA.at < 3600e3) return DATA;
  const site = (env && env.SITE) || SITE, get = (u) => fetch(site + u, { cf: { cacheTtl: 3600, cacheEverything: true } });
  const [csv, ev] = await Promise.all([get('data/btc_daily.csv').then((r) => r.text()), get('api/v1/events.json').then((r) => (r.ok ? r.json() : { events: [] })).catch(() => ({ events: [] }))]);
  const rows = csv.trim().split('\n').slice(1).map((l) => { const a = l.split(','); return [a[0], +a[1]]; });
  const S = M.makeSeries(rows), L = S.day0 + S.n - 1;
  let ath = S.day0; for (let d = S.day0; d <= L; d++) if (S.at(d) > S.at(ath)) ath = d;
  DATA = { at: Date.now(), S, L, ath, events: ev.events || [] };
  return DATA;
}
const P = (S, d) => Math.pow(10, S.at(d)), lin = (v) => Math.round(Math.pow(10, v));
const meta = (D) => ({ asOf: M.isoOf(D.L), source: SITE, docs: SITE + 'api/', note: NOTE });
function horizon(D, q) {   // days ahead from ?date=YYYY-MM-DD or ?days=N, 1 to 1460
  let h = null;
  if (q.date != null) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(q.date))) throw new Error('date should look like 2027-12-31'); h = M.dayOf(String(q.date)) - D.L; }
  else if (q.days != null) h = Math.round(+q.days);
  if (h == null || !isFinite(h)) throw new Error('give a date (YYYY-MM-DD) or a number of days ahead');
  if (h < 1 || h > 1460) throw new Error(`the date must be 1 to 1,460 days after the last close (${M.isoOf(D.L)})`);
  return h;
}
function oddsAt(D, h, price) {   // like M.odds, without the slow touch count
  const x = Math.log10(price), pl = M.powerLaw(D.S, D.L, h), ca = M.cycleAnalog(D.S, D.L, h, 0.6), rh = M.recentHistory(D.S, D.L, h);
  const r = { powerLawTrend: pl.probAbove(x), last4YearsOfMoves: rh.probAbove(x), halvingCycleAnalog: ca.at ? ca.probAbove(x) : null };
  const v = Object.values(r).filter((a) => a != null); return { blend: v.reduce((a, b) => a + b, 0) / v.length, ...r };
}
const r3 = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v == null ? null : +v.toFixed(3)]));
function forecastAt(D, h) { const f = M.forecast(D.S, D.L, h, 0.6), one = (a) => (a ? { low: lin(a.lo), middle: lin(a.mid), high: lin(a.hi) } : null); return { date: M.isoOf(D.L + h), days: h, blend: one(f.bl.at), powerLawTrend: one(f.pl.at), halvingCycleAnalog: one(f.ca.at), last4YearsOfMoves: one(f.rh.at) }; }
function halving(D) { const H = M.HALVINGS, k = M.cycleOf(D.L), n = H[k + 1]; return { last: H[k].date, daysSince: D.L - H[k].day, next: n ? { estimate: n.date, daysTo: n.day - D.L, block: 1050000, rewardAfter: n.reward } : null }; }
function outlook(D) { return { price: { usd: Math.round(P(D.S, D.L)), date: M.isoOf(D.L) }, record: { usd: Math.round(P(D.S, D.ath)), date: M.isoOf(D.ath), belowRecordPct: +((1 - P(D.S, D.L) / P(D.S, D.ath)) * 100).toFixed(1) }, halving: halving(D), forecast: [90, 182, 365, 730].map((h) => forecastAt(D, h)) }; }
function odds(D, q) {
  const price = +q.price; if (!(price > 0 && price < 1e8)) throw new Error('give a price in US dollars, for example price=100000');
  const h = horizon(D, q); return { fromPrice: Math.round(P(D.S, D.L)), price, date: M.isoOf(D.L + h), chanceAbove: r3(oddsAt(D, h, price)) };
}
function events(D, q) { let e = D.events; if (q.year) e = e.filter((x) => x.date.startsWith(String(q.year))); const n = Math.min(100, Math.max(1, +q.limit || 50)); return { events: e.slice(-n) }; }

const TOOLS = [
  { name: 'get_outlook', title: 'Bitcoin outlook', description: 'The last daily close, the record, the halving countdown, and the forecast range at 3, 6, 12 and 24 months from three models and their blend.', inputSchema: { type: 'object', properties: {} }, run: (D) => outlook(D) },
  { name: 'get_odds', title: 'Chance of bitcoin above a price', description: 'The chance, from three models and their blend, that bitcoin closes above a US dollar price on a date up to four years ahead.', inputSchema: { type: 'object', properties: { price: { type: 'number', description: 'Price in US dollars' }, date: { type: 'string', description: 'Date as YYYY-MM-DD' } }, required: ['price', 'date'] }, run: (D, a) => odds(D, a) },
  { name: 'get_forecast', title: 'Bitcoin forecast for a date', description: 'The 80% range and middle for bitcoin\u2019s price on a date up to four years ahead.', inputSchema: { type: 'object', properties: { date: { type: 'string', description: 'Date as YYYY-MM-DD' } }, required: ['date'] }, run: (D, a) => forecastAt(D, horizon(D, a)) },
  { name: 'get_halving', title: 'Bitcoin halving countdown', description: 'The last halving, days since it, and the estimated date of the next one.', inputSchema: { type: 'object', properties: {} }, run: (D) => halving(D) },
  { name: 'list_events', title: 'Bitcoin market events', description: 'Dated market events with bitcoin\u2019s price change 30 and 90 days later.', inputSchema: { type: 'object', properties: { year: { type: 'integer' }, limit: { type: 'integer', description: '1 to 100, newest last' } } }, run: (D, a) => events(D, a || {}) },
];

const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600', ...HEAD, ...extra } });

async function mcp(req, env) {
  let msg; try { msg = await req.json(); } catch (e) { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }
  if (Array.isArray(msg)) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Batches are not supported' } }, 400);
  const { id, method, params } = msg || {}, ok = (result) => json({ jsonrpc: '2.0', id, result }, 200, { 'Cache-Control': 'no-store' }), err = (code, message) => json({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }, 200, { 'Cache-Control': 'no-store' });
  if (id === undefined) return new Response(null, { status: 202, headers: HEAD });   // a notification, such as notifications/initialized
  if (method === 'initialize') return ok({ protocolVersion: ['2025-06-18', '2025-03-26', '2024-11-05'].includes(params?.protocolVersion) ? params.protocolVersion : '2025-06-18', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'bitcoin-price-outlook', title: 'Bitcoin price outlook', version: '1.0.0' }, instructions: 'Figures from bitcoin.kheai.com, rebuilt from daily closes. ' + NOTE + ' Say that the figures are ranges from past patterns, not advice.' });
  if (method === 'ping') return ok({});
  if (method === 'tools/list') return ok({ tools: TOOLS.map(({ run, ...t }) => t) });
  if (method === 'tools/call') {
    const t = TOOLS.find((x) => x.name === params?.name); if (!t) return err(-32602, 'Unknown tool: ' + String(params?.name).slice(0, 40));
    try { const D = await load(env), out = { meta: meta(D), ...t.run(D, params.arguments || {}) }; return ok({ content: [{ type: 'text', text: JSON.stringify(out) }], structuredContent: out }); }
    catch (e) { return ok({ content: [{ type: 'text', text: e.message }], isError: true }); }
  }
  return err(-32601, 'Method not found');
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), q = Object.fromEntries(url.searchParams), p = url.pathname.replace(/\/+$/, '') || '/';
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEAD });
    if (p === '/mcp') return req.method === 'POST' ? mcp(req, env) : json({ error: 'Send MCP messages with POST' }, 405, { Allow: 'POST' });
    if (req.method !== 'GET') return json({ error: 'Use GET' }, 405);
    try {
      if (p === '/') return json({ name: 'Bitcoin price outlook API', docs: SITE + 'api/', routes: ['/outlook', '/odds?price=100000&date=2027-12-31', '/forecast?date=2027-12-31', '/halving', '/events?year=2024', '/mcp (POST, Model Context Protocol)'], note: NOTE });
      const D = await load(env), route = { '/outlook': () => outlook(D), '/odds': () => odds(D, q), '/forecast': () => forecastAt(D, horizon(D, q)), '/halving': () => halving(D), '/events': () => events(D, q) }[p];
      if (!route) return json({ error: 'Not found', docs: SITE + 'api/' }, 404);
      return json({ meta: meta(D), ...route() });
    } catch (e) { return json({ error: e.message }, 400); }
  },
};
