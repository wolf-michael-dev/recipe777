// =========================================
// Vorschaubild für Link-Vorschauen: /preview/12.jpg
// =========================================
// Holt das JPEG (1200 × 630) vom Backend und liefert es über die
// Netlify-Domain aus – also per HTTPS, was WhatsApp & Co. erwarten,
// auch solange das Backend selbst nur HTTP hat.

const DEFAULT_API = "https://api.recipe777.com";

const apiBase = () => {
  try {
    return (globalThis.Netlify?.env.get("RECIPE_API") || DEFAULT_API).replace(/\/$/, "");
  } catch {
    return DEFAULT_API;
  }
};

export default async (request) => {
  const match = new URL(request.url).pathname.match(/^\/preview\/(\d+)\.jpg$/);
  if (!match) return new Response("Not found", { status: 404 });

  try {
    const res = await fetch(`${apiBase()}/api/recipes/${match[1]}/preview.jpg`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return new Response("Not found", { status: 404 });
    return new Response(res.body, {
      headers: {
        "content-type": "image/jpeg",
        "cache-control": "public, max-age=3600",
        "netlify-cdn-cache-control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return new Response("Backend nicht erreichbar", { status: 502 });
  }
};

export const config = {
  path: "/preview/*",
  cache: "manual",
};
