const app = document.querySelector("#app");
const categoryNav = document.querySelector("[data-category-nav]");
const toast = document.querySelector("[data-toast]");
const RECIPE_PAGE_SIZE = 20;
const INGREDIENT_PAGE_SIZE = 20;

// One switch (BRAND_PROFILE, set server-side) decides the wording; the default is the live text.
const isRecetario = document.documentElement.dataset.brand === "recetario";
function appName() {
  return document.documentElement.dataset.appName || "Costo Claro";
}

const state = {
  categories: [],
  category: "bakery",
  view: "recipes",
  recipes: [],
  recipePage: 1,
  recipePagination: { total: 0, limit: RECIPE_PAGE_SIZE, offset: 0, page: 1, page_count: 0 },
  recipeSummary: { recipe_count: 0, unresolved_count: 0 },
  ingredients: [],
  ingredientPage: 1,
  ingredientPagination: { total: 0, limit: INGREDIENT_PAGE_SIZE, offset: 0, page: 1, page_count: 0 },
  recipe: null,
  categoryIngredients: [],
  query: "",
  loading: true,
  error: null,
  toastTimer: null,
  searchTimer: null,
  searchSequence: 0,
  ingredientDraft: null,
  reviews: { groups: [], reviewed: [], by_recipe: {} },
  reviewsLoaded: false,
  radar: null,
  undoTimer: null,
  support: { enabled: false, copy: null },
};

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function icon(name) {
  const icons = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg>',
    alert: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 3 20h18L12 4Z"/><path d="M12 9v5m0 3v.1"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
    duplicate: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="11" height="11" rx="1"/><path d="M16 8V5H5v11h3"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6 4 4M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z"/></svg>',
  };
  return icons[name] || "";
}

const CANONICAL_UNITS = [
  ["g", "g — Gramos"],
  ["ml", "ml — Mililitros"],
  ["u", "u — Unidades"],
  ["lb", "lb — Libras"],
  ["oz", "oz — Onzas"],
  ["L", "L — Litros"],
];

function unitOptions(currentUnit) {
  const current = String(currentUnit ?? "");
  const isCanonical = CANONICAL_UNITS.some(([value]) => value === current);
  return [
    `<option value=""${current ? "" : " selected"}>Sin unidad</option>`,
    ...(!current || isCanonical ? [] : [`<option value="${escapeHTML(current)}" selected>${escapeHTML(current)} — Valor actual</option>`]),
    ...CANONICAL_UNITS.map(([value, label]) => `<option value="${value}"${current === value ? " selected" : ""}>${label}</option>`),
  ].join("");
}

function formatMoney(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return new Intl.NumberFormat("es-EC", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function formatNumber(value, digits = 2) {
  return new Intl.NumberFormat("es-EC", {
    maximumFractionDigits: digits,
  }).format(Number(value) || 0);
}

function ingredientPackageLabel(ingredient) {
  if (ingredient.size !== null && ingredient.size !== undefined && ingredient.size !== "") {
    return `${formatNumber(ingredient.size)} ${ingredient.unit || "Sin unidad"}`;
  }
  return ingredient.presentation || "Sin tamaño";
}

function pricingPreviewValues({ costoUnitario, pvp, pvpMultiplier, posMultiplier, posManual }) {
  const multiplierPos = pvp === null || posMultiplier === null ? null : pvp * posMultiplier;
  return {
    pvp: pvpMultiplier === null
      ? "En blanco: esta receta no calcula PVP."
      : `PVP = costo unitario × ${formatNumber(pvpMultiplier, 6)} = ${formatMoney(pvp)}`,
    pos_multiplier: posMultiplier === null
      ? "En blanco: no se calcula POS por multiplicador."
      : `POS = PVP × ${formatNumber(posMultiplier, 6)} = ${formatMoney(multiplierPos)}${posManual === null ? "" : " · El POS manual tiene prioridad."}`,
    pos_manual: posManual === null
      ? "En blanco: se usa el multiplicador POS si aplica."
      : `POS = valor manual = ${formatMoney(posManual)} · Tiene prioridad sobre el multiplicador.`,
  };
}

function pricingPreview(name, value) {
  return `<small class="formula-preview" data-formula-preview="${name}">${escapeHTML(value)}</small>`;
}

function showToast(message, type = "success") {
  toast.textContent = message;
  toast.dataset.type = type;
  toast.classList.add("is-visible");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 3200);
}

async function api(path, options = {}) {
  const response = await fetch(`/api/${path}`, {
    ...options,
    headers: { "content-type": "application/json", ...(options.headers || {}) },
  });
  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = {};
  }
  if (!response.ok) {
    if (response.status === 403) location.reload();
    const error = new Error(payload.error || "No se pudo completar la solicitud.");
    error.details = payload.details;
    throw error;
  }
  return payload;
}

function categoryInfo() {
  return state.categories.find((category) => category.slug === state.category);
}

function route() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (parts[0] === "reviews") return { category: state.category, view: "reviews", id: null };
  if (parts[0] === "radar") return { category: state.category, view: "radar", id: null };
  const category = state.categories.some((item) => item.slug === parts[0]) ? parts[0] : "bakery";
  if (parts[1] === "ingredients") return { category, view: "ingredients", id: parts[2] || null };
  return { category, view: parts[2] ? "recipe-detail" : "recipes", id: parts[2] || null };
}

function navigate(path) {
  const next = `#/${path}`;
  if (location.hash === next) loadRoute();
  else location.hash = next;
}

function renderCategoryNav() {
  categoryNav.innerHTML = `<span class="category-nav-label">Categorías</span>${state.categories.map((category) => `
    <button
      type="button"
      class="category-button ${category.slug === state.category ? "is-active" : ""}"
      data-action="category"
      data-category="${escapeHTML(category.slug)}"
      aria-pressed="${category.slug === state.category}"
    >
      <span>${escapeHTML(category.display_name)}</span>
      <small>${category.recipe_count}</small>
    </button>
  `).join("")}`;
}

function updatePrimaryNav() {
  const section = ["ingredients", "reviews", "radar"].includes(state.view) ? state.view : "recipes";
  document.querySelectorAll("[data-action='view']").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.view === section);
  });
}

function renderLoading(label = isRecetario ? "Cargando las recetas…" : "Cargando el costeo…") {
  app.innerHTML = `<div class="loading-state"><span></span><p>${escapeHTML(label)}</p></div>`;
}

function renderError(error) {
  app.innerHTML = `
    <section class="empty-state panel">
      <p class="eyebrow">No pudimos cargar esta vista</p>
      <h1>Algo salió mal</h1>
      <p>${escapeHTML(error.message || error)}</p>
      <button class="button button-primary" type="button" data-action="retry">Reintentar</button>
    </section>`;
}

function metric(label, value, name, detail = "") {
  return `<div class="metric-card">
    <span>${escapeHTML(label)}</span>
    <strong data-metric="${name}">${value}</strong>
    ${detail ? `<small>${escapeHTML(detail)}</small>` : ""}
  </div>`;
}

function unresolvedNotice(count) {
  if (!count) return "";
  return `<span class="warning-chip">${icon("alert")} ${count} ${count === 1 ? "vínculo pendiente" : "vínculos pendientes"}</span>`;
}

function recipeListPath(page = state.recipePage) {
  const offset = (page - 1) * RECIPE_PAGE_SIZE;
  return `recipes?category=${encodeURIComponent(state.category)}&q=${encodeURIComponent(state.query)}&limit=${RECIPE_PAGE_SIZE}&offset=${offset}`;
}

function applyRecipePayload(payload) {
  state.recipes = payload.recipes;
  state.recipePagination = payload.pagination;
  state.recipeSummary = payload.summary;
  state.recipePage = payload.pagination.page;
}

async function loadRecipePage(page = 1) {
  applyRecipePayload(await api(recipeListPath(page)));
  renderRecipes();
}

function ingredientListPath(page = state.ingredientPage) {
  const offset = (page - 1) * INGREDIENT_PAGE_SIZE;
  return `ingredients?category=${encodeURIComponent(state.category)}&q=${encodeURIComponent(state.query)}&limit=${INGREDIENT_PAGE_SIZE}&offset=${offset}`;
}

function applyIngredientPayload(payload) {
  state.ingredients = payload.ingredients;
  state.ingredientPagination = payload.pagination;
  state.ingredientPage = payload.pagination.page;
}

async function loadIngredientPage(page = 1) {
  applyIngredientPayload(await api(ingredientListPath(page)));
  renderIngredients();
}

// ---- Review queue ("Por revisar") -------------------------------------------
const REVIEW_DISMISS_KEY = "costo-claro-review-banner-dismissed";

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

function reviewBannerDismissed() {
  try { return sessionStorage.getItem(REVIEW_DISMISS_KEY) === "1"; } catch { return false; }
}

// Never lets a review failure break the rest of the app (e.g. table not migrated yet).
async function loadReviews({ strict = false } = {}) {
  try {
    const payload = await api("reviews");
    state.reviews = { groups: payload.groups || [], reviewed: payload.reviewed || [], by_recipe: payload.by_recipe || {} };
    state.reviewsLoaded = true;
  } catch (error) {
    if (strict) throw error;
    state.reviews = { groups: [], reviewed: [], by_recipe: {} };
  }
  renderReviewChrome();
}

