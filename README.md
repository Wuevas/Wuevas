# wuevas.com

Static site on Cloudflare Pages. `main` goes live by itself; every other branch gets a private preview address.

- Page text and layout: `src/build.py`. Run `python3 src/build.py` to write `index.html` and `es/index.html`. Do not edit those two by hand.
- `demo/quoteflow/`: built in Wuevas/quoteflow with `npm run build:demo` (folder `web`); `demo.html` is renamed `index.html`.
- `demo/costo-claro/`: built in Wuevas/recipe-cost-calculator with `node demo/build.mjs <folder>`.
- Both demos use invented data, run only in the visitor's tab and call no server.
