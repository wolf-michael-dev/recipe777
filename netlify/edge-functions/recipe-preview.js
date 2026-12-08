// =========================================
// Rezeptseite für Roboter: Link-Vorschau, Pinterest Rich Pins, Google
// =========================================
// Messenger, Pinterest & Co. lesen nur das HTML, kein JavaScript. Diese Netlify
// Edge Function läuft vor recipe-detail.html, holt das Rezept vom Backend und
// schreibt in den <head>:
//   - <title>, description, og:* (Vorschau in WhatsApp, Telegram, Pinterest, …)
//   - schema.org/Recipe als JSON-LD (Pinterest Rich Pins, Google-Rezeptsuche).
//     Pinterest liest die Seite regelmäßig neu – geänderte Rezepte werden dort
//     von selbst aktualisiert.
//   - canonical + hreflang: jede Sprache hat ihre eigene Adresse
//     /pages/recipe-detail.html?id=12&lang=de|ru|en
//     Nur Sprachen mit echter Übersetzung werden angeboten. Fehlt die Übersetzung
//     (die Seite zeigt dann das Original), zeigt canonical auf das Original.
// Klappt etwas nicht (Backend weg, falsche ID), kommt einfach die normale Seite.
//
// Backend-Adresse und Zwischenspeicher: ../shared/seo.js

import { LANGS, SEO, apiBase, getJSON, injectHead, htmlResponse, langParam } from "../shared/seo.js";

const PAGE_PATH = "/pages/recipe-detail.html";

const TEXT = {
  de: { min: "Min.", persons: "Pers.", ingredients: "Zutaten", more: "und mehr", fallback: "Rezept auf Recipe777" },
  ru: { min: "мин", persons: "порц.", ingredients: "Ингредиенты", more: "и другое", fallback: "Рецепт на Recipe777" },
  en: { min: "min", persons: "servings", ingredients: "Ingredients", more: "and more", fallback: "Recipe on Recipe777" },
};

// JSON in <script>: "</script>" im Rezepttext darf das Tag nicht beenden
const jsonForScript = (data) =>
  JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");

export const recipeUrl = (origin, id, lang) => `${origin}${PAGE_PATH}?id=${id}&lang=${lang}`;

// "2 reife Tomaten (oder …)" -> "2 reife Tomaten"
const shortIngredient = (s) => String(s).replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+/g, " ").trim();

const tagsOf = (recipe, tags) =>
  (recipe.tags || []).map((id) => tags.find((tag) => tag.id === id)).filter(Boolean);

export function describe(recipe, tags, lang) {
  const t = TEXT[lang] || TEXT.en;
  const tagTitles = tagsOf(recipe, tags).map((tag) => tag.titles?.[lang] || tag.id);
  const ingredients = (recipe.ingredients || []).map(shortIngredient).filter(Boolean);

  const parts = [`⏱ ${recipe.prepTime} ${t.min} · 👤 ${recipe.portions || 4} ${t.persons}`];
  if (tagTitles.length) parts.push(tagTitles.join(", "));
  let text = parts.join(" · ");
  if (ingredients.length) {
    text += `. ${t.ingredients}: ${ingredients.slice(0, 4).join(", ")}${ingredients.length > 4 ? ` ${t.more}` : ""}`;
  }
  return text.length > 200 ? `${text.slice(0, 197).trimEnd()}…` : text;
}

// Bild-URL immer über die Backend-Adresse (HTTPS), auch wenn das Backend hinter
// dem Proxy "http://" meldet
function imageUrl(recipe, api) {
  if (!recipe.imageUrl) return null;
  try {
    const { pathname } = new URL(recipe.imageUrl);
    // SVG nehmen Google & Pinterest nicht – dann bleibt nur das JPEG-Vorschaubild
    if (/\.svg$/i.test(pathname)) return null;
    return `${api}${pathname}`;
  } catch {
    return null;
  }
}

