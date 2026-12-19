// Story chapters: shared by story.html (in the browser) and build/snapshot.js (which writes them into the page each week).
(function (root) {
function make(M) {
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const usd = (v) => v >= 100 ? '$' + Math.round(v).toLocaleString('en-US') : v >= 1 ? '$' + v.toFixed(2) : Math.round(v * 100) + '\u00a2';
const fmt = (d) => new Date(M.GENESIS + d * M.DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
let S, LAST;
const CH = [
  { a: '2010-07-18', b: '2010-12-31', t: 'Pocket change', x: 'The first daily price on record is {p:a}. A whole bitcoin cost less than a cup of coffee, and the network was a hobby for a few hundred people.', ev: [] },
  { a: '2011-01-01', b: '2011-12-31', t: 'The first bubble', x: 'Bitcoin reached one dollar in February, then ran to {max} in June. A breach at the biggest exchange started a slide to {minAfter} by November, a fall of {fallAfter}.', ev: ['2011-02-09', '2011-06-19'] },
  { a: '2012-01-01', b: '2013-04-30', t: 'The first halving', x: 'On 28 Nov 2012 the reward for each new block fell from 50 to 25 bitcoin, cutting new supply in half. The price was {p:2012-11-28} that day and {p:b} five months later.', ev: ['2013-03-12', '2013-03-18'] },
  { a: '2013-05-01', b: '2014-01-31', t: '$1,000 and China', x: 'A wave of buying from China lifted bitcoin past $1,000 for the first time, to a close of {max}. Then China told its banks to stay away.', ev: ['2013-10-02', '2013-11-28', '2013-12-05'] },
  { a: '2014-02-01', b: '2015-12-31', t: 'Mt. Gox falls', x: 'The exchange that handled most trades froze withdrawals and collapsed. Bitcoin sank for almost two years, to a low of {min}, down {fromPeak:2013-05-01} from the 2013 peak.', ev: ['2014-02-07', '2015-01-05'] },
  { a: '2016-01-01', b: '2017-03-31', t: 'The second halving', x: 'The reward fell again on 9 Jul 2016, to 12.5 bitcoin. A month later Bitfinex was hacked. The price still went from {p:a} to {p:b}.', ev: ['2016-08-02'] },
  { a: '2017-04-01', b: '2017-12-31', t: 'The 2017 mania', x: 'Japan accepted bitcoin as payment, new coins were launched every week, and futures trading opened in Chicago. Bitcoin peaked at {max} on {maxDay}.', ev: ['2017-04-01', '2017-08-01', '2017-12-17'] },
  { a: '2018-01-01', b: '2019-12-31', t: 'Winter', x: 'A year of selling took bitcoin to {min} in December 2018, {fromPeak:2017-01-01} below the peak. This is the pattern the forecast\u2019s cycle model looks for: a deep low about a year after the top.', ev: ['2018-01-22', '2018-12-07'] },
  { a: '2020-01-01', b: '2020-12-31', t: 'COVID and the third halving', x: 'On 12 Mar 2020 markets panicked and bitcoin closed at {min}. Two months later the reward halved to 6.25 bitcoin, and by New Year it was {p:b}.', ev: ['2020-03-12', '2020-10-21'] },
  { a: '2021-01-01', b: '2021-12-31', t: 'Tesla, El Salvador and a double top', x: 'Tesla bought bitcoin, Coinbase listed its shares, and El Salvador made bitcoin legal money. The year had two peaks, the higher at {max} in November.', ev: ['2021-02-08', '2021-04-14', '2021-05-12', '2021-06-08', '2021-11-08'] },
  { a: '2022-01-01', b: '2023-12-31', t: 'Luna, Celsius, FTX', x: 'Three big failures in 2022 dragged bitcoin to {min}, {fromPeak:2021-01-01} below the 2021 top. In 2023 it climbed back to {p:b}.', ev: ['2022-05-09', '2022-06-13', '2022-11-08', '2023-03-10'] },
  { a: '2024-01-01', b: '2024-12-31', t: 'ETFs, the fourth halving and $100,000', x: 'US funds holding real bitcoin opened in January. The reward halved to 3.125 bitcoin in April, and bitcoin passed $100,000 in December, closing the year at {p:b}.', ev: ['2024-01-10', '2024-12-05'] },
  { a: '2025-01-01', b: '2025-12-31', t: 'A record, then the biggest wipeout', x: 'Bitcoin reached its record close of {max} on {maxDay}. Four days later a record wave of forced selling hit, and the year ended at {p:b}.', ev: ['2025-03-06', '2025-10-06', '2025-10-10', '2025-11-17'] },
  { a: '2026-01-01', b: 'end', t: 'Where we are now', x: 'This year has been rough: a low of {min} on {minDay}, and the latest close is {p:b}, {fromPeak:2025-01-01} below the record. The fifth halving is due around April 2028.', ev: ['2026-02-05', '2026-06-26', '2026-12-04', '2026-12-14'], end: true },
];
const P = (d) => Math.pow(10, S.at(d));
function fill(c) {
  const a = Math.max(S.day0, M.dayOf(c.a)), b = c.b === 'end' ? LAST : Math.min(LAST, M.dayOf(c.b));
  let mx = a, mn = a; for (let d = a; d <= b; d++) { if (S.at(d) > S.at(mx)) mx = d; if (S.at(d) < S.at(mn)) mn = d; }
  let mnA = mx; for (let d = mx; d <= b; d++) if (S.at(d) < S.at(mnA)) mnA = d;
  const peakFrom = (iso) => { let p = M.dayOf(iso); for (let d = M.dayOf(iso); d <= b; d++) if (S.at(d) > S.at(p)) p = d; let low = p; for (let d = p; d <= b; d++) if (S.at(d) < S.at(low)) low = d; return Math.round((1 - P(c.end ? b : low) / P(p)) * 100) + '%'; };
  const txt = c.x.replace(/\{(\w+)(?::([\w-]+))?\}/g, (_, k, v) => {
    if (k === 'p') return usd(P(v === 'a' ? a : v === 'b' ? b : M.dayOf(v)));
    if (k === 'max') return usd(P(mx)); if (k === 'maxDay') return fmt(mx).replace(/ \d{4}$/, '');
    if (k === 'min') return usd(P(mn)); if (k === 'minDay') return fmt(mn).replace(/ \d{4}$/, '');
    if (k === 'minAfter') return usd(P(mnA)); if (k === 'fallAfter') return Math.round((1 - P(mnA) / P(mx)) * 100) + '%';
    if (k === 'fromPeak') return peakFrom(v);
    return '';
  });
  const chg = P(b) / P(a) - 1;
  return { a, b, mx, mn, txt, chg };
}
function build(series, last, EV) {
  S = series; LAST = last; const F = CH.map(fill);
  const html = CH.map((c, i) => { const f = F[i], evs = c.ev.map((d) => EV.find((e) => e.date === d)).filter(Boolean);
    return `<section class="step" data-k="${i}"><p class="when">Chapter ${i + 1} · ${new Date(M.GENESIS + f.a * M.DAY).getUTCFullYear()}${f.b - f.a > 400 ? '\u2013' + new Date(M.GENESIS + f.b * M.DAY).getUTCFullYear() : ''}</p><h2>${esc(c.t)}</h2><p class="big">${usd(P(f.a))} \u2192 ${usd(P(f.b))}</p><p>${esc(f.txt)}</p>${evs.length ? '<ul>' + evs.map((e) => `<li><b>${esc(fmt(M.dayOf(e.date)))}: ${esc(e.title)}.</b> ${esc(e.note)}</li>`).join('') + '</ul>' : ''}${c.end ? '<p class="end"><a class="btn" href="./">See where it might go next</a></p>' : ''}</section>`; }).join('');
  return { F, html };
}
return { CH, build };
}
if (typeof module !== 'undefined') module.exports = make; else root.StoryCore = make;
})(this);
