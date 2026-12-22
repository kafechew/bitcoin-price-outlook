// zakat.html: what official Malaysian sources say about income tax and zakat on bitcoin, with a zakat estimate that
// runs in the visitor's browser (nothing is sent). Sources were read on 22 Dec 2026; re-read them before changing a rule.
// Called by build/pages.js with its helpers. In English, Malay and Chinese.
module.exports = function zakat(h) {
  const { T, page, top, foot, esc, usd, fmt, base, M, P, LAST, asof, RMI } = h;
  const fxAt = (d) => RMI.fx[M.isoOf(d).slice(0, 7)] || RMI.fx[RMI.fxLast];
  const rmNow = P(LAST) * fxAt(LAST);
  let lowD = LAST; for (let d = LAST - 353; d <= LAST; d++) if (P(d) * fxAt(d) < P(lowD) * fxAt(lowD)) lowD = d;
  const rmLow = P(lowD) * fxAt(lowD);
  const NISAB = 33996, NISAB_YEAR = 2026;
  const SRC = {
    lhdn: 'https://www.hasil.gov.my/wp-content/uploads/guidelines-tax-treatment-on-digital-currency-transaction.pdf',
    mof: 'https://mof.gov.my/portal/ms/berita/akhbar/pendapatan-mata-wang-kripto-tertakluk-di-bawah-akta-cukai-pendapatan-1967-mof',
    ppz: 'https://www.zakat.com.my/info-zakat/jenis-jenis-zakat/zakat-aset-digital/',
    nisab: 'https://www.zakat.com.my/info-zakat/arkib-nisab-tahunan/',
    perlis: 'https://muftiperlis.gov.my/index.php/fatwa-insights/islamic-finance/1471-fatwa-concerning-zakat-on-bitcoin-btc-digital-asset',
  };
  const rm = (v) => 'RM' + Math.round(v).toLocaleString('en-US');
  const pageOf = (l) => {
    const rel = 'zakat.html', t = T(l, 'Bitcoin, tax and zakat in Malaysia');
    const ans = T(l, 'LHDN does not tax an individual\u2019s gains from bitcoin held as an investment, but taxes gains from trading it as a business. In the Federal Territories, bitcoin held for a full lunar year above the nisab carries business zakat of 2.5%.');
    const L = (k) => JSON.stringify(T(l, k));
    const body = `<header><div class="wrap">${top(l, rel)}<h1>${esc(t)}</h1><p class="ans">${esc(ans)}</p></div></header>
<style>.zk label{display:block;margin:10px 0 4px;font-weight:600}.zk input,.zk select{font-size:17px;padding:8px 10px;width:100%;max-width:360px;box-sizing:border-box;border:1.5px solid var(--ink);background:var(--bg);color:var(--ink)}.zk .out{font-size:20px;font-weight:700;margin:14px 0 4px}.zk .hint{color:var(--mute);font-size:14px;margin:2px 0}</style>
<main class="wrap">
<p>${esc(T(l, 'This page sums up what official Malaysian sources say, as read on 22 Dec 2026. It is not tax or religious advice. For your own case, ask LHDN or a tax adviser, and your state\u2019s zakat body.'))}</p>
<h2>${esc(T(l, 'Income tax'))}</h2>
<ul>
<li>${esc(T(l, 'LHDN\u2019s guideline on digital currency (second edition, 5 Dec 2025) covers anyone who buys or sells digital currency, individuals included.'))}</li>
<li>${esc(T(l, 'Gains that are capital in nature, such as from bitcoin held as a long-term investment, are not taxable.'))}</li>
<li>${esc(T(l, 'Gains from trading are taxable as business income. LHDN decides this with the "badges of trade", such as how often you buy and sell and how long you hold. No single sign decides it, and there is no set number of trades or holding period.'))}</li>
<li>${esc(T(l, 'Income from mining, and pay received in bitcoin, are taxable.'))}</li>
<li>${esc(T(l, 'Malaysia\u2019s capital gains tax, in force since 2024, covers unlisted shares of Malaysian companies, not bitcoin.'))}</li>
</ul>
<p><a href="${SRC.lhdn}" rel="noopener">${esc(T(l, 'LHDN guideline: Tax Treatment on Digital Currency Transaction (PDF)'))}</a> \u00b7 <a href="${SRC.mof}" rel="noopener">${esc(T(l, 'Ministry of Finance, 29 Aug 2025'))}</a></p>
<h2>${esc(T(l, 'Zakat'))}</h2>
<ul>
<li>${esc(T(l, 'There is no national fatwa on zakat on bitcoin that we could find. Rulings come from the states, and they differ.'))}</li>
<li>${esc(T(l, 'Federal Territories (PPZ-MAIWP): digital assets that are Shariah-compliant, have value and are traded carry business zakat of 2.5% once held a full year above the nisab. Zakat = (units \u00d7 current price \u2212 related costs) \u00d7 2.5%.'))}</li>
<li>${esc(T(l, `The Federal Territories nisab for ${NISAB_YEAR} is ${rm(NISAB)}. Each state sets its own nisab, so check yours.`))}</li>
<li>${esc(T(l, 'Perlis: bitcoin carries zakat as trade goods after a lunar year above the nisab, worked out from the lowest price in that year plus the year\u2019s trading profits, at 2.5%. It may be paid in money or in bitcoin.'))}</li>
<li>${esc(T(l, 'Other states, Selangor included, had no official ruling on their own sites that we could find. Ask your state zakat body before you pay.'))}</li>
</ul>
<p><a href="${SRC.ppz}" rel="noopener">${esc(T(l, 'PPZ-MAIWP: zakat on digital assets'))}</a> \u00b7 <a href="${SRC.nisab}" rel="noopener">${esc(T(l, 'PPZ-MAIWP: yearly nisab'))}</a> \u00b7 <a href="${SRC.perlis}" rel="noopener">${esc(T(l, 'Perlis Mufti: zakat on bitcoin'))}</a></p>
<h2 id="calc">${esc(T(l, 'Zakat estimate'))}</h2>
<div class="zk">
<label for="zm">${esc(T(l, 'Method'))}</label>
<select id="zm"><option value="wp">${esc(T(l, 'Federal Territories: current price'))}</option><option value="pls">${esc(T(l, 'Perlis: lowest price in the year'))}</option></select>
<label for="zb">${esc(T(l, 'Bitcoin held for a full lunar year'))}</label>
<input id="zb" type="number" min="0" step="any" inputmode="decimal" placeholder="0.05">
<label for="zc">${esc(T(l, 'Related costs (RM)'))}</label>
<input id="zc" type="number" min="0" step="any" inputmode="decimal" value="0">
<label for="zp" class="pls">${esc(T(l, 'Trading profits this year (RM)'))}</label>
<input id="zp" class="pls" type="number" min="0" step="any" inputmode="decimal" value="0">
<label for="zn">${esc(T(l, 'Nisab (RM)'))}</label>
<input id="zn" type="number" min="0" step="any" inputmode="decimal" value="${NISAB}">
<p class="hint">${esc(T(l, `Prices used: ${rm(rmNow)} at the close on ${asof}, and ${rm(rmLow)} as the lowest close in the 354 days to then (${fmt(lowD)}), in ringgit at the month\u2019s average rate.`))}</p>
<p class="out" id="zout" aria-live="polite"></p>
<p class="hint">${esc(T(l, 'An estimate to check with your zakat body, worked out in your browser. Nothing you type is sent anywhere. Pay only through your state zakat body\u2019s official channels.'))}</p>
</div>
<p><a href="${base(l)}glossary/">${esc(T(l, 'Bitcoin glossary'))}</a> \u00b7 <a href="${base(l)}fees.html">${esc(T(l, 'What it costs to buy bitcoin in Malaysia'))}</a> \u00b7 <a href="${base(l)}">${esc(T(l, 'See the live forecast and change the horizon'))}</a></p>
</main>
<script>
(function () {
  var NOW = ${rmNow.toFixed(2)}, LOW = ${rmLow.toFixed(2)}, $ = function (i) { return document.getElementById(i); };
  var tx = { below: ${L('Below the nisab, so no zakat is due on these figures.')}, due: ${L('Zakat due: about {z}, on a zakatable value of {v}.')}, none: ${L('Enter the bitcoin you have held for a full lunar year.')} };
  var f = function (v) { return 'RM' + Math.round(v).toLocaleString('en-US'); };
  function run() {
    var m = $('zm').value, b = +$('zb').value || 0, c = +$('zc').value || 0, p = +$('zp').value || 0, n = +$('zn').value || 0;
    [].forEach.call(document.querySelectorAll('.pls'), function (e) { e.style.display = m === 'pls' ? '' : 'none'; });
    if (!b) { $('zout').textContent = tx.none; return; }
    var v = m === 'pls' ? b * LOW + p : b * NOW - c;
    $('zout').textContent = v < n ? tx.below : tx.due.replace('{z}', f(v * 0.025)).replace('{v}', f(v));
  }
  ['zm', 'zb', 'zc', 'zp', 'zn'].forEach(function (i) { $(i).addEventListener('input', run); });
  run();
})();
</script>
${foot(l, 'Rules as read on 22 Dec 2026 from LHDN, the Ministry of Finance, PPZ-MAIWP and the Perlis Mufti\u2019s office. Not tax or religious advice.')}`;
    return page(l, t + ' | ' + T(l, 'Bitcoin price outlook'), ans, rel, body, { type: 'Article', ask: 'zakat tax cukai LHDN hasil nisab haul PPZ MAIWP Perlis capital gains \u5929\u8bfe \u7f34\u7a0e', faq: [T(l, 'Do I pay tax or zakat on bitcoin in Malaysia?'), ans], og: { name: 'zakat', kicker: T(l, 'Bitcoin in Malaysia'), title: T(l, 'Tax and zakat'), big: '2.5%', bigLabel: T(l, 'business zakat in the Federal Territories, above the nisab'), line: T(l, 'Gains held as an investment are not taxed by LHDN') } });
  };
  return { pageOf };
};