// schema.org/Recipe – Felder nach Google- und Pinterest-Vorgaben
export function recipeJsonLd(recipe, { tags = [], categories = [], description, url, images, origin }) {
  const lang = recipe.lang; // Sprache des Textes (bei fehlender Übersetzung das Original)
  const own = tagsOf(recipe, tags);
  const title = (tag) => tag.titles?.[lang] || tag.id;
  const category = categories.find((c) => c.id === recipe.category);
  const cuisine = own.filter((tag) => tag.kind === "cuisine").map(title);
  const keywords = own.filter((tag) => tag.kind !== "cuisine").map(title);

  const data = {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: recipe.title,
    description,
    image: images,
    url,
    inLanguage: lang,
    author: recipe.authorName
      ? { "@type": "Person", name: recipe.authorName }
      : { "@type": "Organization", name: "Recipe777", url: origin },
    datePublished: recipe.createdAt || undefined,
    totalTime: recipe.prepTime > 0 ? `PT${Math.round(recipe.prepTime)}M` : undefined,
    recipeYield: recipe.portions ? String(recipe.portions) : undefined,
    recipeCategory: category?.titles?.[lang] || undefined,
    recipeCuisine: cuisine.length ? cuisine.join(", ") : undefined,
    keywords: keywords.length ? keywords.join(", ") : undefined,
    recipeIngredient: (recipe.ingredients || []).filter(Boolean),
    recipeInstructions: (recipe.instructions || [])
      .filter((step) => step && step.text)
      .map((step) => ({ "@type": "HowToStep", ...(step.title ? { name: step.title } : {}), text: step.text })),
  };
  return JSON.parse(JSON.stringify(data)); // undefined-Felder entfernen
}

export function injectMeta(html, meta) {
  return injectHead(html, {
    ...meta,
    type: "article",
    image: { url: meta.image, width: 1200, height: 630, alt: meta.ogTitle },
    extra: meta.jsonLd ? [`<script type="application/ld+json">${jsonForScript(meta.jsonLd)}</script>`] : [],
  });
}

// Alles, was in den <head> kommt – getrennt vom Netlify-Teil, damit es lokal testbar ist
export function buildMeta(recipe, { tags, categories, requestedLang, origin, api }) {
  const id = recipe.id;
  const available = (recipe.languages || []).filter((l) => LANGS.includes(l));
  // Sprache dieser Adresse: gewünschte, falls übersetzt – sonst die des gezeigten Textes
  const lang = available.includes(requestedLang) ? requestedLang : recipe.lang;
  const url = recipeUrl(origin, id, lang);
  const alternates = available.map((l) => ({ lang: l, url: recipeUrl(origin, id, l) }));
  const defaultLang = available.includes(recipe.sourceLang) ? recipe.sourceLang : available[0];
  const description = describe(recipe, tags, recipe.lang);
  const preview = `${origin}/preview/${id}.jpg`; // über die eigene Domain, siehe recipe-preview-image.js
  const full = imageUrl(recipe, api);

  return {
    title: recipe.title ? SEO[lang].recipeTitle(recipe.title) : TEXT[lang].fallback,
    ogTitle: recipe.title || TEXT[lang].fallback, // Vorschau/Pinterest: nur der Rezeptname
    description,
    image: preview,
    url,
    lang,
    alternates,
    xDefault: defaultLang ? recipeUrl(origin, id, defaultLang) : null,
    jsonLd: recipeJsonLd(recipe, {
      tags,
      categories,
      description,
      url,
      origin,
      images: [full, preview].filter(Boolean),
    }),
  };
}

export default async (request, context) => {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const response = await context.next();

  if (!id || !/^\d+$/.test(id)) return response;
  if (!(response.headers.get("content-type") || "").includes("text/html")) return response;

  const requestedLang = langParam(url);
  const api = apiBase();

  try {
    const [recipe, tags, categories] = await Promise.all([
      getJSON(`/api/recipes/${id}?lang=${requestedLang || "en"}`),
      getJSON("/api/tags", { ttl: 300 }).catch(() => []),
      getJSON("/api/categories", { ttl: 300 }).catch(() => []),
    ]);

    const meta = buildMeta(recipe, { tags, categories, requestedLang, origin: url.origin, api });
    return htmlResponse(response, injectMeta(await response.text(), meta), meta.lang);
  } catch (err) {
    console.log(`Rezept-Vorschau ${id}: ${err.message}`);
    return response;
  }
};

export const config = {
  path: ["/pages/recipe-detail.html", "/pages/recipe-detail"],
};
