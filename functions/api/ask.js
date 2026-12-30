// Construction demo chat. The AI only sorts the question into topics from this list. It never writes the answer:
// the page answers with the owner's own text, so the chat cannot invent a price or a promise.
const T = {
  danger: "immediate danger: gas smell, sparks, fire, something collapsing now",
  price: "what a job costs, rough number, budget, estimate of the amount",
  time: "how long a job takes to do",
  refund: "refund, cancel the contract, change of mind, return materials, get the deposit back",
  deposit: "deposit, paying before the start, payment stages, payment methods (card, Venmo, Zelle, cash)",
  finance: "financing, loans, monthly payments, installments",
  warranty: "guarantee, something fails or is not done right after the work",
  license: "license, company's own insurance, certified, years in business",
  claim: "the CUSTOMER's home insurance paying for damage, adjuster",
  permit: "permits, city approval, inspections, HOA",
  area: "where the company works, whether it goes to a city",
  hours: "opening hours, open now, weekends",
  contact: "phone, email, WhatsApp, address, asking to be called or to talk to a person",
  estimate: "the free visit or written quote: is it free, booking it, someone coming to measure",
  start: "when the work can start, availability, how far booked out",
  materials: "materials and brands used, choosing or buying own materials",
  crew: "who does the work, employees, subcontractors",
  home: "living at home during the work, dust, noise, pets, kids, moving out",
  small: "small repairs, minimum job, handyman work inside a house",
  storm: "roof leak, water coming in, hurricane or tree damage, urgent repair",
  design: "design help, drawings, 3D, layout, architect",
  reviews: "reviews, references, photos of past work, talking to past customers",
  change: "final price going up, extra or hidden costs",
  lang: "whether they speak Spanish or English",
  bot: "asking if this chat is a robot or a person",
  svcs: "what services the company offers, or whether it does one of the five jobs",
  hi: "only a greeting", thanks: "only thanks or goodbye",
  none: "anything else: a service or product not among the five jobs (pools, fences, windows, solar, cars, landscaping, furniture) or a subject that is not this company"
};
const JOBS = ["kitchen", "bath", "deck", "roof", "add"];
const MODEL = "@cf/google/gemma-4-26b-a4b-it"; // 100 of 102 test questions right, 2026-12-30
const SYS = `You sort questions sent to the website of a remodeling company in Tampa, Florida. You never answer them.
The company does five jobs: kitchen, bath (bathroom), deck (or patio, porch, terraza), roof, add (room addition).
Reply with one line of JSON and nothing else:
{"lang":"en" or "es","topics":["id"],"job":"kitchen"|"bath"|"deck"|"roof"|"add"|null,"sqft":number or null}
topics: one id, or two if the message really asks two things, most important first. sqft: only if a size is given (12x16 = 192).
If the message asks about work or things outside the five jobs, topics is ["none"], even if it asks a price.
Ids:
${Object.entries(T).map(([k, v]) => `${k}: ${v}`).join("\n")}
Examples:
"how much for a 10x12 deck and how long" -> {"lang":"en","topics":["price","time"],"job":"deck","sqft":120}
"cuanto vale una cerca" -> {"lang":"es","topics":["none"],"job":null,"sqft":null}
"se cayo un arbol en mi techo" -> {"lang":"es","topics":["storm"],"job":"roof","sqft":null}
"si no me gusta me devuelven el dinero" -> {"lang":"es","topics":["refund"],"job":null,"sqft":null}
"do you do bathrooms" -> {"lang":"en","topics":["svcs"],"job":"bath","sqft":null}`;
// The owner's saved answers: finds the saved question that this message repeats, across English and Spanish.
const SAME = `A remodeling company saved some customer questions with their answers. A new message arrives, in English or Spanish.
Decide which saved question has the answer to the message. The language can differ: "piscina" and "alberca" mean pool, "cerca" means fence.
The subject must be the same thing. A different service, material or subject is not a match.
Reply with one line of JSON and nothing else: {"subject":"what the message is about, in English","n":number of the saved question, or null}
Examples, with saved 0: "Do you install solar panels?" and 1: "tienen descuento para veteranos":
"ponen paneles solares" -> {"subject":"solar panels","n":0}
"any discount for military" -> {"subject":"military discount","n":1}
"how much is a kitchen" -> {"subject":"kitchen price","n":null}
"do you install windows" -> {"subject":"windows","n":null}`;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function onRequestPost({ request, env }) {
  const from = request.headers.get("origin");
  if (from && new URL(from).host !== new URL(request.url).host) return json({ error: "origin" }, 403);
  let b; try { b = await request.json(); } catch { return json({ error: "json" }, 400); }
  const q = String(b?.q || "").replace(/\s+/g, " ").trim().slice(0, 300), last = JOBS.includes(b?.job) ? b.job : null;
  const saved = (Array.isArray(b?.saved) ? b.saved : []).slice(0, 20).map(s => String(s).replace(/\s+/g, " ").slice(0, 160));
  if (!q) return json({ error: "empty" }, 400);
  if (!env.AI) return json({ error: "no-ai" }, 503);
  try {
    const once = async (system, user) => {
      const r = await env.AI.run(MODEL, { messages: [{ role: "system", content: system }, { role: "user", content: user }], max_tokens: 90, temperature: 0, chat_template_kwargs: { enable_thinking: false } });
      const text = typeof r?.response === "string" ? r.response : r?.response ? JSON.stringify(r.response) : r?.choices?.[0]?.message?.content || (r?.output || []).flatMap(o => o.content || []).map(c => c.text || "").join("") || "";
      return JSON.parse(text.replace(/<think>[\s\S]*?<\/think>/g, "").match(/\{[\s\S]*\}/)[0]);
    };
    // A call fails now and then (busy model). One more try fixes it.
    const ask = (system, user) => once(system, user).catch(() => new Promise(r => setTimeout(r, 250)).then(() => once(system, user)));
    const [o, same] = await Promise.all([
      ask(SYS, `${last ? `(The last job they asked about: ${last}. Use it only if this message continues it.)\n` : ""}Message: ${JSON.stringify(q)}`),
      saved.length ? ask(SAME, `Saved questions:\n${saved.map((s, i) => `${i}: ${JSON.stringify(s)}`).join("\n")}\nMessage: ${JSON.stringify(q)}`).catch(() => null) : null
    ]);

    const topics = (Array.isArray(o.topics) ? o.topics : [o.topics]).filter(t => Object.hasOwn(T, t)).slice(0, 2), sq = Number(o.sqft);
    // A price or time question about one of the five jobs keeps the owner's price list; anything else prefers his saved answer.
    const priced = JOBS.includes(o.job) && topics.some(t => t === "price" || t === "time");
    const n = !priced && Number.isInteger(same?.n) && same.n >= 0 && same.n < saved.length ? same.n : null;
    return json({ saved: n, lang: o.lang === "es" ? "es" : "en", topics: topics.length ? topics : ["none"], job: JOBS.includes(o.job) ? o.job : null, sqft: sq > 0 && sq < 20000 ? Math.round(sq) : null });
  } catch (e) { return json({ error: "ai" }, 502); }
}
