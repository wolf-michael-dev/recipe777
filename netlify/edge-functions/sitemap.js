// =========================================
// /sitemap.xml – Startseite, Kategorien und alle Rezepte in allen Sprachen
// =========================================
// Für Google & Co.: jede Sprachversion als eigene Adresse, mit hreflang-Verweisen
// auf die anderen Sprachen. Wird aus dem Backend gebaut und eine Stunde
// zwischengespeichert – neue Rezepte und Kategorien stehen also von selbst drin.

import { LANGS, getJSON } from "../shared/seo.js";
import { recipeUrl } from "./recipe-preview.js";

const escXml = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);

const withLang = (origin, path, lang) => `${origin}${path}${lang ? `${path.includes("?") ? "&" : "?"}lang=${lang}` : ""}`;

// Eine Gruppe = dieselbe Seite in mehreren Sprachen (+ optional x-default)
function group(urls, xDefault, lastmod) {
  const links = [
    ...urls.map(({ lang, url }) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${escXml(url)}"/>`),
    ...(xDefault ? [`    <xhtml:link rel="alternate" hreflang="x-default" href="${escXml(xDefault)}"/>`] : []),
  ].join("\n");
  const mod = lastmod ? `\n    <lastmod>${escXml(lastmod)}</lastmod>` : "";
  return urls.map(({ url }) => `  <url>\n    <loc>${escXml(url)}</loc>${mod}\n${links}\n  </url>`);
}

export function buildSitemap(recipes, origin, categories = []) {
  const entries = [];

  // Übersichtsseiten: alle drei Sprachen, ohne ?lang= = x-default
  // (nur Kategorien mit mindestens einem Rezept – leere Seiten mag Google nicht)
  const used = categories.filter((c) => recipes.some((r) => r.category === c.id));
  const pages = ["/", "/pages/recipes.html", ...used.map((c) => `/pages/category.html?cat=${encodeURIComponent(c.id)}`)];
  for (const path of pages) {
    entries.push(...group(LANGS.map((l) => ({ lang: l, url: withLang(origin, path, l) })), withLang(origin, path, null)));
  }

  // Rezepte: nur Sprachen mit echter Übersetzung
  for (const recipe of recipes) {
    const langs = (recipe.languages || []).filter((l) => LANGS.includes(l));
    if (!langs.length) continue;
    const xDefault = langs.includes(recipe.sourceLang) ? recipeUrl(origin, recipe.id, recipe.sourceLang) : null;
    const lastmod = /^\d{4}-\d{2}-\d{2}/.test(recipe.createdAt || "") ? recipe.createdAt.slice(0, 10) : null;
    entries.push(...group(langs.map((l) => ({ lang: l, url: recipeUrl(origin, recipe.id, l) })), xDefault, lastmod));
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join("\n")}
</urlset>
`;
}

export default async (request) => {
  const origin = new URL(request.url).origin;
  try {
    const [recipes, categories] = await Promise.all([
      getJSON("/api/recipes", { timeout: 5000 }),
      getJSON("/api/categories", { ttl: 300 }).catch(() => []),
    ]);
    return new Response(buildSitemap(recipes, origin, categories), {
      headers: {
        "content-type": "application/xml; charset=utf-8",
        "cache-control": "public, max-age=3600",
        "netlify-cdn-cache-control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    });
  } catch (err) {
    console.log(`Sitemap: ${err.message}`);
    return new Response("Backend nicht erreichbar", { status: 502 });
  }
};

export const config = {
  path: "/sitemap.xml",
  cache: "manual",
};
