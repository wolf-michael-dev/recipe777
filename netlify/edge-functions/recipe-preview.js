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
// Gibt es das Rezept nicht (mehr), kommt die normale Seite mit Status 404.
// Klappt sonst etwas nicht (Backend weg), kommt einfach die normale Seite.
//
// Backend-Adresse und Zwischenspeicher: ../shared/seo.js

import { LANGS, SEO, apiBase, escAttr, getJSON, injectHead, htmlResponse, langParam } from "../shared/seo.js";

const PAGE_PATH = "/pages/recipe-detail.html";

// "Übersetzt aus …" (wie detail.translatedFrom.* in i18n.js)
const TRANSLATED_FROM = {
  de: { ru: "Aus dem Russischen übersetzt", en: "Aus dem Englischen übersetzt", de: "Aus dem Deutschen übersetzt", original: "Original ansehen" },
  ru: { de: "Переведено с немецкого", en: "Переведено с английского", ru: "Переведено с русского", original: "Посмотреть оригинал" },
  en: { de: "Translated from German", ru: "Translated from Russian", en: "Translated from English", original: "View original" },
};

const TEXT = {
  de: { min: "Min.", persons: "Pers.", ingredients: "Zutaten", instructions: "Zubereitung", step: "Schritt", more: "und mehr", fallback: "Rezept auf Recipe777" },
  ru: { min: "мин", persons: "порц.", ingredients: "Ингредиенты", instructions: "Приготовление", step: "Шаг", more: "и другое", fallback: "Рецепт на Recipe777" },
  en: { min: "min", persons: "servings", ingredients: "Ingredients", instructions: "Instructions", step: "Step", more: "and more", fallback: "Recipe on Recipe777" },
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
    // Nährwerte pro Portion (vom Admin eingetragen)
    nutrition: recipe.nutrition?.kcal != null
      ? {
          "@type": "NutritionInformation",
          servingSize: "1",
          calories: `${recipe.nutrition.kcal} kcal`,
          proteinContent: recipe.nutrition.protein != null ? `${recipe.nutrition.protein} g` : undefined,
          fatContent: recipe.nutrition.fat != null ? `${recipe.nutrition.fat} g` : undefined,
          carbohydrateContent: recipe.nutrition.carbs != null ? `${recipe.nutrition.carbs} g` : undefined,
        }
      : undefined,
    // Sterne in der Google-Suche – nur mit echten Bewertungen (backend/ratings.js)
    aggregateRating:
      recipe.ratingCount > 0 && recipe.ratingAvg
        ? { "@type": "AggregateRating", ratingValue: recipe.ratingAvg, ratingCount: recipe.ratingCount, bestRating: 5, worstRating: 1 }
        : undefined,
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

// Rezept schon im <body>: Titel, Bild, Zeit, Zutaten, Schritte – so sieht Google
// (und jeder Besucher, bevor JavaScript fertig ist) das ganze Rezept. Dasselbe
// Markup wie js/recipe-detail.js; das Skript baut danach alles neu auf
// (Portionen, Abhaken, Sprache des Besuchers).
export function prefillBody(html, recipe, api) {
  const t = TEXT[recipe.lang] || TEXT.en;
  const esc = escAttr;
  const check = `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
  // Automatische Titel ("Schritt 1") weglassen – die Nummer steht schon im Kreis
  const stepTitle = (title) => (!title || /^(Schritt|Step|Шаг)\s*\d+$/i.test(String(title).trim()) ? "" : title);
  const stepHTML = (step, i) => {
    const title = stepTitle(step.title);
    const label = `${t.step} ${i + 1}` + (title ? ` · ${title}` : "");
    return `<span class="step-label">${esc(label)}<svg class="step-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
            <span class="step-text">${esc(step.text)}</span>`;
  };

  let image = null;
  try {
    if (recipe.imageUrl) image = `${api}${new URL(recipe.imageUrl).pathname}`;
  } catch {}

  const ingredients = (recipe.ingredients || [])
    .filter(Boolean)
    .map(
      (ing, i) => `<button type="button" class="ingredient-item" data-ingr="${i}" aria-pressed="false">
            <span class="ingr-box" aria-hidden="true">${check}</span>
            <span class="ingr-text">${esc(ing)}</span>
          </button>`,
    )
    .join("");
  const steps = (recipe.instructions || [])
    .filter((step) => step && step.text)
    .map(
      (step, i) => `<button type="button" class="instruction-step" data-step="${i}" aria-pressed="false">
            ${stepHTML(step, i)}
          </button>`,
    )
    .join("");

  let out = html
    // data-i18n weg, sonst setzt i18n.js wieder "Lade Rezept…" ein
    .replace(/<h1([^>]*?)\sdata-i18n="detail\.loading"([^>]*)>[\s\S]*?<\/h1>/, `<h1$1$2>${esc(recipe.title || t.fallback)}</h1>`)
    .replace(/(<span id="detail-time">)-(<\/span>)/, `$1${esc(`${recipe.prepTime} ${t.min}`)}$2`)
    .replace(/(<span id="detail-portions">)-(<\/span>)/, `$1${esc(recipe.portions || 4)}$2`)
    .replace(/(<h2 class="section-title" data-i18n="detail\.ingredients">)[^<]*/, `$1${esc(t.ingredients)}`)
    .replace(/(<h2 class="section-title" data-i18n="detail\.instructions">)[^<]*/, `$1${esc(t.instructions)}`)
    .replace(/(<div class="ingredients-grid" id="detail-ingredients">)(<\/div>)/, `$1${ingredients}$2`)
    .replace(/(<div class="instructions-list" id="detail-instructions">)(<\/div>)/, `$1${steps}$2`);
  const from = TRANSLATED_FROM[recipe.lang]?.[recipe.sourceLang];
  if (recipe.translated && recipe.sourceLang !== recipe.lang && from) {
    const link = `recipe-detail.html?id=${encodeURIComponent(recipe.id)}&lang=${recipe.sourceLang}`;
    out = out.replace(
      /<span class="translated-from" id="detail-translated" hidden><\/span>/,
      `<span class="translated-from" id="detail-translated">🌐 ${esc(from)} · <a href="${esc(link)}" lang="${recipe.sourceLang}" hreflang="${recipe.sourceLang}">${esc(TRANSLATED_FROM[recipe.lang].original)}</a></span>`,
    );
  }
  if (image) {
    out = out.replace(
      /<img src="" alt="[^"]*" data-i18n-alt="detail\.imgAlt" id="detail-img"/,
      `<img src="${esc(image)}" alt="${esc(recipe.title || "")}" id="detail-img" fetchpriority="high"`,
    );
  }
  return out;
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
      // Alle Fotos (Titelbild zuerst), dazu das Vorschaubild im Querformat
      images: [full, ...(recipe.images || []).slice(1).map((u) => imageUrl({ imageUrl: u }, api)), preview].filter(Boolean),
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
    const html = prefillBody(injectMeta(await response.text(), meta), recipe, api);
    return htmlResponse(response, html, meta.lang);
  } catch (err) {
    // Rezept gelöscht oder nicht veröffentlicht: Status 404, damit Google die
    // Adresse aus der Suche nimmt (sonst "Soft 404"). Besucher sehen dieselbe
    // Seite wie bisher ("Rezept nicht gefunden" aus recipe-detail.js).
    if (err.message === "HTTP 404") {
      const headers = new Headers(response.headers);
      headers.delete("content-length");
      return new Response(await response.text(), { status: 404, headers });
    }
    console.log(`Rezept-Vorschau ${id}: ${err.message}`);
    return response;
  }
};

export const config = {
  path: ["/pages/recipe-detail.html", "/pages/recipe-detail"],
};
