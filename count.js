// Private visit counts with GoatCounter: no cookies, no personal data.
// To switch it on, put the GoatCounter site code between the quotes, for example 'kheaibitcoin'.
// Counting stays off on the Claude page, on local copies and while the code is empty.
(function () {
  var CODE = '';
  var off = !CODE || !/^[a-z0-9-]+$/.test(CODE) || !/(^|\.)kheai\.com$/.test(location.hostname);
  var queue = [];
  window.trackEvent = function (name) {
    if (off || !name) return;
    var send = function () { try { window.goatcounter.count({ path: String(name).slice(0, 80), title: String(name).slice(0, 80), event: true }); } catch (e) {} };
    if (window.goatcounter && window.goatcounter.count) send(); else queue.push(send);
  };
  if (off) return;
  window.goatcounter = { no_onload: false };
  var s = document.createElement('script');
  s.async = true; s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://' + CODE + '.goatcounter.com/count');
  s.onload = function () { var t = setInterval(function () { if (window.goatcounter && window.goatcounter.count) { clearInterval(t); queue.splice(0).forEach(function (f) { f(); }); } }, 300); setTimeout(function () { clearInterval(t); }, 10000); };
  document.head.appendChild(s);
  var note = document.getElementById('countnote'); if (note) note.hidden = false;
})();
