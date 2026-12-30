# wuevas.com: python3 src/build.py writes index.html (English) and es/index.html (Spanish).
# Facts come from ops-state ceo/COMPANY.md and ceo/PRODUCTS.md. Demos are built in their own repos (see README.md).
import html, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
GA = """<script async src="https://www.googletagmanager.com/gtag/js?id=G-ED8XCH88J2"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-ED8XCH88J2');</script>"""

T = {
"en": dict(
  title="Wuevas | Software and websites you can open and try", desc="Web apps, websites and automation built by Jose Bonaguro in Tampa. Open each project and try it.",
  other="/es/", other_label="Español", nav=[("#projects", "Projects"), ("#about", "About"), ("#contact", "Contact")],
  h1="See what we build. Then try it yourself.",
  sub="Wuevas is Jose Bonaguro’s software studio in Tampa. We build web apps, websites and automation, in English and Spanish. Open any project below.",
  cta="See the projects", cta2="Email Jose",
  hero_alt="Costo Claro asking its owner about two prices, with ResumeYa open on a phone",
  h_products="Products", products=[
    dict(id="resumeya", name="ResumeYa", kind="Web app with payments", img="resumeya", lang="Spanish",
      text="A worker writes their experience in Spanish and gets a resume in English for US jobs. The preview is free; the download is paid.",
      built="Firebase, Stripe, Gemini", links=[("Try the free preview", "https://resumeya.com", True)], alt="ResumeYa home page: Spanish work history on the left becomes an English resume"),
    dict(id="costo-claro", name="Costo Claro", kind="Restaurant software", img="costo-claro", lang="Spanish",
      text="Shows a restaurant what every plate really costs. When a price looks wrong or a dish stops making money, it asks. A restaurant client pays for it today.",
      built="Cloudflare Pages, D1", links=[("Try the demo", "/demo/costo-claro/", True)], alt="Costo Claro comparing two prices for the same cheese and a dish that costs 57% of its price"),
    dict(id="quoteflow", name="QuoteFlow", kind="Quotes for cleaning companies", img="quoteflow", lang="English",
      text="Write the quote, email it, follow up, and mark it won or lost. The demo has everything except the real email.",
      built="React, Cloudflare Workers, Supabase", links=[("Try the demo", "/demo/quoteflow/", True)], alt="QuoteFlow with a cleaning quote open and three quotes in the list"),
  ],
  lang_label="Language", built_label="Built with",
  h_sites="Client websites", sites=[
    dict(name="Charlie’s Café & Bistro", text="Restaurant with two locations in Ecuador. Menu for each location and table requests by WhatsApp.", img="charlies", url="https://charliesbakerybistro.com", alt="Charlie’s home page with pancakes and bacon"),
    dict(name="Mr. Bud’z Lawn Care", text="Lawn care in Tampa. Before and after photos, and a form for a free estimate.", img="mr-budz", url="https://mrbudzlawncare.com", alt="Mr. Bud’z home page with a mower on a Tampa lawn"),
  ], visit="Visit the site",
  h_fix="We also fix websites you already have", fix="This was our own home page until December 30, 2026. It listed 15 services and showed a dashboard that didn’t exist. Nobody could tell what we had made.",
  before="Before", after="After", before_alt="The old Wuevas home page: dark blue, a large slogan and an invented dashboard", after_alt="The new Wuevas home page: real products on screen and a button to open them",
  h_did="What we changed", did=["Real products replaced the slogans, and visitors can open them.", "One clear button replaced five competing ones.", "Text went from general claims to things you can check.", "It now works in English and Spanish."],
  fix_cta="Send us your website", fix_note="We look at it and tell you what we would change first.", fix_subject="Look at my website",
  h_behind="After launch, we keep watching", behind="Our server checks the products and sites we run through the day, and tests the ResumeYa checkout every morning. When something breaks, it alerts us.",
  h_about="Who builds this", about=["I’m Jose Bonaguro. I have spent about ten years running restaurant operations, and I taught myself to write software.",
    "I plan, build and run what you see on this page. I work in English and Spanish, and I answer every message myself."],
  h_contact="Tell me what you need", contact="Write a few lines: what it is for, who will use it, and by when. I read every one.", mail="Email Jose",
  foot="© 2026 Wuevas. Tampa, Florida.", foot_local="Websites for local businesses", foot_priv="Privacy", foot_grant="Supported by ElevenLabs Grants", subject="A project for Wuevas"),
"es": dict(
  title="Wuevas | Software y sitios web que puedes abrir y probar", desc="Aplicaciones web, sitios y automatización hechos por Jose Bonaguro en Tampa. Abre cada proyecto y pruébalo.",
  other="/", other_label="English", nav=[("#projects", "Proyectos"), ("#about", "Quién soy"), ("#contact", "Contacto")],
  h1="Mira lo que hacemos. Después, pruébalo.",
  sub="Wuevas es el estudio de software de Jose Bonaguro en Tampa. Hacemos aplicaciones web, sitios y automatización, en español y en inglés. Abre cualquier proyecto.",
  cta="Ver los proyectos", cta2="Escribir a Jose",
  hero_alt="Costo Claro le pregunta al dueño por dos precios, y ResumeYa abierto en un teléfono",
  h_products="Productos", products=[
    dict(id="resumeya", name="ResumeYa", kind="Aplicación web con pagos", img="resumeya", lang="Español",
      text="Una persona cuenta su experiencia en español y recibe un resume en inglés para trabajos en Estados Unidos. La vista previa es gratis; la descarga se paga.",
      built="Firebase, Stripe, Gemini", links=[("Probar la vista previa gratis", "https://resumeya.com", True)], alt="Página de ResumeYa: la experiencia en español se convierte en un resume en inglés"),
    dict(id="costo-claro", name="Costo Claro", kind="Software para restaurantes", img="costo-claro", lang="Español",
      text="Le muestra a un restaurante cuánto cuesta de verdad cada plato. Si un precio se ve raro o un plato deja de dejar ganancia, pregunta. Un restaurante cliente ya paga por él.",
      built="Cloudflare Pages, D1", links=[("Probar el demo", "/demo/costo-claro/", True)], alt="Costo Claro compara dos precios del mismo queso y un plato que cuesta el 57% de su precio"),
    dict(id="quoteflow", name="QuoteFlow", kind="Cotizaciones para empresas de limpieza", img="quoteflow", lang="Inglés",
      text="Escribe la cotización, envíala por correo, da seguimiento y marca si la ganaste. El demo hace todo menos enviar el correo de verdad.",
      built="React, Cloudflare Workers, Supabase", links=[("Probar el demo", "/demo/quoteflow/", True)], alt="QuoteFlow con una cotización de limpieza abierta y tres en la lista"),
  ],
  lang_label="Idioma", built_label="Hecho con",
  h_sites="Sitios de clientes", sites=[
    dict(name="Charlie’s Café & Bistro", text="Restaurante con dos locales en Ecuador. Menú de cada local y reservas por WhatsApp.", img="charlies", url="https://charliesbakerybistro.com", alt="Página de Charlie’s con pancakes y tocino"),
    dict(name="Mr. Bud’z Lawn Care", text="Cuidado de césped en Tampa. Fotos de antes y después, y un formulario para pedir un estimado gratis.", img="mr-budz", url="https://mrbudzlawncare.com", alt="Página de Mr. Bud’z con una podadora en un jardín de Tampa"),
  ], visit="Ver el sitio",
  h_fix="También arreglamos el sitio que ya tienes", fix="Esta fue nuestra propia página hasta el 30 de diciembre de 2026. Tenía 15 servicios en una lista y un panel que no existía. Nadie podía saber qué habíamos hecho.",
  before="Antes", after="Después", before_alt="La página anterior de Wuevas: azul oscuro, un eslogan grande y un panel inventado", after_alt="La página nueva de Wuevas: productos reales en pantalla y un botón para abrirlos",
  h_did="Qué cambiamos", did=["Los eslóganes salieron y entraron productos reales que se pueden abrir.", "Un botón claro reemplazó a cinco que competían.", "El texto pasó de promesas generales a cosas que puedes comprobar.", "Ahora funciona en español y en inglés."],
  fix_cta="Mándanos tu página", fix_note="La revisamos y te decimos qué cambiaríamos primero.", fix_subject="Revisen mi página",
  h_behind="Después de publicar, seguimos pendientes", behind="Nuestro servidor revisa durante el día los productos y sitios que manejamos, y prueba el pago de ResumeYa cada mañana. Si algo falla, nos avisa.",
  h_about="Quién hace esto", about=["Soy Jose Bonaguro. Llevo unos diez años dirigiendo operaciones de restaurantes, y aprendí a programar por mi cuenta.",
    "Yo planeo, construyo y mantengo lo que ves en esta página. Trabajo en español y en inglés, y contesto cada mensaje yo mismo."],
  h_contact="Cuéntame qué necesitas", contact="Escribe unas líneas: para qué es, quién lo va a usar y para cuándo. Leo todos los mensajes.", mail="Escribir a Jose",
  foot="© 2026 Wuevas. Tampa, Florida.", foot_local="Sitios para negocios locales", foot_priv="Privacidad (en inglés)", foot_grant="Con el apoyo de ElevenLabs Grants", subject="Un proyecto para Wuevas"),
}

