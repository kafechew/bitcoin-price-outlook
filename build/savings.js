// Bitcoin against Malaysian savings: what RM1,000 became in bitcoin (in ringgit), a 12-month fixed deposit, EPF and ASB,
// year by year from 2014, from data/my_savings.json (official yearly rates). Writes savings.html in three languages.
// Called by build/pages.js with its helpers.
const fs = require('fs'), path = require('path');
module.exports = function savings(h) {
  const { T, page, top, foot, fig, esc, sgn, pc, fmt, base, M, P, LAST, asof, RMI, R } = h;
  const D = JSON.parse(fs.readFileSync(path.join(R, 'data/my_savings.json'), 'utf8'));
  const Y = Object.keys(D.years).map(Number).sort((a, b) => a - b), y0 = Y[0], y1 = Y[Y.length - 1];
  const fxAt = (d) => RMI.fx[M.isoOf(d).slice(0, 7)] || RMI.fx[RMI.fxLast];
  const rmAt = (d) => P(d) * fxAt(d);
  const eoy = (y) => M.dayOf(`${y}-12-31`);
  const btcR = (y) => rmAt(eoy(y)) / rmAt(eoy(y - 1)) - 1;
  const KEYS = ['btc', 'fd', 'epf', 'asb'], NAME = { btc: 'Bitcoin', fd: '12-month fixed deposit', epf: 'EPF', asb: 'ASB' };
  const ret = (k, y) => k === 'btc' ? btcR(y) : D.years[y][k] / 100;
  const grow = (k, s, e) => { let v = 1000; for (let y = s; y <= e; y++) v *= 1 + ret(k, y); return v; };
  const rmv = (v) => 'RM' + Math.round(v).toLocaleString('en-US');
  const all = Object.fromEntries(KEYS.map((k) => [k, grow(k, y0, y1)]));
  const beatEpf = Y.filter((y) => btcR(y) > ret('epf', y)).length;
  const worst = Y.reduce((a, y) => btcR(y) < btcR(a) ? y : a, y0), best = Y.reduce((a, y) => btcR(y) > btcR(a) ? y : a, y0);
  const lossYears = Y.filter((y) => btcR(y) < 0).length;
  const sinceEnd = rmAt(LAST) / rmAt(eoy(y1)) - 1, nowVal = all.btc * (1 + sinceEnd);
  const pageOf = (l) => {
    const rel = 'savings.html', t = T(l, 'Bitcoin against fixed deposits, EPF and ASB in Malaysia');
    const ans = T(l, `RM1,000 put in at the start of ${y0} became ${rmv(all.btc)} in bitcoin by the end of ${y1}, against ${rmv(all.epf)} in EPF, ${rmv(all.asb)} in ASB and ${rmv(all.fd)} in fixed deposits.`) + (l === 'zh' ? '' : ' ') + T(l, `But bitcoin lost money in ${lossYears} of those ${Y.length} years, while the others never did.`);
    const yr = Y.slice().reverse().map((y) => `<tr><td>${y}</td>${KEYS.map((k) => `<td>${esc(k === 'btc' ? sgn(btcR(y)) : '+' + D.years[y][k].toFixed(2) + '%')}</td>`).join('')}</tr>`).join('');
    const st = Y.map((s) => `<tr><td>${s}</td>${KEYS.map((k) => `<td>${esc(rmv(grow(k, s, y1)))}</td>`).join('')}</tr>`).join('');
    const head = (first) => `<tr><th>${esc(T(l, first))}</th>${KEYS.map((k) => `<th>${esc(T(l, NAME[k]))}</th>`).join('')}</tr>`;
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(t)}</h1><p class="ans">${esc(ans)}</p></div></header>
<main class="wrap">
<div class="figs">${KEYS.map((k) => fig(rmv(all[k]), T(l, `${NAME[k]}: RM1,000 from ${y0} to the end of ${y1}`))).join('')}</div>
<p>${esc(T(l, `Bitcoin beat EPF in ${beatEpf} of the ${Y.length} years. Its best year was ${best}, at ${sgn(btcR(best))} in ringgit, and its worst was ${worst}, at ${sgn(btcR(worst))}.`))}</p>
<p>${esc(T(l, `The comparison stops at the end of ${y1}, the last year with every rate announced. Since then bitcoin has moved ${sgn(sinceEnd)} in ringgit to ${asof}, which would make the bitcoin figure about ${rmv(nowVal)}.`))}</p>
<h2>${esc(T(l, 'Year by year'))}</h2>
<div style="overflow-x:auto"><table><thead>${head('Year')}</thead><tbody>${yr}</tbody></table></div>
<h2>${esc(T(l, `RM1,000 put in at the start of each year, at the end of ${y1}`))}</h2>
<div style="overflow-x:auto"><table><thead>${head('From')}</thead><tbody>${st}</tbody></table></div>
<h2>${esc(T(l, 'What the numbers leave out'))}</h2>
<ul>
<li>${esc(T(l, 'Bitcoin can fall by half or more in a year, and the others have not lost money in any of these years. A bigger number here came with far bigger swings.'))}</li>
<li>${esc(T(l, 'EPF savings can only be taken out at set ages or for set purposes, and ASB has a limit on how much one person can hold.'))}</li>
<li>${esc(T(l, 'Fixed deposits are protected by PIDM up to RM250,000 for each depositor at each member bank. Bitcoin has no such protection.'))}</li>
<li>${esc(T(l, 'Bitcoin is shown in ringgit, so the ringgit\u2019s moves against the US dollar are included. Fees and taxes are left out for all four.'))}</li>
<li>${esc(T(l, 'Past returns are not promises, and nothing here is financial advice.'))}</li>
</ul>
<h2>${esc(T(l, 'Where these figures come from'))}</h2>
<p>${esc(T(l, 'Fixed deposit: the commercial banks\u2019 average 12-month rate in December of the year before, which a deposit placed on 1 January earns, from Bank Negara Malaysia via data.gov.my (CC BY 4.0). EPF: the conventional dividend. ASB: the dividend plus bonus per unit, without special bonuses limited to the first units. Bitcoin: daily closes in US dollars turned into ringgit at the month\u2019s average rate.'))}</p>
<ul><li><a href="${esc(D.sources.fd)}" rel="noopener">Bank Negara Malaysia, data.gov.my</a></li><li><a href="${esc(D.sources.epf)}" rel="noopener">EPF (KWSP)</a></li><li><a href="${esc(D.sources.asb)}" rel="noopener">PNB</a></li></ul>
<p><a href="${base(l)}fees.html">${esc(T(l, 'What it costs to buy bitcoin in Malaysia'))}</a> \u00b7 <a href="${base(l)}">${esc(T(l, 'See the live forecast and change the horizon'))}</a></p>
</main>
${foot(l, 'Past returns are not promises.')}`;
    return page(l, t + ' | ' + T(l, 'Bitcoin price outlook'), ans, rel, body, { type: 'Article', ask: 'EPF KWSP ASB ASNB PNB fixed deposit FD savings dividend Amanah Saham Bumiputera \u516c\u79ef\u91d1 \u5b9a\u671f\u5b58\u6b3e simpanan tetap dividen ' + T(l, 'Is bitcoin better than EPF or ASB?'),  faq: [T(l, 'Is bitcoin better than EPF or ASB?'), ans], og: { name: 'savings', kicker: T(l, `RM1,000 from ${y0} to the end of ${y1}`), title: T(l, 'Bitcoin against EPF, ASB and fixed deposits'), big: rmv(all.btc), bigLabel: T(l, `in bitcoin, against ${rmv(all.epf)} in EPF`), line: T(l, `bitcoin lost money in ${lossYears} of ${Y.length} years`) } });
  };
  return { pageOf };
};
