// The walker: opens every public page we run like a visitor does, at four screen sizes, and fails when a person would see something broken.
// node tools/walk/walk.mjs            all pages        node tools/walk/walk.mjs resumeya     only pages whose address has that word
// It never sends a form, never pays, never asks an AI, and blocks statistics so that our own visits are not counted.
import {chromium} from 'playwright';
import fs from 'node:fs';
const B = 'https://tampabizsolutions.com', W = 'https://wuevas.com', R = 'https://resumeya.com';
const tap = (sel, n = 0) => async (p) => p.locator(sel).nth(n).click({timeout: 8000});
const has = (re) => async (p) => { const t = await p.evaluate(() => document.body.innerText); if (!re.test(t)) throw new Error(`text not found: ${re}`); };
const solid = async (p) => { // the 3D picture really started and is not one flat colour
  await p.waitForSelector('.st.on', {timeout: 45000}); await p.waitForTimeout(2500);
  const shot = await p.locator('.st canvas').first().screenshot(); if (shot.length < 15000) throw new Error(`3D picture looks empty (${shot.length} bytes)`);
};
const PAGES = [
  {u: `${W}/`, must: [has(/Build it in 3D/), has(/Machine in 3D/)]}, {u: `${W}/es/`, must: [has(/Arma tu obra en 3D/), has(/Máquina en 3D/)]}, {u: `${W}/privacy.html`},
  {u: `${W}/demo/costo-claro/`, must: [has(/Tacos de bistec/)]}, {u: `${W}/demo/quoteflow/`, must: [has(/Recent quotes/)]},
  {u: `${W}/demo/catering/`, must: [has(/\$536/)]}, {u: `${W}/demo/construction/`, must: [has(/What jobs usually cost/)]},
  {u: `${W}/demo/construction/permits/?lang=en`, must: [solid, tap('button:has-text("Kitchen")'), has(/Depends on the job/)]},
  {u: `${W}/demo/construction/build/?lang=es`, must: [solid, async (p) => p.locator('input[type=checkbox]').first().check({force: true}), has(/\$4,600/)]},
  {u: `${W}/demo/fryer/?lang=en`, must: [solid, tap('#t2'), tap('#dr'), has(/Cooking|Back to 350/), tap('#t1'), tap('#nx'), has(/Lift the baskets/)]}, {u: `${W}/demo/fryer/?lang=es`, must: [solid, tap('[data-i="1"]'), has(/NFPA 96/)]},
  {u: `${B}/`, must: [has(/From \$399/)]}, {u: `${B}/es/`}, {u: `${B}/plato/`, must: [has(/\$2\.75/)]}, {u: `${B}/privacy/`}, {u: `${B}/demo/catering/?lang=es`},
  {u: `${B}/demo/construction/?lang=es`}, {u: `${B}/demo/construction/permits/?lang=es`, must: [solid]},
  {u: `${B}/demo/construction/build/?lang=en`, must: [solid, async (p) => p.locator('input[type=checkbox]').first().check({force: true}), has(/\$4,600/)]},
  {u: `${R}/`, must: [has(/\$19/)]}, {u: `${R}/en/`, must: [has(/\$19/)]}, {u: `${R}/app/?tier=standard`, must: [has(/Cuéntanos sobre tu experiencia/)]}, {u: `${R}/en/app/?tier=standard`},
  {u: `${R}/support.html`}, {u: `${R}/en/support.html`}, {u: `${R}/terms.html`}, {u: `${R}/privacy.html`}, {u: `${R}/guia/resume-en-ingles/`},
  {u: 'https://charliesbakerybistro.com/', must: [has(/Platos/)]}, {u: 'https://charliesbakerybistro.com/menu'}, {u: 'https://mrbudzlawncare.com/', must: [has(/Free Estimate/)]},
];
const SIZES = [[390, 844], [820, 1180], [1100, 850], [1440, 900]];
const QUIET = /google-analytics|googletagmanager|cloudflareinsights|facebook|doubleclick|clarity\.ms|\/beacon/;
const KNOWN = JSON.parse(fs.readFileSync(new URL('./known.json', import.meta.url), 'utf8')); // {"text in the finding": "why it may stay, until which date"}
// What a person would call broken, read from the page itself.
const look = () => {
  const out = [], vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 3 && r.height > 3 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .05; };
  const name = (e) => `<${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : ''}>`;
  for (const i of document.images) if (vis(i) && i.complete && !i.naturalWidth) out.push(`picture does not load: ${i.currentSrc || i.src}`);
  for (const e of document.querySelectorAll('a,button')) {
    if (!vis(e) || e.closest('[aria-hidden=true]')) continue;
    const own = getComputedStyle(e);
    const painted = e.innerText.trim() || [...e.querySelectorAll('img,svg,canvas,picture,i,span')].some((c) => { const r = c.getBoundingClientRect(); return r.width > 3 && r.height >= 1 && getComputedStyle(c).display !== 'none' && getComputedStyle(c).visibility !== 'hidden' && (c.tagName !== 'SPAN' && c.tagName !== 'I' || getComputedStyle(c).backgroundImage !== 'none' || getComputedStyle(c).backgroundColor !== 'rgba(0, 0, 0, 0)' || getComputedStyle(c, '::before').content !== 'none'); })
      || own.backgroundImage !== 'none' || getComputedStyle(e, '::before').content !== 'none' || getComputedStyle(e, '::after').content !== 'none';
    const r = e.getBoundingClientRect();
    const dot = r.width < 18 && r.height < 18 && e.getAttribute('aria-label'); // the small dots of a photo row
    if (!painted && !dot && r.width < 400 && (own.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(own.borderTopWidth) > 0)) out.push(`button with nothing in it: ${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  const over = document.documentElement.scrollWidth - innerWidth; if (over > 2) out.push(`page moves sideways by ${over} px`);
  if (/undefined|\[object Object\]|NaN|\{\{/.test(document.body.innerText)) out.push('code showing in the text');
  if (document.body.innerText.trim().length < 80) out.push('page is almost empty');
  return [...new Set(out)];
};
const only = process.argv[2] || '';
const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']});
const bad = [], noted = []; let n = 0; fs.mkdirSync('walk-out', {recursive: true});
async function visit(pg, [w, h], again) {
  const c = await b.newContext({viewport: {width: w, height: h}, isMobile: w < 500, hasTouch: w < 500, userAgent: undefined}), p = await c.newPage(), f = [];
  await p.route(QUIET, (r) => r.abort());
  p.on('pageerror', (e) => f.push(`page error: ${String(e.message).slice(0, 140)}`));
  p.on('response', (r) => { if (r.status() >= 400 && !QUIET.test(r.url())) f.push(`${r.status()} ${r.url().slice(0, 140)}`); });
  try {
    await p.goto(pg.u, {waitUntil: 'load', timeout: 45000}); await p.waitForTimeout(1200);
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight * .8) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } scrollTo(0, 0); }); await p.waitForTimeout(600);
    f.push(...await p.evaluate(look));
    if (w === 390 || w === 1440) for (const m of pg.must || []) await m(p);
  } catch (e) { f.push(String(e.message).split('\n')[0].slice(0, 200)); }
  if (f.length && !again) { await c.close(); return visit(pg, [w, h], true); } // one more try: a slow network is not a broken page
  if (f.length) await p.screenshot({path: `walk-out/${pg.u.replace(/\W+/g, '_').slice(0, 70)}_${w}.jpg`, type: 'jpeg', quality: 60}).catch(() => {});
  await c.close(); return [...new Set(f)];
}
const jobs = PAGES.filter((x) => x.u.includes(only)).flatMap((pg) => SIZES.map((z) => [pg, z]));
await Promise.all([1, 2, 3, 4].map(async () => { for (let j; (j = jobs.shift());) {
  const [pg, z] = j; n++;
  for (const t of await visit(pg, z)) { const line = `${pg.u} at ${z[0]}: ${t}`, k = Object.keys(KNOWN).find((x) => line.includes(x)); (k ? noted : bad).push(k ? `${line} (known: ${KNOWN[k]})` : line); }
} }));
bad.sort(); noted.sort();
await b.close();
const text = [`WALK ${new Date().toISOString()}: ${n} visits, ${bad.length} broken, ${noted.length} known`, ...bad.map((x) => `BROKEN ${x}`), ...noted.map((x) => `KNOWN ${x}`)].join('\n');
console.log(text); fs.writeFileSync('walk-out/result.txt', text + '\n');
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '```\n' + text + '\n```\n');
process.exit(bad.length ? 1 : 0);
