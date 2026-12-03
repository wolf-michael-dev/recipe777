// =========================================
// Link-Vorschau für Rezepte (WhatsApp, Telegram, iMessage, Facebook, …)
// =========================================
// Messenger lesen nur das HTML, kein JavaScript. Diese Netlify Edge Function
// läuft vor recipe-detail.html, holt das Rezept vom Backend und schreibt
// Titel, Kurzbeschreibung und Vorschaubild als <meta property="og:…"> in den <head>.
// Klappt etwas nicht (Backend weg, falsche ID), kommt einfach die normale Seite.
//
// Backend-Adresse: Netlify-Umgebungsvariable RECIPE_API, sonst der Server unten.

const DEFAULT_API = "http://92.5.12.17:3000";
const LANGS = ["de", "ru", "en"];

const TEXT = {
  de: { min: "Min.", persons: "Pers.", ingredients: "Zutaten", more: "und mehr", fallback: "Rezept auf Recipe777" },
  ru: { min: "мин", persons: "порц.", ingredients: "Ингредиенты", more: "и другое", fallback: "Рецепт на Recipe777" },
  en: { min: "min", persons: "servings", ingredients: "Ingredients", more: "and more", fallback: "Recipe on Recipe777" },
};

const apiBase = () => {
  try {
    return (globalThis.Netlify?.env.get("RECIPE_API") || DEFAULT_API).replace(/\/$/, "");
  } catch {
    return DEFAULT_API;
  }
};

const escAttr = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

async function getJSON(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// "2 reife Tomaten (oder …)" -> "2 reife Tomaten"
const shortIngredient = (s) => String(s).replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+/g, " ").trim();

export function describe(recipe, tags, lang) {
  const t = TEXT[lang] || TEXT.en;
  const tagTitles = (recipe.tags || [])
    .map((id) => tags.find((tag) => tag.id === id))
    .filter(Boolean)
    .map((tag) => tag.titles?.[lang] || tag.id);
  const ingredients = (recipe.ingredients || []).map(shortIngredient).filter(Boolean);

  const parts = [`⏱ ${recipe.prepTime} ${t.min} · 👤 ${recipe.portions || 4} ${t.persons}`];
  if (tagTitles.length) parts.push(tagTitles.join(", "));
  let text = parts.join(" · ");
  if (ingredients.length) {
    text += `. ${t.ingredients}: ${ingredients.slice(0, 4).join(", ")}${ingredients.length > 4 ? ` ${t.more}` : ""}`;
  }
  return text.length > 200 ? `${text.slice(0, 197).trimEnd()}…` : text;
}

export function injectMeta(html, { title, description, image, url, lang }) {
  const locale = { de: "de_DE", ru: "ru_RU", en: "en_US" }[lang] || "en_US";
  const tags = [
    `<meta name="description" content="${escAttr(description)}" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:site_name" content="Recipe777" />`,
    `<meta property="og:locale" content="${locale}" />`,
    `<meta property="og:title" content="${escAttr(title)}" />`,
    `<meta property="og:description" content="${escAttr(description)}" />`,
    `<meta property="og:url" content="${escAttr(url)}" />`,
    `<meta property="og:image" content="${escAttr(image)}" />`,
    `<meta property="og:image:type" content="image/jpeg" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escAttr(title)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join("\n    ");

  return html
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, `<title>${escAttr(title)} - Recipe777</title>`)
    .replace(/<\/head>/i, `    ${tags}\n  </head>`);
}

export default async (request, context) => {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const response = await context.next();

  if (!id || !/^\d+$/.test(id)) return response;
  if (!(response.headers.get("content-type") || "").includes("text/html")) return response;

  const lang = LANGS.includes(url.searchParams.get("lang")) ? url.searchParams.get("lang") : "en";
  const api = apiBase();

  try {
    const [recipe, tags] = await Promise.all([
      getJSON(`${api}/api/recipes/${id}?lang=${lang}`),
      getJSON(`${api}/api/tags`).catch(() => []),
    ]);

    const pageUrl = new URL(url);
    pageUrl.search = `?id=${id}&lang=${lang}`;

    const html = injectMeta(await response.text(), {
      title: recipe.title || (TEXT[lang] || TEXT.en).fallback,
      description: describe(recipe, tags, lang),
      // Bild über die eigene Domain (HTTPS), siehe recipe-preview-image.js
      image: `${url.origin}/preview/${id}.jpg`,
      url: pageUrl.toString(),
      lang,
    });

    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.set("content-language", lang);
    return new Response(html, { status: response.status, headers });
  } catch (err) {
    console.log(`Rezept-Vorschau ${id}: ${err.message}`);
    return response;
  }
};

export const config = {
  path: ["/pages/recipe-detail.html", "/pages/recipe-detail"],
};
