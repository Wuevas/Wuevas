# wuevas.com

Static site on Cloudflare Pages. `main` goes live by itself; every other branch gets a private preview address.

- `index.html`: the English page, designed by Codex (see `DESIGN.md`). Edit it by hand.
- `es/index.html`: made by `python3 src/build_es.py`. Run it after every change to the English page; it stops if a text has no Spanish.
- `demo/quoteflow/`: built in Wuevas/quoteflow with `npm run build:demo` (folder `web`); `demo.html` is renamed `index.html`.
- `demo/costo-claro/`: built in Wuevas/recipe-cost-calculator with `node demo/build.mjs <folder>`.
- Both demos use invented data, run only in the visitor's tab and call no server.
