// The free JSON API: static files under api/v1/, rewritten by build/snapshot.js every day, plus an OpenAPI
// description. GitHub Pages serves them to any site or tool. The same numbers come from the same models as the app.
const fs = require('fs'), path = require('path');
module.exports = function api(c) {
  const { R, S, M, P, LAST, EV, SITE } = c;
  const dir = path.join(R, 'api/v1'); fs.mkdirSync(dir, { recursive: true });
  const iso = M.isoOf, r0 = (v) => Math.round(v), lin = (lv) => Math.round(Math.pow(10, lv));
  let athD = S.day0; for (let x = S.day0; x <= LAST; x++) if (S.at(x) > S.at(athD)) athD = x;
  const H = M.HALVINGS, k = M.cycleOf(LAST), next = H[k + 1];
  const ONE_IN = (() => { try { const c = JSON.parse(require('fs').readFileSync(require('path').join(R, 'data/backtest.json'), 'utf8')).horizons['365'].bl.coverage; return Math.max(2, Math.round(1 / Math.max(0.01, 1 - c))); } catch (e) { return 13; } })();
  const note = `A study of past patterns from daily closes since January 2012, the halving cycles and market events. Not financial advice. Ranges are 80% ranges by design (the 10th to 90th percentile of the models). In tests since 2016 the real price landed outside the one-year range about 1 time in ${ONE_IN}; only about ten separate years could be tested, so that rate is rough.`;
  const meta = { asOf: iso(LAST), updated: 'every Sunday', source: SITE, docs: SITE + 'api/', note };
  const write = (name, obj) => fs.writeFileSync(path.join(dir, name), JSON.stringify({ meta, ...obj }, null, 1) + '\n');
  const fc = (h) => { const f = M.forecast(S, LAST, h, 0.6); const one = (a) => (a ? { low: lin(a.lo), middle: lin(a.mid), high: lin(a.hi) } : null);
    return { days: h, date: iso(LAST + h), blend: one(f.bl.at), powerLawTrend: one(f.pl.at), halvingCycleAnalog: one(f.ca.at), last4YearsOfMoves: one(f.rh.at) }; };
  const horizons = [90, 182, 365, 730].map(fc);
  write('latest.json', {
    price: { usd: r0(P(LAST)), date: iso(LAST) },
    record: { usd: r0(P(athD)), date: iso(athD), belowRecordPct: +((1 - P(LAST) / P(athD)) * 100).toFixed(1) },
    halving: { last: H[k].date, daysSince: LAST - H[k].day, next: next ? { estimate: next.date, daysTo: next.day - LAST, block: 1050000 } : null },
    forecast: horizons,
  });
  const targets = [20000, 30000, 40000, 50000, 75000, 100000, 125000, 150000, 200000, 250000, 300000];
  const dates = []; for (let y = +iso(LAST).slice(0, 4); dates.length < 9; y++) for (const md of ['-03-31', '-06-30', '-09-30', '-12-31']) { const d = M.dayOf(y + md); if (d > LAST + 20 && dates.length < 9) dates.push(d); }
  write('odds.json', { about: 'Chance, from the blend of three models, that bitcoin closes above each price on each date.', fromPrice: r0(P(LAST)),
    dates: dates.map((d) => ({ date: iso(d), aboveUsd: Object.fromEntries(targets.map((t) => [t, +M.odds(S, LAST, d - LAST, t).bl.toFixed(3)])) })) });
  const fan = []; for (let h = 7; h <= 730; h += 7) { const a = M.forecast(S, LAST, h, 0.6).bl.at; fan.push({ date: iso(LAST + h), low: lin(a.lo), middle: lin(a.mid), high: lin(a.hi) }); }
  write('forecast.json', { about: 'The blend of three models, week by week for two years, as an 80% range and its middle.', fromPrice: r0(P(LAST)), path: fan });
  const later = (d, n) => (d + n <= LAST ? +((P(d + n) / P(d) - 1) * 100).toFixed(1) : null);
  write('events.json', { about: 'Dated market events and bitcoin\u2019s price change 30 and 90 days later, in percent.', events: EV.map((e) => { const d = M.dayOf(e.date); return { date: e.date, title: e.title, kind: e.cat || null, direction: e.dir || null, note: e.note || null, priceUsd: d <= LAST ? r0(P(d)) : null, after30DaysPct: later(d, 30), after90DaysPct: later(d, 90), source: e.src || null, page: e.slug ? SITE + 'event/' + e.slug + '.html' : null }; }) });
  const spec = {
    openapi: '3.1.0',
    info: { title: 'Bitcoin price outlook API', version: '1.0.0', description: 'Free, read-only JSON from bitcoin.kheai.com, rebuilt every day from daily closes since 2012. ' + note, contact: { url: 'https://kheai.com/' } },
    servers: [{ url: SITE + 'api/v1' }],
    paths: Object.fromEntries([['latest.json', 'Price, record, halving countdown and the forecast at 3, 6, 12 and 24 months'], ['odds.json', 'Chance of closing above round prices at quarter ends'], ['forecast.json', 'The blend forecast week by week for two years'], ['events.json', 'Dated events with the price 30 and 90 days later']].map(([p, s]) => [`/${p}`, { get: { summary: s, operationId: p.replace('.json', ''), responses: { 200: { description: 'JSON', content: { 'application/json': {} } } } } }])),
  };
  fs.writeFileSync(path.join(dir, 'openapi.json'), JSON.stringify(spec, null, 1) + '\n');
  return { files: ['latest.json', 'odds.json', 'forecast.json', 'events.json', 'openapi.json'] };
};