CSS = """
@font-face{font-family:Bitter;src:url(/fonts/bitter.woff2) format("woff2");font-weight:400 800;font-display:swap}
@font-face{font-family:"DM Sans";src:url(/fonts/dmsans.woff2) format("woff2");font-weight:400 700;font-display:swap}
:root{--ink:#1f2620;--muted:#56605a;--paper:#f7f1e6;--cream:#fffaf2;--line:#d9cfbf;--chile:#a93a1c;--chile2:#8c2f16;--forest:#24402f}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;scroll-behavior:smooth;scroll-padding-top:16px}
body{margin:0;background:var(--paper);color:var(--ink);font:18px/1.55 "DM Sans",sans-serif}
a{color:inherit;text-underline-offset:4px}img{display:block;width:100%;height:auto}
.wrap{max-width:2200px;margin:0 auto;padding:0 clamp(20px,4vw,96px)}
header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0 24px;min-height:72px}
.logo{display:inline-flex;align-items:center;min-height:48px;font:800 26px/1 Bitter,serif;text-decoration:none}
nav{display:flex;gap:0 24px}nav a{display:inline-flex;align-items:center;min-height:48px;font-weight:500;color:var(--muted)}
nav a.sec{display:none}
h1,h2,h3{font-family:Bitter,serif;letter-spacing:-.015em;margin:0;text-wrap:balance}
h1{font-weight:800;font-size:40px;line-height:1.1}h2{font-weight:800;font-size:32px;line-height:1.15}h3{font-weight:700;font-size:26px;line-height:1.2}
p{margin:0;text-wrap:pretty}
.hero{display:grid;gap:40px;padding:16px 0 72px}
.sub{font-size:19px;color:var(--muted);margin:16px 0 24px}
.act{display:flex;flex-wrap:wrap;align-items:center;gap:12px 28px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:56px;padding:0 28px;border-radius:10px;background:var(--chile);color:var(--cream);font-weight:700;text-decoration:none}
.btn:hover{background:var(--chile2)}.txt{display:inline-flex;align-items:center;min-height:48px;font-weight:700}
a:focus-visible{outline:3px solid currentColor;outline-offset:3px;border-radius:4px}.btn:focus-visible{outline-color:var(--ink)}
.stage{position:relative;padding:0 0 32px}
.screen{border:1px solid var(--line);border-radius:10px;overflow:hidden;background:#fff;box-shadow:0 18px 40px rgba(31,38,32,.14)}
.phone{position:absolute;right:8px;bottom:0;width:27%;border:5px solid var(--ink);border-radius:18px;overflow:hidden;box-shadow:0 14px 30px rgba(31,38,32,.28)}
.band{background:var(--forest);color:var(--cream);padding:72px 0}
.item{display:grid;gap:24px;padding-top:40px}.item+.item{margin-top:48px;border-top:1px solid rgba(255,250,242,.25);padding-top:48px}
.item .screen{border:0;box-shadow:0 18px 40px rgba(0,0,0,.28)}
.kind{font-size:16px;margin:6px 0 14px;opacity:.88}
dl{display:grid;grid-template-columns:auto 1fr;gap:4px 16px;margin:20px 0 24px;font-size:16px}dt{opacity:.8}dd{margin:0}
.sites{padding:72px 0}.pair{display:grid;gap:48px;margin-top:32px}.pair h3{margin:20px 0 6px;font-size:24px}.pair p{color:var(--muted)}
.duo{border-top:1px solid var(--line);padding:56px 0 72px;display:grid;gap:48px}.duo h2{font-size:28px;margin-bottom:14px}.duo p+p{margin-top:14px}

.fix{border-top:1px solid var(--line);padding:72px 0}.fix .intro{display:grid;gap:14px;margin-bottom:32px}.fix .intro p{color:var(--muted)}
.ba{display:grid;gap:24px}.ba figure{margin:0}.ba figcaption{font:700 20px/1.3 Bitter,serif;margin-bottom:10px}
.did{display:grid;gap:24px;margin-top:40px}.did h3{font-size:24px;margin-bottom:14px}.did ul{margin:0;padding:0;list-style:none;display:grid;gap:0}.did li{padding:12px 0;border-top:1px solid var(--line)}
.did .send p{color:var(--muted);margin-top:10px}
.contact{background:var(--cream);border-top:1px solid var(--line);padding:64px 0}.contact .wrap{display:grid;gap:20px}
.mail{font-weight:700;word-break:break-word;display:inline-flex;align-items:center;min-height:48px}
footer{padding:28px 0 36px;font-size:16px;background:var(--forest);color:var(--cream)}footer img{width:220px}footer .wrap{display:flex;flex-wrap:wrap;gap:0 28px;align-items:center}footer a,footer span{display:inline-flex;align-items:center;min-height:48px}
@media(min-width:720px){nav a.sec{display:inline-flex}.pair{grid-template-columns:1fr 1fr;gap:40px}}
@media(min-width:960px){
 body{font-size:clamp(18px,.55vw + 11.5px,24px)}.sub{font-size:1.1em}.kind,dl{font-size:.9em}
 .hero{grid-template-columns:5fr 8fr;gap:4vw;align-items:center;padding:24px 0 88px}h1{font-size:clamp(50px,4.4vw,96px)}h2{font-size:clamp(38px,2.9vw,64px)}h3{font-size:clamp(30px,2.2vw,46px)}
 .item{grid-template-columns:8fr 5fr;gap:4vw;align-items:center}.item:nth-of-type(even) .body{order:-1}.item:nth-of-type(even){grid-template-columns:5fr 8fr}
 .pair{gap:4vw}.pair h3,.did h3{font-size:1.4em}
 .fix .intro{grid-template-columns:1fr 1fr;gap:4vw;align-items:end}.ba{grid-template-columns:1fr 1fr;gap:4vw}
 .did{grid-template-columns:8fr 5fr;gap:4vw;align-items:start}.did ul{grid-template-columns:1fr 1fr;column-gap:3vw}
 .duo{grid-template-columns:1fr 1fr;gap:4vw}.duo h2{font-size:1.6em}
 .contact .wrap{grid-template-columns:1fr 1fr;gap:4vw;align-items:center}
}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
"""
e = html.escape
def pic(name, alt, eager=False, w=1600, h=1000, cls="screen"):
    return f'<div class="{cls}"><img src="/img/projects/{name}.webp" width="{w}" height="{h}" alt="{e(alt)}"{" fetchpriority=high" if eager else " loading=lazy"}></div>'

