// Tells Bing (and the other IndexNow search engines: Yandex, Seznam, Naver, Yep) which pages changed, so they recrawl them within hours instead of weeks.
// Usage: node build/indexnow.js [fromSha] [toSha]   With no shas, or a first push, it sends every page in sitemap.xml.
// Run by .github/workflows/indexnow.yml after each push to main. It never fails the build: any error is printed and it exits 0.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const R = path.join(__dirname, '..'), SITE = 'https://bitcoin.kheai.com/', HOST = 'bitcoin.kheai.com';
const key = fs.readdirSync(R).map((f) => f.match(/^([0-9a-f]{32})\.txt$/)).filter(Boolean).map((m) => m[1])[0];
const toUrl = (f) => SITE + f.replace(/(^|\/)index\.html$/, '$1');
function changed(a, b) {
  if (!a || !b || /^0+$/.test(a)) return null;
  try { return execFileSync('git', ['diff', '--name-only', a, b], { cwd: R, encoding: 'utf8' }).split('\n').filter((f) => /\.html$/.test(f) && !/^(build|\.github|node_modules)\//.test(f) && !/^embed\.html$/.test(f)); } catch (e) { return null; }
}
(async () => {
  try {
    if (!key) { console.log('indexnow: no key file in the repo root, nothing sent'); return; }
    let files = changed(process.argv[2], process.argv[3]), urls;
    if (files) urls = files.filter((f) => fs.existsSync(path.join(R, f))).map(toUrl);
    else urls = [...fs.readFileSync(path.join(R, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    urls = [...new Set(urls)].slice(0, 10000);
    if (!urls.length) { console.log('indexnow: no page changed, nothing sent'); return; }
    const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: HOST, key, keyLocation: SITE + key + '.txt', urlList: urls }) });
    console.log(`indexnow: sent ${urls.length} page${urls.length === 1 ? '' : 's'}, answer ${r.status} ${r.statusText}` + (r.status >= 300 ? ' ' + (await r.text()).slice(0, 300) : ''));
  } catch (e) { console.log('indexnow: not sent, ' + e.message); }
})();
