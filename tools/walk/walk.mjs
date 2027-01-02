// The walker: opens every public page we run like a visitor does, at four screen sizes, and fails when a person would see something broken.
// node tools/walk/walk.mjs            all pages        node tools/walk/walk.mjs resumeya     only pages whose address has that word
// It never sends a form, never pays, never asks an AI, and blocks statistics so that our own visits are not counted.
import {chromium} from 'playwright';
import fs from 'node:fs';
import {look} from './look.mjs';
const B = 'https://tampabizsolutions.com', W = 'https://wuevas.com', R = 'https://resumeya.com';
const tap = (sel, n = 0) => async (p) => p.locator(sel).nth(n).click({timeout: 8000});
const has = (re) => async (p) => { const t = await p.evaluate(() => document.body.innerText); if (!re.test(t)) throw new Error(`text not found: ${re}`); };
const solid = async (p) => { // the 3D picture really started and is not one flat colour
  await p.waitForSelector('.st.on', {timeout: 45000}); await p.waitForTimeout(2500);
  const shot = await p.locator('.st canvas').first().screenshot(); if (shot.length < 15000) throw new Error(`3D picture looks empty (${shot.length} bytes)`);
};
const photo = async (p) => { // the finished picture is there, then the live 3D starts when asked
  await p.waitForSelector('#photo img.in', {timeout: 20000}); const ok = await p.evaluate(() => document.querySelector('#photo img.in').naturalWidth); if (ok < 900) throw new Error(`picture too small (${ok})`);
};
const turn = async (p) => { await p.locator('#hint').click({timeout: 8000}); await p.waitForSelector('.live #live canvas', {timeout: 45000}); await p.waitForTimeout(2500); const shot = await p.locator('#live canvas').screenshot(); if (shot.length < 15000) throw new Error(`3D picture looks empty (${shot.length} bytes)`); };
const parts = async (p) => { // apart: every part has a name, the chosen one stays and the rest goes pale
  await p.locator('#apart').click({timeout: 8000}); await p.waitForFunction(() => document.querySelector('#photo img.in')?.src.includes('/apart')); await p.waitForTimeout(900);
  const n = await p.locator('#over .tag').count(), want = innerWidthOf(p) < 600 ? 7 : 11; if (n < want) throw new Error(`names on the parts: ${n} of ${want}`);
  await p.locator('#over .tag').first().click({timeout: 8000}); await p.waitForFunction(() => { const i = document.querySelector('#cuts img.in'); return i && i.naturalWidth > 20 && +getComputedStyle(document.querySelector('#photo')).opacity < .5; }, null, {timeout: 15000});
};
const innerWidthOf = (p) => p.viewportSize().width;
const PAGES = [
  {u: `${W}/`, must: [has(/Build it in 3D/), has(/Machine in 3D/)]}, {u: `${W}/es/`, must: [has(/Arma tu obra en 3D/), has(/Máquina en 3D/)]}, {u: `${W}/privacy.html`},
  {u: `${W}/demo/costo-claro/`, must: [has(/Tacos de bistec/)]}, {u: `${W}/demo/quoteflow/`, must: [has(/Recent quotes/)]},
  {u: `${W}/demo/catering/`, must: [has(/\$536/)]}, {u: `${W}/demo/construction/`, must: [has(/What jobs usually cost/)]},
  {u: `${W}/demo/construction/permits/?lang=en`, must: [solid, tap('button:has-text("Kitchen")'), has(/Depends on the job/)]},
  {u: `${W}/demo/construction/build/?lang=es`, must: [solid, async (p) => p.locator('input[type=checkbox]').first().check({force: true}), has(/\$4,600/)]},
  {u: `${W}/demo/fryer/?lang=en`, must: [photo, tap('#t2'), tap('#dr'), has(/Cooking|Back to 350/), photo, tap('#t1'), tap('#nx'), has(/Lift the baskets/), photo, parts, has(/Washed every day/), turn]}, {u: `${W}/demo/fryer/?lang=es`, must: [photo, tap('[data-i="1"]'), has(/NFPA 96/)]},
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
