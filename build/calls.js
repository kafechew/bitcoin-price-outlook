// Prediction tracker: famous public bitcoin price calls with a dated target (data/calls.json), each scored against the
// daily closes, next to what this app's blend would have said on the same day with only the prices known then.
// Writes calls/index.html in English, Malay and Chinese. Called by build/pages.js with its helpers.
const fs = require('fs'), path = require('path');
module.exports = function calls(h) {
  const { T, page, top, foot, fig, esc, usd, pc, fmt, base, M, S, P, LAST, asof, R } = h;
  const C = JSON.parse(fs.readFileSync(path.join(R, 'data/calls.json'), 'utf8')).calls;
  const from2016 = M.dayOf('2016-01-01');
  const X = C.map((c) => {
    const a = M.dayOf(c.made), d = M.dayOf(c.by), dl = Math.min(d, LAST), up = c.kind === 'up', done = d <= LAST;
    let ext = a + 1, first = null;
    for (let x = a + 1; x <= dl; x++) if (up ? P(x) > P(ext) : P(x) < P(ext)) ext = x;
    for (let x = a + 1; x <= LAST; x++) if (up ? P(x) >= c.target : P(x) <= c.target) { first = x; break; }
    const hit = first != null && first <= d, late = first != null && first > d;
    let app = null;
    if (a >= from2016 && d > a) { const f = M.forecast(S, a, d - a, 0.6).bl.at; app = { lo: Math.pow(10, f.lo), mid: Math.pow(10, f.mid), hi: Math.pow(10, f.hi) }; if (done) app.held = P(d) >= app.lo && P(d) <= app.hi; }
    return { ...c, a, d, dl, up, done, ext, first, hit, late, app, at: P(a) };
  }).sort((p, q) => q.a - p.a);
  const n = X.filter((x) => x.done).length, hits = X.filter((x) => x.done && x.hit).length, lates = X.filter((x) => x.done && x.late).length;
  const apps = X.filter((x) => x.app && x.done), appHeld = apps.filter((x) => x.app.held).length;
  const span = (n) => n < 61 ? `${n} days` : `${Math.round(n / 30.44)} months`;
  const verdict = (x) => !x.done ? 'Still open' : x.hit ? 'Came true in time' : x.late ? 'Came true, but late' : 'Missed';
  const detail = (l, x) => {
    const s = [];
    if (x.hit) s.push(T(l, x.up ? `Bitcoin first closed above the target on ${fmt(x.first)}, at ${usd(P(x.first))}, ${span(x.first - x.a)} after the call.` : `Bitcoin first closed below the target on ${fmt(x.first)}, at ${usd(P(x.first))}, ${span(x.first - x.a)} after the call.`));
    else if (x.late) s.push(T(l, `The target was first reached on ${fmt(x.first)}, ${span(x.first - x.d)} after the deadline.`));
    else s.push(T(l, x.up ? `The highest close before the deadline was ${usd(P(x.ext))} on ${fmt(x.ext)}, ${pc(1 - P(x.ext) / x.target)} short of the target.` : `The lowest close before the deadline was ${usd(P(x.ext))} on ${fmt(x.ext)}, still ${(P(x.ext) / x.target).toFixed(1)} times the target.`));
    if (x.done) s.push(T(l, `On the deadline, ${fmt(x.d)}, bitcoin closed at ${usd(P(x.d))}.`));
    return s.join(l === 'zh' ? '' : ' ');
  };
  const appLine = (l, x) => !x.app ? '' : T(l, `With the same day\u2019s prices, this app\u2019s blend would have put the deadline between ${usd(x.app.lo)} and ${usd(x.app.hi)}, middle ${usd(x.app.mid)}.`) + (x.done ? (l === 'zh' ? '' : ' ') + T(l, x.app.held ? 'The real close landed inside that range.' : 'The real close landed outside that range.') : '');
  const pageOf = (l) => {
    const rel = 'calls/', t = T(l, 'Famous bitcoin price predictions, scored');
    const ans = T(l, `Of ${n} well-known calls with a price and a deadline, ${hits} came true in time by daily closing prices, ${lates} came true late and ${n - hits - lates} missed.`);
    const rows = X.map((x) => `<section class="call"><h2>${esc(x.who)}</h2><p class="when">${esc(T(l, `${fmt(x.a)}, with bitcoin at ${usd(x.at)}`))}</p>
<p>${esc(T(l, `${x.who} ${x.claim}.`))} <a href="${esc(x.src)}" rel="noopener">${esc(x.outlet)}</a></p>
<p class="verdict">${esc(T(l, verdict(x)))}</p>
<p>${esc(detail(l, x))}</p>${x.app ? `<p class="app">${esc(appLine(l, x))}</p>` : ''}</section>`).join('\n');
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(t)}</h1><p class="ans">${esc(ans)}</p></div></header>
<style>.call{border-top:1px solid var(--line);padding:8px 0 4px}.call h2{margin:12px 0 0;font-size:20px}.call .when{color:var(--mute);font-size:14px;margin:2px 0 8px}.call .app{color:var(--mute);font-size:15px}</style>
<main class="wrap">
<div class="figs">${fig(`${hits} / ${n}`, T(l, 'came true in time'))}${fig(`${appHeld} / ${apps.length}`, T(l, 'times this app\u2019s range, made the same day, held the real price on the deadline'))}</div>
<p>${esc(T(l, 'A call counts as true when a daily close reached the target by the deadline. Closes can sit a little below the day\u2019s highest trade, so a call that only touched its target within a day may show as missed. Each call is linked to the report it comes from and is described in our own words.'))}</p>
${rows}
<h2>${esc(T(l, 'Why this matters'))}</h2>
<p>${esc(T(l, 'Even well-known forecasters miss by wide margins, in both directions. This app gives a range instead of one number for the same reason, and its own track record is on the main page.'))} <a href="${base(l)}#record">${esc(T(l, 'How good is this app?'))}</a></p>
</main>
${foot(l, 'Prices are daily closes in US dollars from Coin Metrics and Bitstamp, updated every Sunday. Nothing here rates any person or firm beyond these calls.')}`;
    return page(l, t + ' | ' + T(l, 'Bitcoin price outlook'), ans, rel, body, { type: 'Article', ask: [...new Set(X.map((x) => x.who))].join(' ') + ' forecast target call', faq: [T(l, 'How accurate are famous bitcoin price predictions?'), ans], og: { name: 'calls', kicker: T(l, 'Prediction tracker'), title: t, big: `${hits} / ${n}`, bigLabel: T(l, 'came true in time'), line: T(l, `scored against daily closes to ${asof}`) } });
  };
  return { X, pageOf };
};
