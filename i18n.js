// Language switch: English text on the page is swapped for Bahasa Melayu or Chinese from lang/ms.json and lang/zh.json.
// Numbers, prices and dates in a sentence become {0}, {1}... so one translation fits every price.
(function (root) {
  const MON = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)';
  const TOK = new RegExp(`\\d{1,2} ${MON} \\d{4}|\\d{1,2} ${MON}\\b|${MON} \\d{4}|[\u2212+-]?(?:US\\$|S\\$|RM|Rp|\\$|\u0e3f|\u20b1)?\\d[\\d,]*(?:\\.\\d+)?(?:[%x\u00a2kMBT]|M\\b)?`, 'g');
  function template(s) { const vals = []; const key = s.replace(/\bSept\b/g, 'Sep').replace(/\s+/g, ' ').trim().replace(TOK, (m) => { vals.push(m); return '{' + (vals.length - 1) + '}'; }); return { key, vals }; }
  // Dates inside a translated sentence: 18 Dec 2026 becomes 18 Dis 2026 or 2026年12月18日.
  const MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MS_MON = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
  function locDate(v, l) { const m = /^(?:(\d{1,2}) )?([A-Z][a-z]{2}) (\d{4})(,?)$/.exec(v); const i = m ? MONS.indexOf(m[2]) : -1; if (i < 0 || l === 'en') return v; return (l === 'zh' ? `${m[3]}年${i + 1}月` + (m[1] ? `${m[1]}日` : '') : (m[1] ? m[1] + ' ' : '') + MS_MON[i] + ' ' + m[3]) + m[4]; }
  // One value as it goes into a translation; in Chinese a comma the token picked up becomes a Chinese comma.
  function loc(v, l) { v = locDate(v, l); return l === 'zh' ? v.replace(/,$/, '\uff0c') : v; }
  const tidy = (o, l) => l === 'zh' ? o.replace(/\uff0c(?=[\uff0c\u3002\uff1b\uff1a\uff09\u3001])/g, '') : o;
  const api = { template, TOK, locDate, loc, tidy };
  if (typeof module !== 'undefined') module.exports = api; else root.BTCI18N = api;
})(this);
