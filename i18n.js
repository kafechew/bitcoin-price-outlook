// Language switch: English text on the page is swapped for Bahasa Melayu or Chinese from lang/ms.json and lang/zh.json.
// Numbers, prices and dates in a sentence become {0}, {1}... so one translation fits every price.
(function (root) {
  const MON = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)';
  const TOK = new RegExp(`\\d{1,2} ${MON} \\d{4}|\\d{1,2} ${MON}\\b|${MON} \\d{4}|[\u2212+-]?(?:US\\$|RM|\\$)?\\d[\\d,]*(?:\\.\\d+)?(?:[%x\u00a2kMB]|M\\b)?`, 'g');
  function template(s) { const vals = []; const key = s.replace(/\s+/g, ' ').trim().replace(TOK, (m) => { vals.push(m); return '{' + (vals.length - 1) + '}'; }); return { key, vals }; }
  const api = { template, TOK };
  if (typeof module !== 'undefined') module.exports = api; else root.BTCI18N = api;
})(this);
