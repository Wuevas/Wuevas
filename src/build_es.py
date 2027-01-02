#!/usr/bin/env python3
"""index.html (English, designed by Codex) is the source. This writes es/index.html. It stops if any English text was changed or left behind."""
import pathlib, re, sys
R = pathlib.Path(__file__).resolve().parent.parent; s = (R / "index.html").read_text()
T = [
 ('      font-size: min(8.45vw, 235px);', '      font-size: min(7.3vw, 203px);'), ('        font-size: min(16vw, 105px);', '        font-size: min(13.8vw, 91px);'), # the Spanish headline is longer
 ('<html lang="en">', '<html lang="es">'), ('<link rel="canonical" href="https://wuevas.com/">', '<link rel="canonical" href="https://wuevas.com/es/">'), ('property="og:url" content="https://wuevas.com/"', 'property="og:url" content="https://wuevas.com/es/"'),
 ('Wuevas — Software by Jose Bonaguro', 'Wuevas — Software de Jose Bonaguro'),
 ('Software by Jose Bonaguro, a self-taught developer in Tampa. Try Costo Claro, ResumeYa and QuoteFlow.', 'Software de Jose Bonaguro, desarrollador autodidacta en Tampa. Prueba Costo Claro, ResumeYa y QuoteFlow.'),
 ('Skip to products', 'Ir a los productos'), ('aria-label="Wuevas home"', 'aria-label="Wuevas, inicio"'), ('aria-label="Main navigation"', 'aria-label="Menú principal"'),
 ('<a href="#work">Work</a>', '<a href="#work">Trabajo</a>'), ('<a href="#about">About</a>', '<a href="#about">Quién soy</a>'),
 ('<a href="/es/" class="language" lang="es" hreflang="es">', '<a href="/" class="language" lang="en" hreflang="en">'), ('          Español\n', '          English\n'), ('<a href="/es/" lang="es" hreflang="es">Español</a>', '<a href="/" lang="en" hreflang="en">English</a>'),
 ('<span>Software for</span>', '<span>Software para</span>'), ('<span>real work<', '<span>trabajar<'),
 ('I’m a self-taught developer building tools for restaurant teams, job seekers and cleaning companies.', 'Aprendí a programar por mi cuenta y hago herramientas para restaurantes, personas que buscan trabajo y empresas de limpieza.'),
 ('aria-label="Try a product"', 'aria-label="Prueba un producto"'), ('              Try one\n', '              Prueba uno\n'),
 ('>Restaurant costs<', '>Costos de restaurante<'), ('>Resumes in English<', '>Resumes en inglés<'), ('>Cleaning quotes<', '>Cotizaciones de limpieza<'),
 ('aria-label="Previous product"', 'aria-label="Producto anterior"'), ('aria-label="Next product"', 'aria-label="Producto siguiente"'),
 ('aria-label="Open Costo Claro demo"', 'aria-label="Abrir el demo de Costo Claro"'), ('>Open demo<', '>Abrir demo<'), ("button: 'Open demo'", "button: 'Abrir demo'"), ("button: 'Open app'", "button: 'Abrir'"),
 ("'Open Costo Claro demo'", "'Abrir el demo de Costo Claro'"), ("'Open ResumeYa'", "'Abrir ResumeYa'"), ("'Open QuoteFlow demo'", "'Abrir el demo de QuoteFlow'"),
 ('id="work-title">Products<', 'id="work-title">Productos<'), ('Our server checks the products we run throughout the day and tests the ResumeYa checkout every morning.', 'Nuestro servidor revisa los productos durante el día y prueba el pago de ResumeYa cada mañana.'),
 ('What does each plate really cost? Costo Claro shows restaurants the numbers and asks when a price looks wrong. It’s in Spanish, and a restaurant client pays to use it.', '¿Cuánto cuesta de verdad cada plato? Costo Claro le muestra los números al restaurante y pregunta cuando un precio se ve raro. Está en español, y un restaurante cliente paga por usarlo.'),

 ('Say what you did at work, in Spanish or in English, and get a clean resume in English for US jobs. Preview it for free. Pay when you download it.', 'Cuenta lo que hacías en tu trabajo, en español o en inglés, y recibe un resume en inglés para trabajos en Estados Unidos. La vista previa es gratis. Pagas cuando lo descargas.'),


 ('A place for cleaning companies to write a quote, email it to a customer, follow up and mark it won.', 'Las empresas de limpieza escriben la cotización, la envían por correo, dan seguimiento y marcan si la ganaron. Está en inglés.'),

 ('id="client-title">Client work<', 'id="client-title">Clientes<'), ('aria-label="Client work"', 'aria-label="Clientes"'), ('aria-label="Products"', 'aria-label="Productos"'),
 ('                Try the demo\n', '                Probar el demo\n'), ('                Open the app\n', '                Abrir la app\n'), ('                Visit the site\n', '                Ver la página\n'),
 ('aria-label="Try the demo: ', 'aria-label="Probar el demo: '), ('aria-label="Open the app: ', 'aria-label="Abrir la app: '), ('aria-label="Visit the site: ', 'aria-label="Ver la página: '),
 ('#construction">Construction company <', '#construction">Empresa de construcción <'), ('id="construction-title">Construction company<', 'id="construction-title">Empresa de construcción<'), (': Construction company"', ': Empresa de construcción"'), ('href="/demo/construction/"', 'href="/demo/construction/?lang=es"'),
 ('Tap a part of the house for its price, or ask the chat in English or Spanish. It answers only from the owner’s rules and passes on what it doesn’t know. The business is invented.', 'Toca una parte de la casa para ver el precio, o pregúntale al chat en español o en inglés. Contesta solo con las reglas del dueño y le pasa lo que no sabe. El negocio es inventado.'),
 ('#permit-house">Permit house in 3D <', '#permit-house">Casa de permisos en 3D <'), ('id="permit-house-title">Permit house in 3D<', 'id="permit-house-title">Casa de permisos en 3D<'), (': Permit house in 3D"', ': Casa de permisos en 3D"'), ('href="/demo/construction/permits/"', 'href="/demo/construction/permits/?lang=es"'), ('>Example page<', '>Página de ejemplo<'),
 ('Tap the deck, the roof or the kitchen of a 3D house to see if the City of Tampa asks for a permit, and which papers to send. Each answer links to the city’s own page.', 'Toca la terraza, el techo o la cocina de una casa en 3D y mira si la ciudad de Tampa pide permiso y qué papeles hay que enviar. Cada respuesta lleva a la página de la ciudad.'),
 ('#build-3d">Build it in 3D <', '#build-3d">Arma tu obra en 3D <'), ('id="build-3d-title">Build it in 3D<', 'id="build-3d-title">Arma tu obra en 3D<'), (': Build it in 3D"', ': Arma tu obra en 3D"'), ('href="/demo/construction/build/"', 'href="/demo/construction/build/?lang=es"'),
 ('Add a deck, a new kitchen or a roof to a 3D house, pick the colors and watch the price change. The builder gets the name, the picture and the price the customer saw. The business is invented.', 'Agrega una terraza, una cocina o un techo a una casa en 3D, escoge los colores y mira cómo cambia el precio. El constructor recibe el nombre, la imagen y el precio que vio el cliente. El negocio es inventado.'),
 ('#fryer">Machine in 3D <', '#fryer">Máquina en 3D <'), ('id="fryer-title">Machine in 3D<', 'id="fryer-title">Máquina en 3D<'), (': Machine in 3D"', ': Máquina en 3D"'), ('href="/demo/fryer/"', 'href="/demo/fryer/?lang=es"'),
 ('Take a fryer apart, ask it if it fits in your kitchen, or drop the fries and watch the oil cool down. The same page teaches the crew to filter the oil. The machine is invented.', 'Desarma una freidora, pregúntale si cabe en tu cocina, o echa las papas y mira cómo baja la temperatura del aceite. La misma página le enseña al equipo a filtrar el aceite. La máquina es inventada.'),
 ('#catering">Catering orders <', '#catering">Pedidos de catering <'), ('id="catering-title">Catering orders<', 'id="catering-title">Pedidos de catering<'), (': Catering orders"', ': Pedidos de catering"'), ('>Example website<', '>Página de ejemplo<'), ('href="/demo/catering/"', 'href="/demo/catering/?lang=es"'),
 ('Pick the food, the guests and the day. Then open the owner’s screen, where the order becomes a prep list for the kitchen. The business is invented.', 'Escoge la comida, las personas y el día. Después abre la pantalla del dueño, donde el pedido se convierte en la lista de la cocina. El negocio es inventado.'),
 ('>Two locations in Ecuador<', '>Dos locales en Ecuador<'), ('A Spanish-language website for a café and bistro. Guests can look through the menu and reserve a table.', 'Página en español para un café y bistró. Los clientes ven el menú y reservan una mesa.'),
 ('A website for a Tampa lawn care company. Homeowners can see the services and request an estimate.', 'Página para una empresa de cuidado de césped en Tampa. Los clientes ven los servicios y piden un presupuesto.'),
 ('aria-label="Jose Bonaguro’s initials"', 'aria-label="Iniciales de Jose Bonaguro"'), ('>About me<', '>Quién soy<'),
 ('I’ve spent about ten years running restaurants. I taught myself to write software, and now I build tools for the problems I know from work.', 'Llevo unos diez años dirigiendo restaurantes. Aprendí a programar por mi cuenta, y ahora hago herramientas para los problemas que conozco del trabajo.'),
 ('>Restaurants</dt>', '>Restaurantes</dt>'), ('General manager, operations manager and trainer for new openings', 'Gerente general, gerente de operaciones y entrenador para aperturas de locales nuevos'), ('>Built</dt>', '>Hecho</dt>'), ('3 products and 2 client websites', '3 productos y 2 páginas para clientes'),
 ('>I also run</dt>', '>También manejo</dt>'), ('The payments, servers, automations and AI behind them', 'Los pagos, los servidores, las automatizaciones y la IA que usan'), ('>Languages</dt>', '>Idiomas</dt>'), ('<dd>English and Spanish</dd>', '<dd>Español e inglés</dd>'),
 ('aria-label="Wuevas, back to top"', 'aria-label="Wuevas, volver arriba"'), ('aria-label="Footer"', 'aria-label="Pie de página"'), ('<a href="/privacy.html">Privacy</a>', '<a href="/privacy.html">Privacidad (en inglés)</a>'), ('alt="Supported by ElevenLabs Grants"', 'alt="Con el apoyo de ElevenLabs Grants"'),
]
for a, b in T:
    if a not in s: sys.exit(f"index.html changed, this text is gone: {a[:80]}")
    s = s.replace(a, b)
(R / "es").mkdir(exist_ok=True); (R / "es/index.html").write_text(s); print("es/index.html written,", len(T), "texts")
