// fees.html: what it costs to buy bitcoin with ringgit on each exchange registered with the Securities Commission
// Malaysia, from data/exchange_fees.json (checked by hand). In English, Malay and Chinese.
// Referral links appear only when site.json "referrals" maps an exchange name to a link; the page then says plainly
// that those links are paid, as the SC's advertising guidelines ask, and the order stays by fee either way.
const fs = require('fs'), path = require('path');
module.exports = function fees(h) {
  const { T, page, top, foot, fig, base, esc, M, R, CFG } = h;
  const F = JSON.parse(fs.readFileSync(path.join(R, 'data/exchange_fees.json'), 'utf8'));
  const REF = (CFG && CFG.REF) || {};
  const X = F.exchanges.slice().sort((a, b) => (a.taker == null) - (b.taker == null) || (a.taker || 0) - (b.taker || 0));
  const known = X.filter((x) => x.taker != null), inst = X.filter((x) => x.instant != null).sort((a, b) => a.instant - b.instant);
  const rmv = (v) => 'RM' + (Math.round(v * 100) / 100).toFixed(v % 1 ? 2 : 0);
  const on1000 = (pcnt) => rmv(1000 * pcnt / 100);
  const chk = F.checked.split('-').reverse().map((s, i) => i === 1 ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+s - 1] : String(+s)).join(' ');
  const lo = known[0], hiF = known[known.length - 1], his = known.filter((x) => x.taker === hiF.taker).map((x) => x.name);
  const nm = (l, x) => x.name;
  const answer = (l) => T(l, `Buying RM1,000 of bitcoin with an order on the exchange costs from ${on1000(lo.taker)} at ${lo.name} to ${on1000(hiF.taker)} at ${his.join(' and ')} in published trading fees.`) + (inst.length ? (l === 'zh' ? '' : ' ') + T(l, `The quick buy button costs more: ${inst.map((x) => `${x.instant}% at ${x.name}`).join(' and ')}.`) : '');
  const anyRef = X.some((x) => REF[x.name]);
  const cell = (l, v) => v == null ? T(l, 'not published') : T(l, v);
  const pageOf = (l) => {
    const rel = 'fees.html', t = T(l, 'What it costs to buy bitcoin in Malaysia'), ans = answer(l);
    const rows = X.map((x) => `<tr><td><b>${esc(nm(l, x))}</b><br><small>${esc(x.operator)}</small>${REF[x.name] ? `<br><small><a href="${esc(REF[x.name])}" rel="sponsored noopener">${esc(T(l, 'Open an account (paid link)'))}</a></small>` : ''}</td><td>${x.taker == null ? esc(T(l, 'not published')) : `${x.taker}%<br><small>${esc(T(l, `${on1000(x.taker)} for every RM1,000`))}</small>`}</td><td>${x.instant == null ? esc(T(l, 'none listed')) : `${x.instant}%<br><small>${esc(T(l, `${on1000(x.instant)} for every RM1,000`))}</small>`}</td><td>${esc(cell(l, x.depositMyr))}</td><td>${esc(cell(l, x.withdrawMyr))}</td><td>${esc(cell(l, x.withdrawBtc))}</td></tr>`).join('');
    const src = X.map((x) => `<li>${esc(x.name)}: ${x.source ? `<a href="${esc(x.source)}" rel="noopener">${esc(T(l, 'fee page'))}</a>${x.source2 ? ` \u00b7 <a href="${esc(x.source2)}" rel="noopener">${esc(T(l, 'more fees'))}</a>` : ''}${x.pageDate ? ` (${esc(T(l, `updated ${x.pageDate}`))})` : ''}` : esc(T(l, 'no fee page could be read'))}${REF[x.name] ? ` \u00b7 <a href="${esc(REF[x.name])}" rel="sponsored noopener">${esc(T(l, 'Open an account (paid link)'))}</a>` : ''}</li>`).join('');
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(t)}</h1><p class="ans">${esc(ans)}</p></div></header>
<main class="wrap">
${anyRef ? `<p class="verdict">${esc(T(l, 'Some links on this page are paid: kheai may earn a fee if you open an account through them. The fees and the order are the same either way.'))}</p>` : ''}
<div class="figs">${fig(on1000(lo.taker), T(l, `lowest published fee on RM1,000, ${lo.name}`))}${fig(String(known.length) + ' / ' + X.length, T(l, 'exchanges that publish their trading fee'))}</div>
<h2>${esc(T(l, 'Fees on each registered exchange'))}</h2>
<div style="overflow-x:auto"><table><thead><tr><th>${esc(T(l, 'Exchange'))}</th><th>${esc(T(l, 'Order fee'))}</th><th>${esc(T(l, 'Quick buy'))}</th><th>${esc(T(l, 'Ringgit in'))}</th><th>${esc(T(l, 'Ringgit out'))}</th><th>${esc(T(l, 'Sending bitcoin out'))}</th></tr></thead><tbody>${rows}</tbody></table></div>
<p>${esc(T(l, 'The order fee is the taker fee for the smallest monthly trading volume: what you pay when your order fills at once against the best price on offer. An order that waits for a seller (a maker order) costs less.'))}</p>
<p>${esc(T(l, 'Fees are only part of the cost. Each exchange has its own price, and the gap between the buy and sell price can cost more than the fee, so compare the price shown before you confirm.'))}</p>
<h2>${esc(T(l, 'Only registered exchanges'))}</h2>
<p>${esc(T(l, `In Malaysia, a digital asset exchange must be registered with the Securities Commission. This page lists only the exchanges on its list, last updated ${F.scListDate}.`))} <a href="${esc(F.scList)}" rel="noopener">${esc(T(l, 'The Securities Commission\u2019s list'))}</a></p>
<p>${esc(T(l, 'Exchanges that are not on the list, including some large global ones, are not allowed to serve Malaysians, and the Securities Commission\u2019s advertising guidelines bar promoting them.'))}</p>
<h2>${esc(T(l, 'Where these figures come from'))}</h2>
<p>${esc(T(l, `Read by hand from each exchange\u2019s own pages on ${chk}. Fees change, so check the exchange\u2019s page before you buy.`))}</p>
<ul>${src}</ul>
<p>${esc(T(l, 'Nothing here is a recommendation to buy bitcoin or to use any exchange. Bitcoin can lose more than half its value in a year.'))} <a href="${base(l)}glossary/exchange.html">${esc(T(l, 'What is a bitcoin exchange?'))}</a> \u00b7 <a href="${base(l)}">${esc(T(l, 'See the live forecast and change the horizon'))}</a></p>
</main>
${foot(l, 'Fees as published by each exchange; the price you pay also depends on the exchange\u2019s own price.')}`;
    return page(l, t + ' | ' + T(l, 'Bitcoin price outlook'), ans, rel, body, { type: 'Article', ask: 'Luno Hata SINEGY KDX MX Global exchange fee fees buy where Malaysia \u4ea4\u6613\u6240 \u8d39\u7528 \u624b\u7eed\u8d39 yuran bursa beli', faq: [T(l, 'How much does it cost to buy bitcoin in Malaysia?'), ans], og: { name: 'fees', kicker: T(l, 'Buying bitcoin in Malaysia'), title: T(l, 'Fees on RM1,000'), big: `${on1000(lo.taker)} \u2013 ${on1000(hiF.taker)}`, bigLabel: T(l, 'published order fees on the registered exchanges'), line: T(l, `checked ${chk}`) } });
  };
  return { pageOf };
};
