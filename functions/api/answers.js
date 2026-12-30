// Saves what the owner changes: answers, numbers and price ranges. In this demo each browser has its own random key,
// so nobody sees or changes another visitor's answers. For a client, replace who() with the owner's sign-in.
const DAYS = 30, MAX_ROWS = 3000;
const FACTS = ["dep", "refund", "warranty", "visit", "start", "min", "tarp"], JOBS = ["kitchen", "bath", "deck", "roof", "add"];
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const num = v => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e7;
const txt = (v, n) => String(v ?? "").trim().slice(0, n);

async function who(request) {
  const k = request.headers.get("x-key") || "";
  if (!/^[a-f0-9]{32}$/.test(k)) return null;
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function clean(b) {
  const facts = {}, price = {};
  for (const k of FACTS) if (num(b?.facts?.[k])) facts[k] = b.facts[k];
  for (const j of JOBS) { const p = b?.price?.[j]; if (Array.isArray(p) && p.length === 2 && p.every(num)) price[j] = p; }
  const answers = (Array.isArray(b?.answers) ? b.answers : []).slice(0, 20).map(x => ({ q: txt(x?.q, 300), a: txt(x?.a, 400) })).filter(x => x.q && x.a);
  return { facts, price, answers };
}
export async function onRequest({ request, env }) {
  const from = request.headers.get("origin");
  if (from && new URL(from).host !== new URL(request.url).host) return json({ error: "origin" }, 403);
  if (!env.DB) return json({ error: "no-db" }, 503);
  const id = await who(request); if (!id) return json({ error: "key" }, 400);
  const old = Date.now() - DAYS * 864e5;
  try {
    if (request.method === "GET") {
      const r = await env.DB.prepare("SELECT data, at FROM saves WHERE id = ? AND at > ?").bind(id, old).first();
      return json(r ? { ...JSON.parse(r.data), at: r.at } : { empty: true });
    }
    if (request.method === "DELETE") { await env.DB.prepare("DELETE FROM saves WHERE id = ?").bind(id).run(); return json({ ok: true }); }
    if (request.method !== "PUT") return json({ error: "method" }, 405);
    const raw = await request.text(); if (raw.length > 30000) return json({ error: "size" }, 413);
    let b; try { b = JSON.parse(raw); } catch { return json({ error: "json" }, 400); }
    await env.DB.prepare("DELETE FROM saves WHERE at < ?").bind(old).run();
    const n = await env.DB.prepare("SELECT COUNT(*) AS n, SUM(id = ?) AS mine FROM saves").bind(id).first();
    if (n.n >= MAX_ROWS && !n.mine) return json({ error: "full" }, 507);
    const at = Date.now();
    await env.DB.prepare("INSERT INTO saves (id, data, at) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET data = ?2, at = ?3").bind(id, JSON.stringify(clean(b)), at).run();
    return json({ ok: true, at });
  } catch { return json({ error: "db" }, 502); }
}