def page(code):
    t = T[code]; path = "/" if code == "en" else "/es/"
    mail = f'mailto:admin@wuevas.com?subject={t["subject"].replace(" ", "%20")}'
    fixmail = f'mailto:admin@wuevas.com?subject={t["fix_subject"].replace(" ", "%20")}'
    items = ""
    for p in t["products"]:
        links = "".join(f'<a class="{"btn" if main else "txt"}" href="{u}">{e(l)}</a>' for l, u, main in p["links"])
        items += f'''<article class="item" id="{p["id"]}">{pic(p["img"], p["alt"])}<div class="body"><h3>{e(p["name"])}</h3><p class="kind">{e(p["kind"])}</p><p class="lead">{e(p["text"])}</p>
<dl><dt>{e(t["lang_label"])}</dt><dd>{e(p["lang"])}</dd><dt>{e(t["built_label"])}</dt><dd>{e(p["built"])}</dd></dl><div class="act">{links}</div></div></article>\n'''
    sites = "".join(f'<article>{pic(s["img"], s["alt"])}<h3>{e(s["name"])}</h3><p>{e(s["text"])}</p><a class="txt" href="{s["url"]}">{e(t["visit"])}</a></article>' for s in t["sites"])
    nav = "".join(f'<a class="sec" href="{u}">{e(l)}</a>' for u, l in t["nav"])
    return f'''<!DOCTYPE html>
<html lang="{code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(t["title"])}</title><meta name="description" content="{e(t["desc"])}">
<link rel="canonical" href="https://wuevas.com{path}"><link rel="alternate" hreflang="en" href="https://wuevas.com/"><link rel="alternate" hreflang="es" href="https://wuevas.com/es/">
<meta property="og:type" content="website"><meta property="og:url" content="https://wuevas.com{path}"><meta property="og:title" content="{e(t["title"])}"><meta property="og:description" content="{e(t["desc"])}"><meta property="og:image" content="https://wuevas.com/img/projects/share.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/img/icon.svg" type="image/svg+xml"><link rel="preload" href="/fonts/bitter.woff2" as="font" type="font/woff2" crossorigin>
{GA}
<style>{CSS}</style></head>
<body><div class="wrap"><header><a class="logo" href="{path}">Wuevas</a><nav>{nav}<a href="{t["other"]}" lang="{"es" if code == "en" else "en"}">{t["other_label"]}</a></nav></header></div>
<main><div class="wrap"><section class="hero"><div><h1>{e(t["h1"])}</h1><p class="sub">{e(t["sub"])}</p><div class="act"><a class="btn" href="#projects">{e(t["cta"])}</a><a class="txt" href="{mail}">{e(t["cta2"])}</a></div></div>
<div class="stage">{pic("costo-claro", t["hero_alt"], True)}{pic("resumeya-phone", "", True, 390, 844, "phone")}</div></section></div>
<section class="band" id="projects"><div class="wrap"><h2>{e(t["h_products"])}</h2>
{items}</div></section>
<div class="wrap"><section class="sites"><h2>{e(t["h_sites"])}</h2><div class="pair">{sites}</div></section>
<section class="fix" id="fix"><div class="intro"><h2>{e(t["h_fix"])}</h2><p>{e(t["fix"])}</p></div>
<div class="ba"><figure><figcaption>{e(t["before"])}</figcaption>{pic("before-wuevas", t["before_alt"], w=1264, h=790)}</figure><figure><figcaption>{e(t["after"])}</figcaption>{pic("after-wuevas", t["after_alt"], w=1600, h=1000)}</figure></div>
<div class="did"><div><h3>{e(t["h_did"])}</h3><ul>{"".join(f"<li>{e(x)}</li>" for x in t["did"])}</ul></div><div class="send"><a class="btn" href="{fixmail}">{e(t["fix_cta"])}</a><p>{e(t["fix_note"])}</p></div></div></section>
<div class="duo"><section id="about"><h2>{e(t["h_about"])}</h2>{"".join(f"<p>{e(x)}</p>" for x in t["about"])}</section><section><h2>{e(t["h_behind"])}</h2><p>{e(t["behind"])}</p></section></div></div>
<section class="contact" id="contact"><div class="wrap"><div><h2>{e(t["h_contact"])}</h2></div><div><p>{e(t["contact"])}</p><div class="act" style="margin-top:20px"><a class="btn" href="{mail}">{e(t["mail"])}</a><a class="mail" href="{mail}">admin@wuevas.com</a></div></div></div></section></main>
<footer><div class="wrap"><span>{e(t["foot"])}</span><a href="https://tampabizsolutions.com/">{e(t["foot_local"])}</a><a href="/privacy.html">{e(t["foot_priv"])}</a><a href="https://elevenlabs.io/startup-grants"><img src="https://eleven-public-cdn.elevenlabs.io/payloadcms/cy7rxce8uki-IIElevenLabsGrants%201.webp" alt="{e(t["foot_grant"])}" loading="lazy"></a></div></footer>
</body></html>
'''
(ROOT / "es").mkdir(exist_ok=True)
(ROOT / "index.html").write_text(page("en")); (ROOT / "es/index.html").write_text(page("es"))
(ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://wuevas.com/</loc></url>\n  <url><loc>https://wuevas.com/es/</loc></url>\n</urlset>\n')
print("ok")
