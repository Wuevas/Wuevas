// The deep check, once a night: starts at the front pages and follows EVERY link, so a page nobody wrote on a list is checked too.
// On each page: does it open, does it look broken (look.mjs), does every link and picture lead somewhere. On our demos it also taps every button.
// It can never send, pay, sign up or ask an AI: every request that is not a plain read is stopped before it leaves.
import {chromium} from 'playwright';
import fs from 'node:fs';
import {look} from './look.mjs';
const START = (process.argv[2] ? process.argv.slice(2) : ['https://wuevas.com/', 'https://wuevas.com/es/', 'https://tampabizsolutions.com/', 'https://tampabizsolutions.com/es/', 'https://resumeya.com/', 'https://resumeya.com/en/', 'https://charliesbakerybistro.com/', 'https://mrbudzlawncare.com/']);
const HOSTS = new Set(START.map((u) => new URL(u).host)), TAP = /\/demo\/|\/plato\//, MAX = 150;
const QUIET = /google-analytics|googletagmanager|cloudflareinsights|facebook|doubleclick|clarity\.ms|\/beacon|fonts\.gstatic/;
const NO_ROBOTS = /instagram\.com|facebook\.com|linkedin\.com|tiktok\.com|x\.com|wa\.me|whatsapp\.com|google\.[a-z.]+\/maps|maps\.app|g\.page|yelp\.com/; // they turn robots away, that says nothing about the link
const KNOWN = JSON.parse(fs.readFileSync(new URL('./known.json', import.meta.url), 'utf8'));
const clean = (u) => { const x = new URL(u); x.hash = ''; if (!/^\?lang=/.test(x.search)) x.search = ''; return x.href; };
const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']});
const seen = new Set(START.map(clean)), todo = [...seen], outside = new Map(), bad = []; let pages = 0, taps = 0;
async function open(u, w, h, f) {
  const c = await b.newContext({viewport: {width: w, height: h}, isMobile: w < 500, hasTouch: w < 500}), p = await c.newPage();
  await p.route('**/*', (r) => { const q = r.request(); return QUIET.test(q.url()) || !['GET', 'HEAD', 'OPTIONS'].includes(q.method()) ? r.abort() : r.continue(); });
  p.on('dialog', (d) => d.dismiss().catch(() => {}));
  p.on('pageerror', (e) => f.push(`page error: ${String(e.message).slice(0, 140)}`));
  p.on('response', (r) => { if (r.status() >= 400 && !QUIET.test(r.url()) && HOSTS.has(new URL(r.url()).host)) f.push(`${r.status()} ${r.url().slice(0, 140)}`); });
  await p.goto(u, {waitUntil: 'load', timeout: 45000}); await p.waitForTimeout(1500);
  return [c, p];
}
async function check(u, again) {
  const f = []; let c;
  try {
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      let p; [c, p] = await open(u, w, h, f);
      f.push(...(await p.evaluate(look)).map((x) => `${x} (${w} wide)`));
      if (w === 1440) for (const a of await p.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.href))) {
        if (!/^https?:/.test(a)) continue; const k = clean(a), host = new URL(k).host;
        if (HOSTS.has(host)) { if (!seen.has(k) && !/\.(pdf|webp|png|jpe?g|svg|ics|zip|docx)$/i.test(k) && seen.size < MAX) { seen.add(k); todo.push(k); } }
        else if (!NO_ROBOTS.test(a) && !outside.has(k)) outside.set(k, u);
      }
      if (w === 390 && TAP.test(u)) { // every button once, each on what the page shows at that moment
        const n = Math.min(40, await p.locator('button:visible').count());
        for (let i = 0; i < n; i++) { const x = p.locator('button:visible').nth(i); if (!await x.count() || !await x.isEnabled().catch(() => false)) continue; await x.click({timeout: 6000, noWaitAfter: true}).then(() => taps++).catch(() => {}); await p.waitForTimeout(150); }
        f.push(...(await p.evaluate(look)).filter((x) => !/almost empty/.test(x)).map((x) => `after tapping all buttons: ${x}`));
      }
      await c.close(); c = null;
    }
  } catch (e) { f.push(String(e.message).split('\n')[0].slice(0, 200)); await c?.close().catch(() => {}); }
  if (f.length && !again) return check(u, true);
  pages++; for (const t of new Set(f)) bad.push(`${u}: ${t}`);
}
await Promise.all([1, 2, 3, 4].map(async () => { for (let idle = 0; idle < 40;) { const u = todo.shift(); if (!u) { idle++; await new Promise((r) => setTimeout(r, 1500)); continue; } idle = 0; await check(u); } }));
const api = await b.newContext(); const links = [...outside];
await Promise.all([1, 2, 3, 4, 5, 6].map(async () => { for (let l; (l = links.shift());) {
  const get = () => api.request.get(l[0], {timeout: 25000, maxRedirects: 8}).then((r) => r.status()).catch(() => 0); let s = await get(); if (s === 0 || s >= 500) s = await get();
  if ([404, 410].includes(s)) bad.push(`${l[1]}: link leads nowhere (${s}) ${l[0]}`); // 403 and 429 mean "no robots", not "broken"
} }));
await b.close();
const lines = bad.sort().map((x) => { const k = Object.keys(KNOWN).find((y) => x.includes(y)); return k ? `KNOWN ${x}` : `BROKEN ${x}`; });
const n = lines.filter((x) => x.startsWith('BROKEN')).length;
const text = [`DEEP ${new Date().toISOString()}: ${pages} pages found by their links, ${taps} buttons tapped, ${outside.size} outside links, ${n} broken, ${lines.length - n} known`, ...lines].join('\n');
console.log(text); fs.mkdirSync('walk-out', {recursive: true}); fs.writeFileSync('walk-out/deep.txt', text + '\n');
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '```\n' + text + '\n```\n');
process.exit(n ? 1 : 0);