function renderReviewChrome() {
  const count = state.reviews.groups.length;
  const tab = document.querySelector("[data-review-tab]");
  if (tab) {
    tab.hidden = count === 0 && !state.reviews.reviewed.length;
    tab.textContent = `POR REVISAR (${count})`;
    tab.classList.toggle("is-active", state.view === "reviews");
  }
  const banner = document.querySelector("[data-review-banner]");
  if (!banner) return;
  const show = count > 0 && !reviewBannerDismissed();
  banner.hidden = !show;
  if (!show) { banner.innerHTML = ""; return; }
  const noun = count === 1 ? "ingrediente que necesita" : "ingredientes que necesitan";
  banner.innerHTML = `<p>Revisamos tus recetas y encontramos ${count} ${noun} tu confirmación. Mientras tanto, el costo de esas recetas puede no ser correcto.</p>
    <div class="review-banner-actions">
      ${state.view === "reviews" ? "" : `<button class="button button-secondary" type="button" data-action="review-open">Revisar ahora</button>`}
      <button class="review-banner-close" type="button" data-action="review-banner-close" aria-label="Cerrar aviso">×</button>
    </div>`;
}

function reviewBadge(recipeId) {
  return state.reviews.by_recipe[recipeId]?.length
    ? `<span class="review-chip">Por revisar</span>` : "";
}

function reviewLineChip(line) {
  const recipeId = state.recipe?.id;
  const entries = recipeId ? state.reviews.by_recipe[recipeId] : null;
  if (!entries?.length) return "";
  const rawKey = searchKey(String(line.ingredient_name_raw ?? "").trim().replace(/\s+/g, " "));
  return entries.some((entry) => entry.raw_norm === rawKey && Number(entry.wrong_ingredient_id) === Number(line.ingredient_id))
    ? `<a class="review-chip" href="#/reviews">Por revisar</a>` : "";
}

function reviewPrice(ingredient) {
  return ingredient?.price === null || ingredient?.price === undefined ? "—" : formatMoney(ingredient.price);
}

function reviewOptionLabel(ingredient) {
  return `${ingredientPackageLabel(ingredient)} · ${reviewPrice(ingredient)}`;
}

function reviewCurrentLine(group) {
  return group.current.mixed
    ? `<p class="review-current">Ahora calcula con: <strong>varios ingredientes</strong> (incorrecto)</p>`
    : `<p class="review-current">Ahora calcula con: <strong>${escapeHTML(group.current.name)}</strong> — ${reviewPrice(group.current)} (incorrecto)</p>`;
}

function reviewCard(group) {
  const key = escapeHTML(group.group_key);
  const recipeCount = group.recipes.length;
  const suggestion = group.suggestion;
  const candidates = group.candidates || [];
  let match;
  if (suggestion) {
    match = `<p class="review-suggestion">¿Es este? <strong>${escapeHTML(suggestion.name)}</strong> · ${escapeHTML(ingredientPackageLabel(suggestion))} · ${reviewPrice(suggestion)}</p>`;
  } else if (candidates.length) {
    match = `<div class="review-candidates"><p class="review-suggestion">¿Es alguno de estos?</p>
      <ul>${candidates.map((candidate) => `<li class="review-candidate">
        <span><strong>${escapeHTML(candidate.name)}</strong> · ${escapeHTML(reviewOptionLabel(candidate))} <small class="review-candidate-where">${escapeHTML(candidate.category_label || "")}</small></span>
        <button class="button button-secondary" type="button" data-action="review-use" data-group="${key}" data-ingredient-id="${candidate.id}">Usar este</button>
      </li>`).join("")}</ul></div>`;
  } else {
    match = `<p class="review-suggestion is-empty">No encontramos una coincidencia en tu lista.</p>`;
  }
  return `<article class="review-card panel" data-review-group="${key}">
    <h2>Tu receta dice: <strong>${escapeHTML(group.raw)}</strong> · en ${plural(recipeCount, "receta", "recetas")}</h2>
    <details class="review-recipes">
      <summary>Ver recetas</summary>
      <ul>${group.recipes.map((recipe) => `<li><a href="#/${escapeHTML(recipe.category_slug)}/recipes/${recipe.id}">${escapeHTML(recipe.name)}</a></li>`).join("")}</ul>
    </details>
    ${reviewCurrentLine(group)}
    ${match}
    ${group.unit_warning ? `<p class="review-unit-warning">${icon("alert")} Atención: la unidad cambia (${escapeHTML(group.unit_warning)}). Revisa la cantidad en la receta después de confirmar.</p>` : ""}
    <div class="review-actions">
      ${suggestion ? `<button class="button button-secondary" type="button" data-action="review-confirm" data-group="${key}">Confirmar sugerencia</button>
      <button class="button button-secondary" type="button" data-action="review-choose" data-group="${key}">Elegir otro</button>`
        : candidates.length ? `<button class="button button-secondary" type="button" data-action="review-choose" data-group="${key}">Elegir otro</button>`
        : `<button class="button button-secondary" type="button" data-action="review-choose" data-group="${key}">Elegir ingrediente</button>`}
      <button class="button button-secondary" type="button" data-action="review-keep" data-group="${key}">Dejar como está</button>
    </div>
  </article>`;
}

