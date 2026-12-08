// =========================================
// Gemeinsame Teile der Seiten-Funktionen (Seiten-Metadaten, Sitemap)
// =========================================
// Ausgeführt von backend/site-server.mjs (der Ordner heißt noch "netlify", weil die
// Funktionen ursprünglich Netlify Edge Functions waren – sie laufen weiter auch dort).
//
// Umgebungsvariablen:
//   RECIPE_API          öffentliche Backend-Adresse für Bild-Links (Standard https://api.recipe777.com)
//   RECIPE_API_INTERNAL Adresse, über die die Daten geholt werden (auf dem Server
//                       http://127.0.0.1:3000 – kürzer als über das Internet)
//   RECIPE_EDGE_SECRET  derselbe Wert wie EDGE_SECRET in backend/.env: diese Anfragen
//                       zählen dann nicht zum Anfragelimit pro IP – sonst könnte ein
//                       Google-Crawl das Limit füllen und die Seiten kämen ohne Metadaten.

export const DEFAULT_API = "https://api.recipe777.com";
export const LANGS = ["de", "ru", "en"];
export const LOCALE = { de: "de_DE", ru: "ru_RU", en: "en_US" };

const env = (name) => {
  try {
    return globalThis.Netlify?.env.get(name) || "";
  } catch {
    return "";
  }
};

export const apiBase = () => (env("RECIPE_API") || DEFAULT_API).replace(/\/$/, "");
export const fetchBase = () => (env("RECIPE_API_INTERNAL") || apiBase()).replace(/\/$/, "");
export const edgeHeaders = () => {
  const secret = env("RECIPE_EDGE_SECRET");
  return secret ? { "X-Recipe777-Edge": secret } : {};
};

export const escAttr = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const langParam = (url) => (LANGS.includes(url.searchParams.get("lang")) ? url.searchParams.get("lang") : null);

// Kleiner Zwischenspeicher pro Edge-Instanz: Kategorien und Tags ändern sich
// selten, so kostet eine Seite meist nur eine Backend-Anfrage statt drei.
const cache = new Map();

export async function getJSON(path, { ttl = 0, timeout = 2500 } = {}) {
  const url = `${fetchBase()}${path}`;
  const hit = cache.get(url);
  if (ttl && hit && hit.until > Date.now()) return hit.data;

  const res = await fetch(url, {
    headers: edgeHeaders(),
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (ttl) {
    if (cache.size > 200) cache.clear();
    cache.set(url, { data, until: Date.now() + ttl * 1000 });
  }
  return data;
}

// Titel und Beschreibungen der Übersichtsseiten (gleich wie in js/i18n.js: title.*)
export const SEO = {
  de: {
    homeTitle: "Recipe777 – einfache Rezepte Schritt für Schritt",
    homeDesc:
      "Leckere, einfache Rezepte mit Schritt-für-Schritt-Anleitung, Kochmodus, Portionsrechner und Einkaufsliste – auf Deutsch, Russisch und Englisch.",
    recipesTitle: "Alle Rezepte nach Kategorien – Recipe777",
    recipesDesc:
      "Rezepte nach Kategorien: Suppen, Salate, Hauptgerichte, Desserts und mehr – mit Zeitangabe, Zutaten und Schritt-für-Schritt-Anleitung.",
    categoryTitle: (c) => `${c} – Rezepte | Recipe777`,
    categoryDesc: (c) => `${c}: einfache Rezepte mit Zutatenliste, Zeitangabe und Schritt-für-Schritt-Anleitung auf Recipe777.`,
    recipeTitle: (t) => `${t} – Rezept | Recipe777`,
  },
  ru: {
    homeTitle: "Recipe777 – простые рецепты с пошаговым приготовлением",
    homeDesc:
      "Вкусные простые рецепты с пошаговыми инструкциями, режимом готовки, пересчётом порций и списком покупок – на русском, немецком и английском.",
    recipesTitle: "Все рецепты по категориям – Recipe777",
    recipesDesc:
      "Рецепты по категориям: супы, салаты, основные блюда, десерты и другое – с временем приготовления, ингредиентами и пошаговыми инструкциями.",
    categoryTitle: (c) => `${c} – рецепты | Recipe777`,
    categoryDesc: (c) => `${c}: простые рецепты со списком ингредиентов, временем приготовления и пошаговыми инструкциями на Recipe777.`,
    recipeTitle: (t) => `${t} – рецепт | Recipe777`,
  },
  en: {
    homeTitle: "Recipe777 – easy step-by-step recipes",
    homeDesc:
      "Tasty, easy recipes with step-by-step instructions, cook mode, portion scaling and a shopping list – in English, German and Russian.",
    recipesTitle: "All recipes by category – Recipe777",
    recipesDesc:
      "Recipes by category: soups, salads, mains, desserts and more – with cooking time, ingredients and step-by-step instructions.",
    categoryTitle: (c) => `${c} Recipes | Recipe777`,
    categoryDesc: (c) => `${c}: easy recipes with ingredient list, cooking time and step-by-step instructions on Recipe777.`,
    recipeTitle: (t) => `${t} – Recipe | Recipe777`,
  },
};

// <head> umschreiben: lang, <title>, Beschreibung, canonical, hreflang, og:*, optional JSON-LD
export function injectHead(html, { lang, title, ogTitle, description, url, alternates = [], xDefault, type = "website", image, extra = [] }) {
  const tags = [
    `<meta name="description" content="${escAttr(description)}" />`,
    `<link rel="canonical" href="${escAttr(url)}" />`,
    ...alternates.map((a) => `<link rel="alternate" hreflang="${a.lang}" href="${escAttr(a.url)}" />`),
    ...(xDefault ? [`<link rel="alternate" hreflang="x-default" href="${escAttr(xDefault)}" />`] : []),
    `<meta property="og:type" content="${type}" />`,
    `<meta property="og:site_name" content="Recipe777" />`,
    `<meta property="og:locale" content="${LOCALE[lang] || "en_US"}" />`,
    ...alternates
      .filter((a) => a.lang !== lang)
      .map((a) => `<meta property="og:locale:alternate" content="${LOCALE[a.lang]}" />`),
    `<meta property="og:title" content="${escAttr(ogTitle || title)}" />`,
    `<meta property="og:description" content="${escAttr(description)}" />`,
    `<meta property="og:url" content="${escAttr(url)}" />`,
    ...(image
      ? [
          `<meta property="og:image" content="${escAttr(image.url)}" />`,
          `<meta property="og:image:type" content="image/jpeg" />`,
          `<meta property="og:image:width" content="${image.width}" />`,
          `<meta property="og:image:height" content="${image.height}" />`,
          `<meta property="og:image:alt" content="${escAttr(image.alt || ogTitle || title)}" />`,
          `<meta name="twitter:card" content="summary_large_image" />`,
        ]
      : []),
    ...extra,
  ].join("\n    ");

  return html
    .replace(/<html\b[^>]*>/i, `<html lang="${escAttr(lang)}">`)
    // Attribute (data-i18n) bleiben: die Seite setzt den Titel danach in der Sprache des Besuchers
    .replace(/(<title\b[^>]*>)[\s\S]*?(<\/title>)/i, (_, open, close) => `${open}${escAttr(title)}${close}`)
    .replace(/<meta\s+name="description"[^>]*>\s*/i, "")
    .replace(/<\/head>/i, `    ${tags}\n  </head>`);
}

// HTML-Antwort mit neuem Inhalt (Länge stimmt nicht mehr, Sprache dazu)
export function htmlResponse(response, html, lang) {
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.set("content-language", lang);
  return new Response(html, { status: response.status, headers });
}
