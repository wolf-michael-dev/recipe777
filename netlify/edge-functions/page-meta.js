// =========================================
// Metadaten für Startseite, Kategorienübersicht und Kategorieseiten
// =========================================
// Wie recipe-preview.js für Rezepte: Titel, Beschreibung, canonical, hreflang
// und og:* stehen schon im HTML, in der Sprache aus ?lang=de|ru|en.
// Ohne ?lang= ist es die Adresse für alle Sprachen (x-default, Texte auf Englisch –
// so sieht auch Google die Seite, der Besucher bekommt seine eigene Sprache).

import { LANGS, SEO, getJSON, injectHead, htmlResponse, langParam } from "../shared/seo.js";

// Seite -> Pfad ohne Sprache (feste Schreibweise für canonical)
function pageOf(url) {
  const p = url.pathname.replace(/\/index\.html$/, "/");
  if (p === "/") return { kind: "home", path: "/" };
  if (/^\/pages\/recipes(\.html)?$/.test(p)) return { kind: "recipes", path: "/pages/recipes.html" };
  if (/^\/pages\/category(\.html)?$/.test(p)) {
    const cat = url.searchParams.get("cat");
    if (!cat || !/^[a-z0-9-]{1,40}$/.test(cat)) return null;
    return { kind: "category", path: `/pages/category.html?cat=${cat}`, cat };
  }
  return null;
}

const withLang = (origin, path, lang) => `${origin}${path}${lang ? `${path.includes("?") ? "&" : "?"}lang=${lang}` : ""}`;

export async function buildPageMeta(page, { lang, origin, categories = [] }) {
  const textLang = lang || "en";
  const t = SEO[textLang];
  let title, description;

  if (page.kind === "home") {
    title = t.homeTitle;
    description = t.homeDesc;
  } else if (page.kind === "recipes") {
    title = t.recipesTitle;
    description = t.recipesDesc;
  } else {
    const category = categories.find((c) => c.id === page.cat);
    if (!category) return null;
    const name = category.titles?.[textLang] || category.titles?.en || category.id;
    title = t.categoryTitle(name);
    description = t.categoryDesc(name);
  }

  return {
    lang: textLang,
    title,
    description,
    url: withLang(origin, page.path, lang),
    alternates: LANGS.map((l) => ({ lang: l, url: withLang(origin, page.path, l) })),
    xDefault: withLang(origin, page.path, null),
  };
}

export default async (request, context) => {
  const url = new URL(request.url);
  const page = pageOf(url);
  const response = await context.next();
  if (!page || !(response.headers.get("content-type") || "").includes("text/html")) return response;

  try {
    const categories = page.kind === "category" ? await getJSON("/api/categories", { ttl: 300 }) : [];
    const meta = await buildPageMeta(page, { lang: langParam(url), origin: url.origin, categories });
    if (!meta) return response; // unbekannte Kategorie: Seite wie sie ist
    return htmlResponse(response, injectHead(await response.text(), meta), meta.lang);
  } catch (err) {
    console.log(`Seiten-Metadaten ${url.pathname}: ${err.message}`);
    return response;
  }
};

export const config = {
  path: ["/", "/index.html", "/pages/recipes.html", "/pages/recipes", "/pages/category.html", "/pages/category"],
};