function reviewWhen(seconds) {
  if (!seconds) return "";
  return new Intl.DateTimeFormat("es-EC", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    .format(new Date(seconds * 1000));
}

function reviewedRow(group) {
  const outcome = group.changed
    ? `Corregido: ${escapeHTML(group.new_name || "")}`
    : group.kept ? "Dejado como estaba" : "Ya lo habías cambiado: no se tocó";
  return `<li class="reviewed-row">
    <div><strong>${escapeHTML(group.raw)}</strong> — <span>${outcome}</span>
      <small>${escapeHTML(group.resolved_by || "")} · ${escapeHTML(reviewWhen(group.resolved_at))}${group.skipped && group.changed ? ` · ${plural(group.skipped, "línea ya cambiada", "líneas ya cambiadas")} por ti` : ""}</small></div>
    ${group.undoable ? `<button class="button button-secondary" type="button" data-action="review-undo" data-group="${escapeHTML(group.group_key)}">Deshacer</button>` : ""}
  </li>`;
}

function renderReviews() {
  const { groups, reviewed } = state.reviews;
  app.innerHTML = `<section aria-label="Por revisar" class="review-page">
    <div class="view-heading"><div><p class="eyebrow">Costeo</p><h1>Por revisar</h1></div></div>
    ${groups.length ? `<p class="review-intro">Algunas líneas de tus recetas quedaron vinculadas al ingrediente equivocado. Confirma cada una: se corrige en todas las recetas que la usan. Nada cambia hasta que tú lo confirmes.</p>
      <div class="review-list">${groups.map(reviewCard).join("")}</div>`
      : `<div class="empty-state panel"><h2>Todo revisado. Gracias.</h2></div>`}
    ${reviewed.length ? `<section class="review-done" aria-label="Revisados"><h2>Revisados</h2><ul>${reviewed.map(reviewedRow).join("")}</ul></section>` : ""}
  </section>`;
  renderReviewChrome();
}

// ---- Radar de costos --------------------------------------------------------
// Compares the client's own numbers and asks. It never changes a recipe or a price.
function radarPriceFact(where, item) {
  return radarFact(`${where} (${formatNumber(item.size)} ${String(item.unit || "").toLowerCase()})`, formatMoney(item.price));
}

function radarFact(label, value) {
  return `<div><dt>${escapeHTML(label)}</dt><dd>${value}</dd></div>`;
}

function radarLink(path, label) {
  return `<a class="button button-secondary" href="#/${escapeHTML(path)}">${escapeHTML(label)}</a>`;
}

function radarEffect(alert) {
  return `El costo por porción de <strong>${escapeHTML(alert.example.recipe.name)}</strong>`;
}

function radarCopy(alert) {
  if (alert.kind === "prep") {
    return {
      title: `¿Actualizamos el precio de ${alert.item.name}?`,
      facts: radarPriceFact("En tu lista", alert.item) + radarFact("Según su receta, hoy", formatMoney(alert.today)),
      note: alert.selling
        ? `El precio guardado coincide con su precio de venta (costo × ${formatNumber(alert.multiplier)}), no con su costo.`
        : "Estos dos números deberían ser parecidos.",
      effect: `${radarEffect(alert)} ${alert.saved > alert.today ? "bajaría" : "subiría"} ${formatMoney(alert.example.effect)}.`,
      links: [[`${alert.item.category_slug}/ingredients/${alert.item.id}`, "Cambiar precio"], [`${alert.recipe.category_slug}/recipes/${alert.recipe.id}`, "Ver receta"]],
    };
  }
  if (alert.kind === "price") {
    return {
      title: alert.size_question ? `¿Está bien el tamaño de ${alert.high.name}?` : `¿Cuál es el precio actual de ${alert.high.name}?`,
      facts: radarPriceFact(`En ${alert.low.category_name}`, alert.low) + radarPriceFact(`En ${alert.high.category_name}`, alert.high),
      note: alert.size_question ? "Si son productos distintos, está bien así." : `Con la misma cantidad, el segundo cuesta ${formatNumber(alert.ratio, 1)} veces lo que cuesta el primero. Si son productos distintos, está bien así.`,
      effect: alert.size_question
        ? "Los tamaños guardados no se parecen. Revisa el tamaño y la unidad en los dos lados."
        : `${radarEffect(alert)} ${alert.example.direction === "down" ? "bajaría" : "subiría"} ${formatMoney(alert.example.effect)} con el otro precio.`,
      links: [[`${alert.low.category_slug}/ingredients/${alert.low.id}`, `Ver en ${alert.low.category_name}`], [`${alert.high.category_slug}/ingredients/${alert.high.id}`, `Ver en ${alert.high.category_name}`]],
    };
  }
  if (alert.kind === "twice") {
    const quantity = `${formatNumber(alert.quantity)} ${escapeHTML(String(alert.item.unit || "").toLowerCase())}`;
    return {
      title: `¿${alert.item.name} está repetido en ${alert.recipe.name}?`,
      facts: radarFact("Aparece", `${alert.times} veces`) + radarFact("Cada vez", quantity),
      note: "Si la receta lo usa en dos pasos, está bien así.",
      effect: `Si está repetido, el costo por porción bajaría ${formatMoney(alert.example.effect)}.`,
      links: [[`${alert.recipe.category_slug}/recipes/${alert.recipe.id}`, "Ver receta"]],
    };
  }
  return {
    title: `¿El precio de venta de ${alert.recipe.name} está al día?`,
    facts: radarFact("Cuesta por porción", formatMoney(alert.cost)) + radarFact("Precio de venta guardado", formatMoney(alert.sale)),
    note: `La receta rinde ${formatNumber(alert.yield)}. Revisa si cambió el precio o si el rendimiento es otro.`,
    effect: alert.cost > alert.sale
      ? `Con estos números, cada porción pierde ${formatMoney(alert.cost - alert.sale)}.`
      : `Con estos números, el costo es el ${formatNumber(alert.value * 100, 0)}% del precio.`,
    links: [[`${alert.recipe.category_slug}/recipes/${alert.recipe.id}`, "Ver receta"]],
  };
}

function radarCard(alert) {
  const copy = radarCopy(alert);
  return `<article class="radar-card panel" data-radar-card="${escapeHTML(alert.key)}">
    <h3>${escapeHTML(copy.title)}</h3>
    <dl class="radar-facts">${copy.facts}</dl>
    <p class="radar-effect">${copy.effect}</p>
    <p class="radar-note">${escapeHTML(copy.note)}${alert.recipes.length > 1 ? ` Se usa en ${alert.recipes.length} recetas.` : ""}</p>
    <div class="radar-actions">
      ${copy.links.map(([path, label]) => radarLink(path, label)).join("")}
      ${state.radar.can_dismiss ? `<button class="radar-ok" type="button" data-action="radar-dismiss" data-key="${escapeHTML(alert.key)}">${icon("check")} Está bien así</button>` : ""}
    </div>
  </article>`;
}

function renderRadar({ restOpen = false } = {}) {
  const { top, rest, dismissed, checked_recipes: checked, waiting_recipes: waiting } = state.radar;
  const total = top.length + rest.length;
  app.innerHTML = `<section class="radar-page" aria-labelledby="radar-title">
    <div class="view-heading"><div><h1 id="radar-title">Radar de costos</h1></div></div>
    <p class="radar-intro">El Radar compara tus propios números y te avisa cuando algo no coincide. No cambia nada: tú decides.</p>
    ${total ? `<h2 class="radar-heading">${total <= top.length ? plural(total, "aviso para mirar", "avisos para mirar") : `Empieza por estos ${top.length}`}</h2>
      <div class="radar-list">${top.map(radarCard).join("")}</div>`
      : `<div class="empty-state panel"><h2>Todo coincide.</h2><p>Revisamos ${plural(checked, "receta", "recetas")} y no encontramos números que se contradigan.</p></div>`}
    ${rest.length ? `<details class="radar-more"${restOpen ? " open" : ""}><summary>Ver ${rest.length === 1 ? "1 aviso más" : `${rest.length} avisos más`}</summary>
      <div class="radar-list">${rest.map(radarCard).join("")}</div></details>` : ""}
    <p class="radar-waiting">¿Qué más debería revisar el Radar? <button class="feedback-link" type="button" data-action="feedback-open">Dinos tu idea</button></p>
    ${waiting ? `<p class="radar-waiting">${plural(waiting, "receta todavía no entra", "recetas todavía no entran")} en el Radar: primero confirma sus ingredientes en <a href="#/reviews">Por revisar</a>.</p>` : ""}
    ${dismissed.length ? `<details class="radar-more"><summary>Marcados como correctos (${dismissed.length})</summary>
      <ul class="radar-dismissed">${dismissed.map((alert) => `<li><span>${escapeHTML(radarCopy(alert).title)}</span>
        <button class="button button-secondary" type="button" data-action="radar-restore" data-key="${escapeHTML(alert.key)}">Volver a mostrar</button></li>`).join("")}</ul></details>` : ""}
  </section>`;
}

async function changeRadar(action, key) {
  const restOpen = Boolean(document.querySelector(".radar-more[open]"));
  try {
    state.radar = await api(`radar/${action}`, { method: "POST", body: JSON.stringify({ key }) });
    renderRadar({ restOpen });
    showToast(action === "dismiss" ? "Listo. Solo vuelve a salir si cambia ese número." : "El aviso volvió a la lista.");
    app.focus({ preventScroll: true });
  } catch (error) {
    renderRadar({ restOpen });
    showToast(error.message, "error");
  }
}

// ---- Sugerencias ------------------------------------------------------------
// Saved in support_tickets (kind suggestion or bug). Independent of the help chat, which stays off.
function renderFeedbackModal() {
  renderModal(`<section class="feedback-form"><h1>¿Qué mejorarías?</h1>
    <p>Cuéntanos una idea, algo que te falta o algo que no funciona. Así decidimos qué construir después.</p>
    <form data-feedback-form>
      <fieldset><legend>¿Qué nos quieres contar?</legend>
        <label><input type="radio" name="kind" value="suggestion" checked /> <span>Una idea</span></label>
        <label><input type="radio" name="kind" value="bug" /> <span>Algo no funciona</span></label>
      </fieldset>
      <label class="feedback-text"><span>Tu mensaje</span><textarea name="text" maxlength="2000" required></textarea></label>
      <p class="form-error" data-form-error role="alert"></p>
      <button class="button button-primary" type="submit">Enviar</button>
    </form></section>`, "Sugerencias");
  document.querySelector("[data-feedback-form] textarea").focus();
}

function showUndoToast(message, groupKey, extra = "") {
  const node = document.querySelector("[data-undo-toast]");
  node.innerHTML = `<div><span>${escapeHTML(message)}</span>${extra ? `<small>${escapeHTML(extra)}</small>` : ""}</div>
    <button type="button" data-action="review-undo" data-group="${escapeHTML(groupKey)}">Deshacer</button>`;
  node.classList.add("is-visible");
  clearTimeout(state.undoTimer);
  state.undoTimer = setTimeout(() => node.classList.remove("is-visible"), 15000);
}

function hideUndoToast() {
  clearTimeout(state.undoTimer);
  document.querySelector("[data-undo-toast]")?.classList.remove("is-visible");
}

function removeReviewPicker() {
  document.querySelector("[data-review-picker]")?.remove();
}

async function openReviewPicker(groupKey) {
  const group = state.reviews.groups.find((item) => item.group_key === groupKey);
  if (!group) return;
  try {
    const slugs = (group.categories || []).map((category) => category.slug);
    const slug = slugs[0] || group.recipes[0]?.category_slug || state.category;
    const payload = await api(`ingredients?category=${encodeURIComponent(slug)}&picker=1&categories=${encodeURIComponent(slugs.join(","))}`);
    state.categoryIngredients = payload.ingredients;
  } catch (error) { return showToast(error.message, "error"); }
  removeReviewPicker();
  document.body.insertAdjacentHTML("beforeend", `<div class="modal-overlay" data-review-picker data-group="${escapeHTML(groupKey)}">
    <section class="modal-dialog review-picker-dialog" role="dialog" aria-modal="true" aria-label="Elegir ingrediente">
      <button class="modal-close" type="button" data-action="review-picker-close" aria-label="Cerrar">×</button>
      <div class="review-picker-body">
        <p class="eyebrow">Tu receta dice</p>
        <h2>${escapeHTML(group.raw)}</h2>
        <label class="search-field"><span class="sr-only">Buscar ingrediente</span>${icon("search")}
          <input type="search" value="${escapeHTML(group.raw)}" placeholder="Buscar ingrediente…" autocomplete="off" data-review-search /></label>
        <div class="review-picker-results" data-review-results>${ingredientOptions(group.raw, "review-pick")}</div>
      </div>
    </section></div>`);
  document.querySelector("[data-review-search]")?.focus();
}

async function submitReview(groupKey, payload) {
  const group = state.reviews.groups.find((item) => item.group_key === groupKey);
  try {
    const result = await api("reviews/resolve", { method: "POST", body: JSON.stringify({ group_key: groupKey, ...payload }) });
    await loadReviews({ strict: true });
    if (state.view === "reviews") renderReviews();
    if (payload.action === "keep") {
      showUndoToast("Listo: lo dejamos como está.", groupKey);
    } else {
      const parts = [];
      if (result.skipped_lines) parts.push(`${plural(result.skipped_lines, "línea ya había sido cambiada", "líneas ya habían sido cambiadas")} por ti y no se tocaron.`);
      for (const rest of result.remaining || []) {
        parts.push(`${rest.lines === 1 ? "Queda" : "Quedan"} ${plural(rest.lines, "línea", "líneas")} de ${rest.name} por revisar aparte.`);
      }
      if (result.changed_lines) showUndoToast(`Listo: corregido en ${plural(result.changed_recipes, "receta", "recetas")}.`, groupKey, parts.join(" "));
      else showToast(parts.join(" ") || "No se cambió ninguna línea.");
    }
  } catch (error) {
    showToast(error.message, "error");
    if (group) await loadReviews().then(() => state.view === "reviews" && renderReviews());
  }
}

async function handleReviewAction(action, button) {
  const groupKey = button.dataset.group;
  if (action === "review-open") return navigate("reviews");
  if (action === "review-banner-close") {
    try { sessionStorage.setItem(REVIEW_DISMISS_KEY, "1"); } catch {}
    return renderReviewChrome();
  }
  if (action === "review-confirm") return submitReview(groupKey, { action: "confirm" });
  if (action === "review-keep") return submitReview(groupKey, { action: "keep" });
  if (action === "review-choose") return openReviewPicker(groupKey);
  if (action === "review-use") return submitReview(groupKey, { action: "choose", ingredient_id: Number(button.dataset.ingredientId) });
  if (action === "review-picker-close") return removeReviewPicker();
  if (action === "review-pick") {
    const key = document.querySelector("[data-review-picker]")?.dataset.group;
    removeReviewPicker();
    if (key) await submitReview(key, { action: "choose", ingredient_id: Number(button.dataset.ingredientId) });
    return;
  }
  if (action === "review-undo") {
    try {
      await api("reviews/undo", { method: "POST", body: JSON.stringify({ group_key: groupKey }) });
      hideUndoToast();
      await loadReviews({ strict: true });
      if (state.view === "reviews") renderReviews();
      showToast("Listo: se deshizo el cambio.");
    } catch (error) { showToast(error.message, "error"); }
  }
}

function renderRecipes() {
  const { total, offset, page, page_count: pageCount } = state.recipePagination;
  const rangeStart = total ? offset + 1 : 0;
  const rangeEnd = Math.min(offset + state.recipes.length, total);
  app.innerHTML = `
    <section aria-label="Recetas">
      <div class="view-heading list-view-heading">
        <button class="button button-primary" type="button" data-action="new-recipe">
          ${icon("plus")} Nueva receta
        </button>
      </div>

      <div class="toolbar">
        <label class="search-field">
          <span class="sr-only">Buscar recetas</span>${icon("search")}
          <input type="search" value="${escapeHTML(state.query)}" placeholder="Buscar una receta…" data-search />
        </label>
      </div>

      <div class="recipe-list">
        ${state.recipes.length ? `<div class="recipe-list-head" aria-hidden="true">
          <span>Receta</span><span>Rendimiento</span><span>Costo unitario</span><span>PVP</span><span>Ganancia</span><span></span>
        </div>` : ""}
        ${state.recipes.length ? state.recipes.map((recipe) => {
          const computed = recipe.computed;
          return `<button class="recipe-row" type="button" data-action="open-recipe" data-id="${recipe.id}">
            <div class="recipe-row-main">
              <h2>${escapeHTML(recipe.name)}</h2>
              <div class="recipe-row-meta">
                <span>${recipe.ingredient_count} ingredientes</span>
                ${unresolvedNotice(recipe.unresolved_count)}
                ${reviewBadge(recipe.id)}
              </div>
            </div>
            <span class="recipe-row-value"><small>Rendimiento</small><strong>${formatNumber(recipe.rendimiento)}</strong></span>
            <span class="recipe-row-value"><small>Costo unitario</small><strong>${formatMoney(computed.costo_unitario)}</strong></span>
            <span class="recipe-row-value"><small>PVP</small><strong>${formatMoney(computed.pvp)}</strong></span>
            <span class="recipe-row-value"><small>Ganancia</small><strong>${formatMoney(computed.ganancia)}</strong></span>
            <span class="recipe-row-arrow" aria-hidden="true">›</span>
          </button>`;
        }).join("") : `<div class="empty-state panel"><h2>No hay resultados</h2><p>Prueba con otro nombre.</p></div>`}
      </div>
      <footer class="list-footer">
        <span class="count-label">Mostrando ${rangeStart}–${rangeEnd} de ${total} ${total === 1 ? "resultado" : "resultados"}</span>
        ${pageCount > 1 ? `<nav class="pagination" aria-label="Paginación de recetas" data-page="${page}">
        <button class="pagination-button" type="button" data-action="recipe-page" data-page="${page - 1}" ${page === 1 ? "disabled" : ""} aria-label="Página anterior">${icon("back")} Anterior</button>
        <span class="pagination-status" aria-live="polite">Página <strong>${page}</strong> de ${pageCount}</span>
        <button class="pagination-button" type="button" data-action="recipe-page" data-page="${page + 1}" ${page === pageCount ? "disabled" : ""} aria-label="Página siguiente">Siguiente <span aria-hidden="true">›</span></button>
        </nav>` : ""}
      </footer>
    </section>`;
}

function searchKey(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");
}

function pickerPath(recipeId = null) {
  return `ingredients?category=${encodeURIComponent(state.category)}&picker=1${recipeId ? `&recipe_id=${encodeURIComponent(recipeId)}` : ""}`;
}

function ingredientOptions(query = "", action = "select-line-ingredient") {
  const key = searchKey(query.trim());
  if (!key) {
    return `<p class="picker-help">Escribe para filtrar ${state.categoryIngredients.length} ingredientes por nombre.</p>`;
  }

  const matches = state.categoryIngredients.filter((ingredient) => searchKey(ingredient.name).includes(key));
  const visibleMatches = matches.slice(0, 12);
  if (!matches.length) {
    return `<p class="picker-help">No hay ingredientes que coincidan con “${escapeHTML(query.trim())}”.</p>`;
  }

  return `${visibleMatches.map((ingredient) => `
    <button type="button" class="picker-option" role="option" data-action="${action}" data-ingredient-id="${ingredient.id}" data-ingredient-name="${escapeHTML(ingredient.name)}">
      <strong>${escapeHTML(ingredient.name)}</strong>
      <small>${escapeHTML(`${ingredient.brand ? `${ingredient.brand} · ` : ""}${formatMoney(ingredient.price)} · ${ingredientPackageLabel(ingredient)}`)}</small>
    </button>`).join("")}
    <p class="picker-count">${matches.length} ${matches.length === 1 ? "coincidencia" : "coincidencias"}${matches.length > visibleMatches.length ? ` · mostrando ${visibleMatches.length}` : ""}</p>`;
}

function blankRecipe() {
  return {
    id: null,
    category_slug: state.category,
    category_name: categoryInfo().display_name,
    name: "",
    rendimiento: 1,
    costos_variables_pct: 0.05,
    pvp_multiplier: 3,
    pos_multiplier: null,
    pos_manual: null,
    manual_override: null,
    unresolved_count: 0,
    computed: { peso_total: 0, peso_unitario: 0, costo_receta: 0, costos_fijos: 0, costo_total: 0, costo_unitario: 0, pvp: 0, pos: null, ganancia: 0 },
    lines: [],
  };
}

function renderLine(line, index) {
  const isNew = String(line.id).startsWith("new-");
  const linked = line.ingredient_id !== null && line.ingredient_id !== undefined && line.ingredient_id !== "";
  const selectedIngredient = state.categoryIngredients.find((ingredient) => Number(ingredient.id) === Number(line.ingredient_id))
    || line.ingredient;
  const pickerId = `line-${line.id}-ingredient-search`;
  const pickerResultsId = `${pickerId}-results`;
  return `<div class="ingredient-line ${linked ? "" : "is-unlinked"}" data-line data-line-index="${index}" data-line-id="${escapeHTML(line.id)}">
    <div class="line-name">
      <span class="line-number">${String(index + 1).padStart(2, "0")}</span>
      ${linked && !isNew ? `
        <div><strong>${escapeHTML(line.ingredient?.name || line.ingredient_name_raw)}</strong>
        <small>${escapeHTML(line.ingredient_name_raw)}</small>${reviewLineChip(line)}</div>
        <input type="hidden" value="${line.ingredient_id}" data-line-ingredient />
      ` : `
        <div class="link-field">
          <label for="${escapeHTML(pickerId)}">${linked ? "Ingrediente" : `${icon("alert")} Necesita un vínculo real`}</label>
          <div class="ingredient-picker" data-line-picker>
            <div class="search-field ingredient-search-field">
              <span class="sr-only">Buscar ingrediente por nombre</span>${icon("search")}
              <input id="${escapeHTML(pickerId)}" type="search" value="${escapeHTML(linked ? (selectedIngredient?.name || "") : String(line.ingredient_name_raw ?? "").trim())}" placeholder="Buscar ingrediente…" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="${escapeHTML(pickerResultsId)}" aria-expanded="false" data-line-search />
            </div>
            <input type="hidden" value="${line.ingredient_id ?? ""}" data-line-ingredient />
            <div id="${escapeHTML(pickerResultsId)}" class="ingredient-picker-results" role="listbox" data-line-results hidden></div>
          </div>
          <input type="text" value="${escapeHTML(line.ingredient_name_raw)}" placeholder="Nombre original" data-line-raw />
        </div>`}
    </div>
    <label class="compact-field"><span>Cantidad</span><input type="number" min="0" step="any" value="${line.quantity}" data-line-quantity /></label>
    <label class="compact-field"><span>Unidad</span><input type="text" value="${escapeHTML(line.ingredient?.unit || "")}" data-line-unit readonly aria-readonly="true" /></label>
    <div class="line-cost"><span>Costo</span><strong>${line.cost === null ? "—" : formatMoney(line.cost)}</strong></div>
    <button class="icon-button" type="button" data-action="remove-line" aria-label="Quitar ingrediente">${icon("trash")}</button>
  </div>`;
}

function renderRecipeDetail({ modal = false } = {}) {
  const recipe = state.recipe || blankRecipe();
  const isNew = !recipe.id;
  const computed = recipe.computed;
  const pricingPreviews = pricingPreviewValues({
    costoUnitario: computed.costo_unitario,
    pvp: computed.pvp,
    pvpMultiplier: recipe.pvp_multiplier,
    posMultiplier: recipe.pos_multiplier,
    posManual: recipe.pos_manual,
  });
  const markup = `
    <section class="recipe-detail">
      ${modal ? "" : `<button class="back-button" type="button" data-action="back-recipes">${icon("back")} Volver a recetas</button>`}
      <form data-recipe-form novalidate>
        <div class="detail-heading">
          <div>
            <p class="eyebrow">${escapeHTML(recipe.category_name || categoryInfo().display_name)} · ${isNew ? "Nueva receta" : (isRecetario ? "Recetas en vivo" : "Costeo en vivo")}</p>
            <input class="title-input" name="name" value="${escapeHTML(recipe.name)}" placeholder="Nombre de la receta" required aria-label="Nombre de la receta" />
            ${unresolvedNotice(recipe.unresolved_count)}
          </div>
          <div class="heading-actions">
            ${isNew ? "" : `<button class="button button-danger" type="button" data-action="delete-recipe">${icon("trash")} Eliminar</button>`}
            <button class="button button-primary" type="submit">${icon("check")} Guardar receta</button>
          </div>
        </div>

        <div class="metric-grid">
          ${metric("Peso total", formatNumber(computed.peso_total), "peso_total")}
          ${metric("Peso unitario", formatNumber(computed.peso_unitario), "peso_unitario")}
          ${metric("Costo receta", formatMoney(computed.costo_receta), "costo_receta")}
          ${metric("Costos fijos", formatMoney(computed.costos_fijos), "costos_fijos")}
          ${metric("Costo total", formatMoney(computed.costo_total), "costo_total")}
          ${metric("Costo unitario", formatMoney(computed.costo_unitario), "costo_unitario")}
          ${metric("PVP", formatMoney(computed.pvp), "pvp")}
          ${metric("POS", formatMoney(computed.pos), "pos")}
          ${metric("Ganancia", formatMoney(computed.ganancia), "ganancia")}
        </div>

        <section class="panel recipe-settings" aria-labelledby="settings-title">
          <div class="section-heading"><div><p class="eyebrow">Parámetros</p><h2 id="settings-title">Fórmula de la receta</h2></div>
          <p>Los porcentajes y multiplicadores pertenecen a esta receta.</p></div>
          <div class="field-grid">
            <label><span>Rendimiento</span><input type="number" min="0.000001" step="any" name="rendimiento" value="${recipe.rendimiento}" required /></label>
            <label><span>Costos variables (%)</span><input type="number" min="0" max="100" step="any" name="costos_variables_pct" value="${number(recipe.costos_variables_pct) * 100}" required /></label>
            <label class="pricing-field"><span>Multiplicador PVP</span><input type="number" min="0" step="any" name="pvp_multiplier" value="${recipe.pvp_multiplier ?? ""}" placeholder="Sin PVP" />${pricingPreview("pvp", pricingPreviews.pvp)}</label>
            <label class="pricing-field"><span>Multiplicador POS</span><input type="number" min="0" step="any" name="pos_multiplier" value="${recipe.pos_multiplier ?? ""}" placeholder="No aplica" />${pricingPreview("pos_multiplier", pricingPreviews.pos_multiplier)}</label>
            <label class="pricing-field"><span>POS manual</span><input type="number" min="0" step="any" name="pos_manual" value="${recipe.pos_manual ?? ""}" placeholder="No aplica" />${pricingPreview("pos_manual", pricingPreviews.pos_manual)}</label>
            ${state.category === "seascape" ? `<label><span>Manual (SeaScape)</span><input type="number" step="any" name="manual_override" value="${recipe.manual_override ?? ""}" /></label>` : `<input type="hidden" name="manual_override" value="${recipe.manual_override ?? ""}" />`}
          </div>
        </section>

        <section class="panel lines-panel" aria-label="Ingredientes">
          <div class="section-heading list-view-heading">
            <button class="button button-secondary" type="button" data-action="add-line">${icon("plus")} Añadir ingrediente</button>
          </div>
          <div class="line-head" aria-hidden="true"><span>Ingrediente</span><span>Cantidad</span><span>Unidad</span><span>Costo</span><span></span></div>
          <div data-lines>${recipe.lines.length ? recipe.lines.map(renderLine).join("") : `<p class="empty-lines">Esta receta todavía no tiene ingredientes.</p>`}</div>
          <p class="formula-note">Costo por línea = precio del empaque ÷ tamaño × cantidad. Las líneas sin vínculo suman $0,00 hasta que el restaurante confirme el ingrediente correcto.</p>
        </section>
        <p class="form-error" data-form-error role="alert"></p>
      </form>
    </section>`;
  if (modal) renderModal(markup, "Nueva receta");
  else app.innerHTML = markup;
}

function number(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function nullableInput(value) {
  return value === "" ? null : number(value);
}

function syncLinesFromDOM() {
  // add-line/remove-line mutate state.recipe.lines and re-render the whole
  // lines panel from it. Without this, any line the user typed into but
  // hasn't saved yet gets overwritten by the stale state on that re-render
  // (2026-10-08 bug report: fill several lines, add one more, earlier ones
  // go back to empty).
  const form = document.querySelector("[data-recipe-form]");
  if (!form) return;
  [...form.querySelectorAll("[data-line]")].forEach((element, index) => {
    state.recipe.lines[index] = { ...state.recipe.lines[index], ...lineFromElement(element) };
  });
}

function lineFromElement(element) {
  const ingredientId = nullableInput(element.querySelector("[data-line-ingredient]").value);
  const existing = state.recipe.lines[Number(element.dataset.lineIndex)];
  const ingredient = state.categoryIngredients.find((item) => Number(item.id) === ingredientId)
    || (Number(existing.ingredient?.id) === ingredientId ? existing.ingredient : null);
  return {
    ingredient_id: ingredientId,
    ingredient_name_raw: element.querySelector("[data-line-raw]")?.value || existing.ingredient_name_raw,
    quantity: number(element.querySelector("[data-line-quantity]").value),
    unit: ingredient?.unit || null,
  };
}

function recipePayload(form) {
  const values = new FormData(form);
  return {
    category_slug: state.category,
    name: values.get("name"),
    rendimiento: number(values.get("rendimiento"), 1),
    costos_variables_pct: number(values.get("costos_variables_pct")) / 100,
    pvp_multiplier: nullableInput(values.get("pvp_multiplier")),
    pos_multiplier: nullableInput(values.get("pos_multiplier")),
    pos_manual: nullableInput(values.get("pos_manual")),
    manual_override: nullableInput(values.get("manual_override")),
    lines: [...form.querySelectorAll("[data-line]")].map(lineFromElement),
  };
}

function updateRecipePreview() {
  const form = document.querySelector("[data-recipe-form]");
  if (!form || !state.recipe) return;
  const payload = recipePayload(form);
  const lines = [...form.querySelectorAll("[data-line]")];
  let pesoTotal = 0;
  let costoReceta = 0;
  lines.forEach((element, index) => {
    const line = state.recipe.lines[index];
    const quantity = number(element.querySelector("[data-line-quantity]").value);
    pesoTotal += quantity;
    const selectedId = nullableInput(element.querySelector("[data-line-ingredient]").value);
    let ingredient = line.ingredient;
    if (!ingredient || Number(ingredient.id) !== selectedId) {
      ingredient = state.categoryIngredients.find((item) => Number(item.id) === selectedId);
    }
    const unitNode = element.querySelector("[data-line-unit]");
    if (unitNode) unitNode.value = ingredient?.unit || "";
    const cost = ingredient && number(ingredient.size) > 0
      ? number(ingredient.price) / number(ingredient.size) * quantity
      : null;
    if (cost !== null) costoReceta += cost;
    const costNode = element.querySelector(".line-cost strong");
    if (costNode) costNode.textContent = cost === null ? "—" : formatMoney(cost);
  });
  const rendimiento = Math.max(payload.rendimiento, 0.000001);
  const costosFijos = costoReceta * payload.costos_variables_pct;
  const costoTotal = costoReceta + costosFijos;
  const costoUnitario = costoTotal / rendimiento;
  const pvp = payload.pvp_multiplier === null ? null : costoUnitario * payload.pvp_multiplier;
  const pos = payload.pos_manual !== null ? payload.pos_manual : pvp !== null && payload.pos_multiplier !== null ? pvp * payload.pos_multiplier : null;
  const values = {
    peso_total: formatNumber(pesoTotal),
    peso_unitario: formatNumber(pesoTotal / rendimiento),
    costo_receta: formatMoney(costoReceta),
    costos_fijos: formatMoney(costosFijos),
    costo_total: formatMoney(costoTotal),
    costo_unitario: formatMoney(costoUnitario),
    pvp: formatMoney(pvp),
    pos: formatMoney(pos),
    ganancia: formatMoney(pvp === null ? null : pvp - costoUnitario),
  };
  Object.entries(values).forEach(([name, value]) => {
    const node = document.querySelector(`[data-metric="${name}"]`);
    if (node) node.textContent = value;
  });
  const previewValues = pricingPreviewValues({
    costoUnitario,
    pvp,
    pvpMultiplier: payload.pvp_multiplier,
    posMultiplier: payload.pos_multiplier,
    posManual: payload.pos_manual,
  });
  Object.entries(previewValues).forEach(([name, value]) => {
    const node = document.querySelector(`[data-formula-preview="${name}"]`);
    if (node) node.textContent = value;
  });
}

function closeIngredientPickers(except = null) {
  document.querySelectorAll("[data-line-picker]").forEach((picker) => {
    if (picker === except) return;
    picker.querySelector("[data-line-results]").hidden = true;
    picker.querySelector("[data-line-search]").setAttribute("aria-expanded", "false");
  });
}

function updateIngredientPicker(picker) {
  const input = picker.querySelector("[data-line-search]");
  const results = picker.querySelector("[data-line-results]");
  results.innerHTML = ingredientOptions(input.value);
  results.hidden = false;
  input.setAttribute("aria-expanded", "true");
}

function renderIngredients() {
  const { total, offset, page, page_count: pageCount } = state.ingredientPagination;
  const rangeStart = total ? offset + 1 : 0;
  const rangeEnd = Math.min(offset + state.ingredients.length, total);
  app.innerHTML = `
    <section aria-label="Ingredientes">
      <div class="view-heading list-view-heading">
        <button class="button button-primary" type="button" data-action="new-ingredient">${icon("plus")} Nuevo ingrediente</button>
      </div>
      <div class="toolbar">
        <label class="search-field"><span class="sr-only">Buscar ingredientes</span>${icon("search")}
          <input type="search" value="${escapeHTML(state.query)}" placeholder="Buscar ingrediente, marca o proveedor…" data-search /></label>
      </div>
      <div class="ingredient-table panel">
        <div class="ingredient-table-head"><span>Ingrediente</span><span>Marca</span><span>Proveedor</span><span>Presentación</span><span>Tamaño</span><span>Unidad</span><span>Precio</span><span>Uso</span><span></span></div>
        ${state.ingredients.length ? state.ingredients.map((ingredient) => `
          <div class="ingredient-row" data-ingredient-id="${ingredient.id}">
            <label class="ingredient-inline-field" data-ingredient-field="name"><span class="ingredient-inline-label">Ingrediente</span><input value="${escapeHTML(ingredient.name)}" required aria-label="Ingrediente" /></label>
            <label class="ingredient-inline-field" data-ingredient-field="brand"><span class="ingredient-inline-label">Marca</span><input value="${escapeHTML(ingredient.brand || "")}" aria-label="Marca" /></label>
            <label class="ingredient-inline-field" data-ingredient-field="supplier"><span class="ingredient-inline-label">Proveedor</span><input value="${escapeHTML(ingredient.supplier || "")}" aria-label="Proveedor" /></label>
            <label class="ingredient-inline-field" data-ingredient-field="presentation"><span class="ingredient-inline-label">Presentación</span><input value="${escapeHTML(ingredient.presentation || "")}" aria-label="Presentación" /></label>
            <label class="ingredient-inline-field" data-ingredient-field="size"><span class="ingredient-inline-label">Tamaño</span><input type="number" min="0" step="any" value="${ingredient.size ?? ""}" aria-label="Tamaño" /></label>
            <label class="ingredient-inline-field" data-ingredient-field="unit"><span class="ingredient-inline-label">Unidad</span><select aria-label="Unidad">${unitOptions(ingredient.unit)}</select></label>
            <label class="price-field ingredient-inline-field" data-ingredient-field="price"><span class="ingredient-inline-label">Precio</span><span aria-hidden="true">$</span><input type="number" min="0" step="any" value="${ingredient.price}" aria-label="Precio" /></label>
            <span class="ingredient-usage">${ingredient.usage_count} ${ingredient.usage_count === 1 ? "receta" : "recetas"}</span>
            <div class="row-actions"><button class="icon-button row-action-button" type="button" data-action="save-ingredient" aria-label="Guardar">${icon("check")}</button><button class="icon-button row-action-button" type="button" data-action="duplicate-ingredient" aria-label="Duplicar">${icon("duplicate")}</button><button class="icon-button row-action-button" type="button" data-action="edit-ingredient" aria-label="Editar">${icon("edit")}</button></div>
          </div>`).join("") : `<div class="empty-state"><h2>No hay resultados</h2><p>Prueba con otra búsqueda.</p></div>`}
      </div>
      <footer class="list-footer">
        <span class="count-label">Mostrando ${rangeStart}–${rangeEnd} de ${total} ${total === 1 ? "resultado" : "resultados"}</span>
        ${pageCount > 1 ? `<nav class="pagination" aria-label="Paginación de ingredientes" data-page="${page}">
          <button class="pagination-button" type="button" data-action="ingredient-page" data-page="${page - 1}" ${page === 1 ? "disabled" : ""} aria-label="Página anterior">${icon("back")} Anterior</button>
          <span class="pagination-status" aria-live="polite">Página <strong>${page}</strong> de ${pageCount}</span>
          <button class="pagination-button" type="button" data-action="ingredient-page" data-page="${page + 1}" ${page === pageCount ? "disabled" : ""} aria-label="Página siguiente">Siguiente <span aria-hidden="true">›</span></button>
        </nav>` : ""}
      </footer>
    </section>`;
}

function ingredientEditorMarkup(ingredient = {}, { modal = false } = {}) {
  const isNew = !ingredient.id;
  return `<section class="editor-page">
    ${modal ? "" : `<button class="back-button" type="button" data-action="back-ingredients">${icon("back")} Volver a ingredientes</button>`}
    <form class="panel entity-form" data-ingredient-form data-id="${ingredient.id || ""}" novalidate>
      <div class="section-heading"><div><p class="eyebrow">${escapeHTML(categoryInfo().display_name)}</p><h1>${isNew ? "Nuevo ingrediente" : "Editar ingrediente"}</h1></div>
        <div class="heading-actions">${isNew ? "" : `<button class="button button-secondary" type="button" data-action="duplicate-ingredient">${icon("duplicate")} Duplicar ingrediente</button>`}<button class="button button-primary" type="submit">${icon("check")} Guardar</button></div></div>
      <div class="field-grid two-columns">
        <label><span>Ingrediente</span><input name="name" value="${escapeHTML(ingredient.name || "")}" required /></label>
        <label><span>Marca</span><input name="brand" value="${escapeHTML(ingredient.brand || "")}" /></label>
        <label><span>Proveedor</span><input name="supplier" value="${escapeHTML(ingredient.supplier || "")}" /></label>
        <label><span>Presentación</span><input name="presentation" value="${escapeHTML(ingredient.presentation || "")}" /></label>
        <label><span>Tamaño</span><input name="size" type="number" min="0" step="any" value="${ingredient.size ?? ""}" /></label>
        <label><span>Unidad</span><select name="unit">${unitOptions(ingredient.unit)}</select></label>
        <label><span>Precio</span><input name="price" type="number" min="0" step="any" value="${ingredient.price ?? ""}" required /></label>
      </div>
      <p class="form-error" data-form-error role="alert"></p>
      ${isNew ? "" : `<div class="danger-zone"><div><strong>Eliminar ingrediente</strong><p>Solo es posible si ninguna receta lo utiliza.</p></div><button class="button button-danger" type="button" data-action="delete-ingredient">${icon("trash")} Eliminar</button></div>`}
    </form>
  </section>`;
}

function renderIngredientEditor(ingredient = {}) {
  app.innerHTML = ingredientEditorMarkup(ingredient);
}

function removeModal() {
  document.querySelector("[data-modal-overlay]")?.remove();
  document.body.classList.remove("modal-open");
}

function renderModal(content, label) {
  removeModal();
  document.body.insertAdjacentHTML("beforeend", `<div class="modal-overlay" data-modal-overlay>
    <section class="modal-dialog" role="dialog" aria-modal="true" aria-label="${escapeHTML(label)}">
      <button class="modal-close" type="button" data-action="modal-close" aria-label="Cerrar">×</button>
      ${content}
    </section>
  </div>`);
  document.body.classList.add("modal-open");
}

function renderIngredientModal(ingredient = {}) {
  renderModal(ingredientEditorMarkup(ingredient, { modal: true }), "Nuevo ingrediente");
  document.querySelector("[data-ingredient-form] [name='name']")?.focus();
}

function renderSupportModal() {
  const copy = state.support.copy;
  if (!state.support.enabled || !copy) return;
  const chat = state.support.bot_enabled ? `<section class="support-chat" data-support-chat>
    <p class="support-chat-notice">${escapeHTML(copy.bot_notice)}</p>
    <div class="support-chat-transcript" data-support-transcript aria-live="polite"></div>
    <form data-support-chat-form>
      <label><span>${escapeHTML(copy.help_text)}</span><textarea name="message" maxlength="500" required placeholder="${escapeHTML(copy.bot_placeholder)}"></textarea></label>
      <p class="form-error" data-chat-error role="alert"></p><button class="button button-primary" type="submit">${escapeHTML(copy.bot_send)}</button>
    </form>
  </section>` : "";
  const ticketForm = `<form data-support-form>
      <label><span>${escapeHTML(copy.help_kind)}</span><select name="kind"><option value="help">${escapeHTML(copy.kind_help)}</option><option value="suggestion">${escapeHTML(copy.kind_suggestion)}</option><option value="bug">${escapeHTML(copy.kind_bug)}</option></select></label>
      <label><span>${escapeHTML(copy.help_text)}</span><textarea name="text" maxlength="2000" required></textarea></label>
      <p class="form-error" data-form-error role="alert"></p><button class="button button-primary" type="submit">${escapeHTML(copy.help_submit)}</button>
    </form>`;
  const ticketFallback = state.support.bot_enabled ? `<details class="support-ticket-details"><summary>${escapeHTML(copy.bot_ticket_fallback)}</summary>${ticketForm}</details>` : ticketForm;
  renderModal(`<section class="support-form"><p class="eyebrow">${escapeHTML(appName())}</p><h1>${escapeHTML(copy.help_title)}</h1>
    <p class="lead">${escapeHTML(copy.help_intro)}</p>${chat}${ticketFallback}</section>`, copy.help_title);
  document.querySelector("[data-support-chat-form] textarea, [data-support-form] textarea")?.focus();
}

function appendChatMessage(role, text, details = {}) {
  const transcript = document.querySelector("[data-support-transcript]");
  if (!transcript) return;
  const feedback = role === "assistant" && details.messageId ? `<div class="support-feedback" data-message-id="${Number(details.messageId)}">
    <button type="button" data-action="chat-feedback" data-feedback="up" aria-label="${escapeHTML(state.support.copy.bot_feedback_up)}">👍</button>
    <button type="button" data-action="chat-feedback" data-feedback="down" aria-label="${escapeHTML(state.support.copy.bot_feedback_down)}">👎</button></div>` : "";
  transcript.insertAdjacentHTML("beforeend", `<article class="support-chat-message is-${role}"><p>${escapeHTML(text)}</p>${feedback}</article>`);
  transcript.scrollTop = transcript.scrollHeight;
}

async function loadRoute() {
  if (!state.categories.length) return;
  removeModal();
  removeReviewPicker();
  window.scrollTo({ top: 0, behavior: "auto" });
  const next = route();
  state.category = next.category;
  state.view = next.view;
  state.query = "";
  state.recipePage = 1;
  state.ingredientPage = 1;
  renderCategoryNav();
  updatePrimaryNav();
  renderLoading();
  try {
    if (next.view === "reviews") {
      await loadReviews({ strict: true });
      renderReviews();
    } else if (next.view === "radar") {
      state.radar = await api("radar");
      renderRadar();
    } else if (next.view === "recipes") {
      await loadRecipePage(1);
    } else if (next.view === "ingredients") {
      if (next.id === "new") {
        state.ingredients = (await api(`ingredients?category=${encodeURIComponent(state.category)}`)).ingredients;
        renderIngredients();
        renderIngredientModal(state.ingredientDraft || {});
      } else if (next.id) {
        const payload = await api(`ingredients?category=${encodeURIComponent(state.category)}`);
        state.ingredients = payload.ingredients;
        const ingredient = state.ingredients.find((item) => String(item.id) === String(next.id));
        if (!ingredient) throw new Error("Ingrediente no encontrado.");
        renderIngredientEditor(ingredient);
      } else {
        await loadIngredientPage(1);
      }
    } else {
      if (next.id === "new") {
        const [recipesPayload, ingredientsPayload] = await Promise.all([
          api(recipeListPath(1)),
          api(pickerPath()),
        ]);
        applyRecipePayload(recipesPayload);
        state.categoryIngredients = ingredientsPayload.ingredients;
        state.recipe = blankRecipe();
        renderRecipes();
        renderRecipeDetail({ modal: true });
      } else {
        const [recipePayload, ingredientsPayload] = await Promise.all([
          api(`recipes/${next.id}`),
          api(pickerPath(next.id)),
        ]);
        state.recipe = recipePayload.recipe;
        state.categoryIngredients = ingredientsPayload.ingredients;
        renderRecipeDetail();
      }
    }
  } catch (error) {
    renderError(error);
  }
}

async function search() {
  const sequence = ++state.searchSequence;
  const activeInput = document.querySelector("[data-search]");
  // Re-rendering the list rebuilds the search input from scratch, so its caret
  // resets to position 0 unless we restore it — otherwise the next keystroke
  // lands at the start of the query instead of where the user was typing.
  const caret = activeInput === document.activeElement ? activeInput.selectionStart : null;
  try {
    if (state.view === "recipes") {
      const payload = await api(recipeListPath(1));
      if (sequence !== state.searchSequence) return;
      state.recipePage = 1;
      applyRecipePayload(payload);
      renderRecipes();
    } else if (state.view === "ingredients") {
      const payload = await api(ingredientListPath(1));
      if (sequence !== state.searchSequence) return;
      state.ingredientPage = 1;
      applyIngredientPayload(payload);
      renderIngredients();
    }
    const input = document.querySelector("[data-search]");
    if (input) {
      input.focus();
      if (caret !== null) input.setSelectionRange(caret, caret);
    }
  } catch (error) {
    if (sequence === state.searchSequence) showToast(error.message, "error");
  }
}

function renameChoice(count) {
  return new Promise((resolve) => {
    document.querySelector("[data-rename-dialog]")?.remove();
    document.body.insertAdjacentHTML("beforeend", `<div class="modal-overlay" data-rename-dialog>
      <section class="modal-dialog" role="alertdialog" aria-modal="true" aria-label="Cambiar el nombre de un ingrediente en uso">
        <div class="panel entity-form">
          <p data-rename-message>Este ingrediente se usa en ${count} ${count === 1 ? "receta" : "recetas"}. Si cambias el nombre, esas recetas pasarán a usar el ingrediente nuevo. ¿Quieres editar este ingrediente o crear uno nuevo?</p>
          <div class="heading-actions">
            <button class="button button-secondary" type="button" data-rename-choice="edit">Editar este</button>
            <button class="button button-primary" type="button" data-rename-choice="new">Crear nuevo</button>
          </div>
        </div>
      </section>
    </div>`);
    const overlay = document.querySelector("[data-rename-dialog]");
    overlay.querySelector(".modal-dialog").style.width = "min(100%, 520px)";
    const finish = (choice) => {
      document.removeEventListener("keydown", onKey, true);
      overlay.remove();
      resolve(choice);
    };
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      finish("cancel");
    };
    document.addEventListener("keydown", onKey, true);
    overlay.addEventListener("click", (event) => {
      const choice = event.target.closest("[data-rename-choice]")?.dataset.renameChoice;
      if (choice) finish(choice);
      else if (event.target === overlay) finish("cancel");
    });
    overlay.querySelector("[data-rename-choice='edit']").focus();
  });
}

// Renaming an ingredient that recipes use changes every one of those recipes.
// Returns "edit" (go ahead), "new" (caller must stop: the new-ingredient form
// is opening, prefilled) or "cancel" (caller must stop).
async function confirmIngredientRename(ingredient, values) {
  const usage = number(ingredient?.usage_count);
  if (!ingredient || usage <= 0) return "edit";
  if (String(values.name ?? "").trim() === String(ingredient.name ?? "").trim()) return "edit";
  const choice = await renameChoice(usage);
  if (choice === "new") {
    state.ingredientDraft = {
      name: values.name,
      brand: values.brand,
      supplier: values.supplier,
      presentation: values.presentation,
      size: values.size,
      unit: values.unit,
      price: values.price,
    };
    navigate(`${state.category}/ingredients/new`);
  }
  return choice;
}

async function saveIngredientRow(row) {
  const ingredient = state.ingredients.find((item) => String(item.id) === row.dataset.ingredientId);
  if (!ingredient) return showToast("No se pudo encontrar el ingrediente.", "error");
  const fields = Object.fromEntries([...row.querySelectorAll("[data-ingredient-field]")].map((field) => [field.dataset.ingredientField, field.querySelector("input, select").value]));
  if (!fields.name.trim() || !fields.price.trim()) return showToast("Ingrediente y precio son obligatorios.", "error");
  if (await confirmIngredientRename(ingredient, fields) !== "edit") return;
  try {
    const result = await api(`ingredients/${ingredient.id}`, { method: "PATCH", body: JSON.stringify(fields) });
    Object.assign(ingredient, result.ingredient);
    showToast("Ingrediente actualizado. Las recetas ya usan el nuevo valor.");
  } catch (error) { showToast(error.message, "error"); }
}

function validateForm(form) {
  if (form.checkValidity()) {
    delete form.dataset.submitted;
    form.querySelector("[data-form-error]").textContent = "";
    return true;
  }
  form.dataset.submitted = "true";
  form.querySelector("[data-form-error]").textContent = "Completa los campos obligatorios antes de guardar.";
  form.querySelector(":invalid")?.focus();
  return false;
}

document.addEventListener("click", async (event) => {
  const picker = event.target.closest("[data-line-picker]");
  closeIngredientPickers(picker);
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "select-line-ingredient") {
    const selectedPicker = button.closest("[data-line-picker]");
    selectedPicker.querySelector("[data-line-ingredient]").value = button.dataset.ingredientId;
    selectedPicker.querySelector("[data-line-search]").value = button.dataset.ingredientName;
    selectedPicker.querySelector("[data-line-results]").hidden = true;
    selectedPicker.querySelector("[data-line-search]").setAttribute("aria-expanded", "false");
    updateRecipePreview();
    return;
  }
  if (action.startsWith("review-")) return handleReviewAction(action, button);
  if (action === "radar-dismiss" || action === "radar-restore") {
    button.disabled = true;
    return changeRadar(action.replace("radar-", ""), button.dataset.key);
  }
  if (action === "home") return navigate(`${state.category}/recipes`);
  if (action === "open-support") return renderSupportModal();
  if (action === "feedback-open") return renderFeedbackModal();
  if (action === "chat-feedback") {
    const container = button.closest("[data-message-id]");
    if (!container) return;
    button.disabled = true;
    try {
      await api("support/feedback", { method: "POST", body: JSON.stringify({ message_id: Number(container.dataset.messageId), feedback: button.dataset.feedback }) });
      container.querySelectorAll("button").forEach((item) => { item.disabled = true; });
    } catch (error) { showToast(error.message, "error"); button.disabled = false; }
    return;
  }
  if (action === "view") return navigate(["reviews", "radar"].includes(button.dataset.view) ? button.dataset.view : `${state.category}/${button.dataset.view}`);
  if (action === "category") return navigate(`${button.dataset.category}/${state.view === "ingredients" ? "ingredients" : "recipes"}`);
  if (action === "open-recipe") return navigate(`${state.category}/recipes/${button.dataset.id}`);
  if (action === "new-recipe") return navigate(`${state.category}/recipes/new`);
  if (action === "modal-close") return navigate(`${state.category}/${state.view === "ingredients" ? "ingredients" : "recipes"}`);
  if (action === "back-recipes") return navigate(`${state.category}/recipes`);
  if (action === "back-ingredients") return navigate(`${state.category}/ingredients`);
  if (action === "new-ingredient") {
    state.ingredientDraft = null;
    return navigate(`${state.category}/ingredients/new`);
  }
  if (action === "edit-ingredient") return navigate(`${state.category}/ingredients/${button.closest("[data-ingredient-id]").dataset.ingredientId}`);
  if (action === "duplicate-ingredient") {
    const container = button.closest("[data-ingredient-id], [data-ingredient-form]");
    const id = container?.dataset.ingredientId || container?.dataset.id;
    const ingredient = state.ingredients.find((item) => String(item.id) === String(id));
    if (!ingredient) return showToast("No se pudo cargar el ingrediente para duplicarlo.", "error");
    state.ingredientDraft = {
      name: ingredient.name,
      brand: ingredient.brand,
      supplier: ingredient.supplier,
      presentation: null,
      size: null,
      unit: null,
      price: null,
    };
    return navigate(`${state.category}/ingredients/new`);
  }
  if (action === "retry") return loadRoute();
  if (action === "recipe-page") {
    const page = Number(button.dataset.page);
    if (!Number.isInteger(page) || page < 1 || page > state.recipePagination.page_count) return;
    button.disabled = true;
    try {
      await loadRecipePage(page);
      window.scrollTo({ top: 0, behavior: "auto" });
    } catch (error) {
      showToast(error.message, "error");
    }
    return;
  }
  if (action === "ingredient-page") {
    const page = Number(button.dataset.page);
    if (!Number.isInteger(page) || page < 1 || page > state.ingredientPagination.page_count) return;
    button.disabled = true;
    try {
      await loadIngredientPage(page);
      window.scrollTo({ top: 0, behavior: "auto" });
    } catch (error) {
      showToast(error.message, "error");
    }
    return;
  }

  if (action === "add-line") {
    syncLinesFromDOM();
    state.recipe.lines.push({ id: `new-${Date.now()}`, ingredient_id: null, ingredient_name_raw: "", quantity: 0, unit: "", cost: null, ingredient: null });
    renderRecipeDetail({ modal: location.hash.endsWith("/new") });
    document.querySelector("[data-lines] [data-line]:last-child [data-line-search]")?.focus();
    return;
  }
  if (action === "remove-line") {
    syncLinesFromDOM();
    const index = Number(button.closest("[data-line]").dataset.lineIndex);
    const line = state.recipe.lines[index];
    const lineName = line.ingredient?.name || line.ingredient_name_raw || "este ingrediente";
    if (!confirm(`¿Quitar ${lineName} de esta receta? El cambio se aplicará al guardar.`)) return;
    state.recipe.lines.splice(index, 1);
    renderRecipeDetail({ modal: location.hash.endsWith("/new") });
    updateRecipePreview();
    return;
  }
  if (action === "save-ingredient") {
    const row = button.closest("[data-ingredient-id]");
    await saveIngredientRow(row);
    return;
  }
  if (action === "delete-recipe") {
    if (!confirm(`¿Eliminar ${state.recipe.name}? Esta acción no se puede deshacer.`)) return;
    try {
      await api(`recipes/${state.recipe.id}`, { method: "DELETE" });
      showToast("Receta eliminada.");
      navigate(`${state.category}/recipes`);
    } catch (error) { showToast(error.message, "error"); }
    return;
  }
  if (action === "delete-ingredient") {
    const id = button.closest("[data-ingredient-form]").dataset.id;
    if (!confirm("¿Eliminar este ingrediente?")) return;
    try {
      await api(`ingredients/${id}`, { method: "DELETE" });
      showToast("Ingrediente eliminado.");
      navigate(`${state.category}/ingredients`);
    } catch (error) {
      const recipes = error.details?.recipes?.join(", ");
      showToast(recipes ? `${error.message} Se usa en: ${recipes}.` : error.message, "error");
    }
  }
});

