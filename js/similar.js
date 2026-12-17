// =========================================
// "Das könnte dir auch schmecken" (Seite recipe-detail.html)
// =========================================
// Bis zu 4 ähnliche Rezepte unter dem Rezept. Berechnet im Browser aus der
// normalen Rezeptliste (/api/recipes – enthält Kategorie, Tags und Zutaten):
//   gleiche Kategorie +3, jeder gemeinsame Tag +2, jede gemeinsame Zutat +1
// Bei Gleichstand gewinnt das beliebtere Rezept (Likes, dann Aufrufe).
(function () {
  // Wörter, die in fast jeder Zutatenliste stehen und nichts über das Gericht sagen
  const STOP = new Set(
    (
      "salz pfeffer zucker wasser öl olivenöl butter prise etwas nach geschmack frisch frische frischer gemahlen gemahlener " +
      "stück stücke esslöffel teelöffel gramm liter tasse dose zum servieren optional " +
      "salt pepper sugar water oil olive butter pinch some taste fresh ground piece pieces tablespoon teaspoon cup can serving " +
      "соль перец сахар вода масло растительное оливковое сливочное щепотка по вкусу свежий свежая свежие молотый штука " +
      "столовая ложка ложки чайная стакан банка для подачи"
    ).split(" ")
  );

  // "2 EL Olivenöl (extra vergine)" -> ["olivenöl", "extra", "vergine"] ohne Füllwörter
  function words(text) {
    return RecipeUI.normalize(String(text))
      .replace(/\(.*?\)/g, " ")
      .split(/[^\p{L}]+/u)
      .filter((w) => w.length >= 4 && !STOP.has(w));
  }

  function keySet(recipe) {
    const set = new Set();
    (recipe.ingredients || []).forEach((ing) => {
      // Pro Zutat reicht das längste Wort ("Quark", "Hähnchenbrust") als Kennzeichen
      const w = words(ing).sort((a, b) => b.length - a.length)[0];
      if (w) set.add(w);
    });
    return set;
  }

  function score(a, aKeys, b) {
    let s = a.category && a.category === b.category ? 3 : 0;
    const tags = new Set(a.tags || []);
    (b.tags || []).forEach((t) => tags.has(t) && (s += 2));
    keySet(b).forEach((k) => aKeys.has(k) && (s += 1));
    return s;
  }

  async function init(recipe, section) {
    if (!section) return;
    try {
      const res = await fetch(`${API_BASE}/api/recipes?lang=${I18N.lang}`);
      if (!res.ok) return;
      const all = await res.json();
      const keys = keySet(recipe);
      const picks = all
        .filter((r) => String(r.id) !== String(recipe.id))
        .map((r) => ({ r, s: score(recipe, keys, r) }))
        .filter((x) => x.s >= 2)
        .sort((x, y) => y.s - x.s || (y.r.likes || 0) - (x.r.likes || 0) || (y.r.views || 0) - (x.r.views || 0))
        .slice(0, 4)
        .map((x) => x.r);
      if (!picks.length) return;
      await RecipeUI.loadCategories().catch(() => {}); // Kategorie-Chips mit Titel
      section.querySelector(".similar-list").innerHTML = picks.map((r) => RecipeUI.listCardHTML(r, "")).join("");
      section.hidden = false;
    } catch (err) {
      console.warn("Ähnliche Rezepte:", err);
    }
  }

  window.SimilarRecipes = { init };
})();