document.addEventListener("input", (event) => {
  if (event.target.matches("[data-search]")) {
    state.query = event.target.value;
    clearTimeout(state.searchTimer);
    state.searchTimer = setTimeout(search, 220);
  }
  if (event.target.matches("[data-review-search]")) {
    document.querySelector("[data-review-results]").innerHTML = ingredientOptions(event.target.value, "review-pick");
    return;
  }
  if (event.target.matches("[data-line-search]")) {
    const picker = event.target.closest("[data-line-picker]");
    picker.querySelector("[data-line-ingredient]").value = "";
    updateIngredientPicker(picker);
  }
  if (event.target.closest("[data-recipe-form]")) updateRecipePreview();
});

document.addEventListener("focusin", (event) => {
  if (!event.target.matches("[data-line-search]")) return;
  const picker = event.target.closest("[data-line-picker]");
  closeIngredientPickers(picker);
  updateIngredientPicker(picker);
});

document.addEventListener("keydown", (event) => {
  if (event.target.closest("[data-ingredient-field]") && event.key === "Enter") {
    event.preventDefault();
    saveIngredientRow(event.target.closest("[data-ingredient-id]"));
    return;
  }
  if (event.key === "Escape" && document.querySelector("[data-review-picker]")) {
    removeReviewPicker();
    return;
  }
  if (event.key === "Escape" && document.querySelector("[data-modal-overlay]")) {
    navigate(`${state.category}/${state.view === "ingredients" ? "ingredients" : "recipes"}`);
    return;
  }
  if (!event.target.matches("[data-line-search]")) return;
  const picker = event.target.closest("[data-line-picker]");
  if (event.key === "ArrowDown") {
    event.preventDefault();
    picker.querySelector("[data-action='select-line-ingredient']")?.focus();
  } else if (event.key === "Escape") {
    picker.querySelector("[data-line-results]").hidden = true;
    event.target.setAttribute("aria-expanded", "false");
  }
});

document.addEventListener("change", (event) => {
  if (event.target.matches("[data-line-ingredient]")) updateRecipePreview();
});

document.addEventListener("submit", async (event) => {
  if (event.target.matches("[data-recipe-form]")) {
    event.preventDefault();
    if (!validateForm(event.target)) return;
    const payload = recipePayload(event.target);
    try {
      const result = state.recipe.id
        ? await api(`recipes/${state.recipe.id}`, { method: "PATCH", body: JSON.stringify(payload) })
        : await api("recipes", { method: "POST", body: JSON.stringify(payload) });
      state.recipe = result.recipe;
      showToast("Receta guardada con costos recalculados.");
      if (!location.hash.endsWith(`/${result.recipe.id}`)) navigate(`${state.category}/recipes/${result.recipe.id}`);
      else renderRecipeDetail();
    } catch (error) { showToast(error.message, "error"); }
  }
  if (event.target.matches("[data-ingredient-form]")) {
    event.preventDefault();
    if (!validateForm(event.target)) return;
    const values = Object.fromEntries(new FormData(event.target));
    const id = event.target.dataset.id;
    const payload = { ...values, category_slug: state.category };
    if (id && await confirmIngredientRename(state.ingredients.find((item) => String(item.id) === String(id)), values) !== "edit") return;
    try {
      await api(id ? `ingredients/${id}` : "ingredients", { method: id ? "PATCH" : "POST", body: JSON.stringify(payload) });
      state.ingredientDraft = null;
      showToast("Ingrediente guardado.");
      navigate(`${state.category}/ingredients`);
    } catch (error) { showToast(error.message, "error"); }
  }
  if (event.target.matches("[data-feedback-form]")) {
    event.preventDefault();
    const form = event.target;
    const values = Object.fromEntries(new FormData(form));
    const error = form.querySelector("[data-form-error]");
    error.textContent = "";
    if (!values.text.trim()) { error.textContent = "Escribe tu mensaje antes de enviarlo."; return; }
    const submit = form.querySelector("button[type='submit']");
    submit.disabled = true;
    try {
      await api("support/ticket", { method: "POST", body: JSON.stringify(values) });
      removeModal();
      showToast("Gracias. Recibimos tu mensaje.");
    } catch (requestError) {
      error.textContent = `${requestError.message} Tu mensaje sigue aquí.`;
      submit.disabled = false;
    }
    return;
  }
  if (event.target.matches("[data-support-form]")) {
    event.preventDefault();
    if (!validateForm(event.target)) return;
    const values = Object.fromEntries(new FormData(event.target));
    try {
      await api("support/ticket", { method: "POST", body: JSON.stringify(values) });
      removeModal();
      showToast(state.support.copy.help_confirmation);
    } catch (error) { event.target.querySelector("[data-form-error]").textContent = error.message; }
  }
  if (event.target.matches("[data-support-chat-form]")) {
    event.preventDefault();
    const form = event.target;
    const input = form.elements.message;
    const error = form.querySelector("[data-chat-error]");
    const message = input.value.trim();
    if (!message) return;
    error.textContent = "";
    appendChatMessage("user", message);
    input.value = "";
    const submit = form.querySelector("button[type='submit']");
    submit.disabled = true;
    try {
      const result = await api("support/chat", { method: "POST", body: JSON.stringify({ message, conversation_id: form.dataset.conversationId }) });
      form.dataset.conversationId = result.conversation_id;
      appendChatMessage("assistant", result.answer, { messageId: result.message_id });
    } catch (requestError) {
      error.textContent = requestError.message;
    } finally { submit.disabled = false; input.focus(); }
  }
});

window.addEventListener("hashchange", loadRoute);

(async function init() {
  try {
    const [categories, support] = await Promise.all([api("categories"), api("support/config")]);
    state.categories = categories.categories;
    state.support = support;
    const supportEntry = document.querySelector("[data-support-entry]");
    if (support.enabled && support.copy) {
      supportEntry.textContent = support.copy.help_button;
      supportEntry.hidden = false;
    }
    await loadReviews();
    if (!location.hash) location.hash = "#/bakery/recipes";
    else await loadRoute();
  } catch (error) {
    renderError(error);
  }
})();
