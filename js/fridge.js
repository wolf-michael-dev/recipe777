// =========================================
// "Was koche ich aus dem, was da ist?" (pages/fridge.html)
// =========================================
// Man tippt Produkte ein (Chips), die Seite sucht Rezepte, bei denen möglichst
// viele Zutaten schon da sind, und zeigt, was fehlt. Alles im Browser:
// /api/recipes liefert die Zutaten in der aktuellen Sprache.
//
// Erkennung: ein Produkt passt zu einer Zutat, wenn ein Wort der Zutat mit dem
// Wortstamm des Produkts beginnt ("картошка" -> "карто" passt zu "картофелины",
// "Kartoffel" zu "Kartoffeln"). Grundzutaten (Salz, Pfeffer, Öl, …) zählen nicht
// als "fehlt".
(function () {
  const KEY = "recipe777.fridge";

  document.addEventListener("DOMContentLoaded", async () => {
    const page = document.getElementById("fridge-page");
    if (!page) return;
    const { esc, normalize } = RecipeUI;
    const t = I18N.t;

    const chipsEl = document.getElementById("fridge-chips");
    const form = document.getElementById("fridge-form");
    const input = document.getElementById("fridge-input");
    const suggestEl = document.getElementById("fridge-suggest");
    const resultsEl = document.getElementById("fridge-results");

    let have = [];
    try {
      have = JSON.parse(localStorage.getItem(KEY)) || [];
    } catch {
      have = [];
    }
    let recipes = null;

    const save = () => {
      try {
        localStorage.setItem(KEY, JSON.stringify(have));
      } catch {
        /* ignorieren */
      }
    };

    const stem = (word) => {
      const w = normalize(word).trim();
      if (w.length <= 3) return w;
      if (w.length <= 5) return w.slice(0, w.length - 1);
      return w.slice(0, Math.max(5, Math.ceil(w.length * 0.6)));
    };

    // Grundzutaten: kurze Wörter müssen genau passen ("öl" ≠ "Oliven"), längere am Wortanfang
    const pantry = t("fridge.pantry").split(",").map((w) => normalize(w).trim()).filter(Boolean);
    const wordsOf = (text) => normalize(text).split(/[^\p{L}]+/u).filter(Boolean);
    const hits = (text, stems) => wordsOf(text).some((w) => stems.some((s) => w.startsWith(s)));
    const pantryWord = (w) => pantry.some((p) => (p.length < 4 ? w === p : w.startsWith(p)));
    // "Salz, Pfeffer", "Öl zum Braten", "1 Prise Salz" – zählen nicht als fehlend
    const isPantry = (text) =>
      wordsOf(text).some(pantryWord) && (!/\d/.test(text) || /prise|щепот|pinch/i.test(text));

    function renderChips() {
      chipsEl.innerHTML = have
        .map(
          (p, i) => `<span class="fridge-chip">${esc(p)}<button type="button" data-remove="${i}" aria-label="${esc(t("fridge.remove", { name: p }))}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></span>`
        )
        .join("");
      const sugg = t("fridge.suggest")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s && !have.some((h) => normalize(h) === normalize(s)));
      suggestEl.innerHTML = sugg
        .map((s) => `<button type="button" class="spin-chip" data-add="${esc(s)}">+ ${esc(s)}</button>`)
        .join("");
    }

    function results() {
      const stems = have.map(stem).filter(Boolean);
      if (!stems.length) return [];
      return recipes
        .map((r) => {
          const lines = (r.ingredients || []).map((text, i) => ({ text, i, pantry: isPantry(text) }));
          const main = lines.filter((l) => !l.pantry);
          const got = main.filter((l) => hits(l.text, stems));
          const missing = main.filter((l) => !hits(l.text, stems));
          return { r, got: got.length, total: main.length, missing };
        })
        .filter((x) => x.got > 0)
        .sort((a, b) => a.missing.length - b.missing.length || b.got - a.got || a.r.prepTime - b.r.prepTime);
    }

    // "2 моркови" -> "моркови" (Menge weglassen, kürzer für die Liste)
    const shortName = (text) =>
      text
        .replace(/\(.*?\)/g, "")
        .replace(/^[\d\s.,/½¼¾⅓⅔–-]+(?:(?:g|kg|ml|l|el|tl|г|кг|мл|л|ст\.\s?л\.|ч\.\s?л\.|tbsp|tsp)(?![\p{L}])\.?)?\s*/iu, "")
        .trim();

    function render() {
      renderChips();
      if (!recipes) return;
      if (!have.length) {
        resultsEl.innerHTML = `<div class="search-empty"><span class="fridge-empty-icon" aria-hidden="true">🧊</span>
          <p class="search-empty-title">${esc(t("fridge.emptyTitle"))}</p>
          <p class="search-empty-hint">${esc(t("fridge.emptyHint"))}</p></div>`;
        return;
      }
      const list = results();
      if (!list.length) {
        resultsEl.innerHTML = `<div class="search-empty"><span class="fridge-empty-icon" aria-hidden="true">🤔</span>
          <p class="search-empty-title">${esc(t("fridge.noneTitle"))}</p>
          <p class="search-empty-hint">${esc(t("fridge.noneHint"))}</p></div>`;
        return;
      }
      resultsEl.innerHTML = list
        .map(({ r, got, total, missing }) => {
          const ready = missing.length === 0;
          return `
          <div class="fridge-result">
            ${RecipeUI.listCardHTML(r, "")}
            <div class="fridge-match${ready ? " ready" : ""}">
              <div class="fridge-bar" aria-hidden="true"><span style="width:${Math.round((got / Math.max(total, 1)) * 100)}%"></span></div>
              <p class="fridge-score">${esc(ready ? t("fridge.allThere") : t("fridge.score", { got, total }))}</p>
              ${
                ready
                  ? ""
                  : `<p class="fridge-missing"><span>${esc(t("fridge.missing"))}</span> ${esc(missing.map((m) => shortName(m.text)).join(", "))}</p>
                     <button type="button" class="shop-add-btn" data-shop="${r.id}">
                       <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11.2a2 2 0 002 1.6h7.7a2 2 0 002-1.5L21 8H6.2M10 21h.01M17 21h.01"/></svg>
                       <span>${esc(t("fridge.addMissing", { n: missing.length }))}</span></button>`
              }
            </div>
          </div>`;
        })
        .join("");
      RecipeUI.syncFavButtons?.();
    }

    function addProducts(text) {
      // "Eier, Milch" -> zwei Chips
      text
        .split(/[,;]+/)
        .map((s) => s.trim().slice(0, 40))
        .filter(Boolean)
        .forEach((p) => {
          if (!have.some((h) => normalize(h) === normalize(p))) have.push(p);
        });
      have = have.slice(-30);
      save();
      render();
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      addProducts(input.value);
      input.value = "";
    });

    chipsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove]");
      if (!btn) return;
      have.splice(Number(btn.dataset.remove), 1);
      save();
      render();
    });

    suggestEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-add]");
      if (btn) addProducts(btn.dataset.add);
    });

    document.getElementById("fridge-clear")?.addEventListener("click", () => {
      have = [];
      save();
      render();
    });

    resultsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-shop]");
      if (!btn || !window.Shopping) return;
      const id = Number(btn.dataset.shop);
      const item = results().find((x) => x.r.id === id);
      if (!item) return;
      const n = Shopping.add(item.r, item.missing.map((m) => m.i), 1, item.r.portions);
      btn.querySelector("span").textContent = n ? t("shop.added", { n }) : t("shop.alreadyThere");
      btn.disabled = true;
    });

    renderChips();
    resultsEl.innerHTML = RecipeUI.loadingHTML(2);
    try {
      const res = await fetch(`${API_BASE}/api/recipes?lang=${I18N.lang}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      recipes = await res.json();
      await RecipeUI.loadCategories().catch(() => {});
      render();
    } catch (err) {
      console.error("Kühlschrank:", err);
      resultsEl.innerHTML = RecipeUI.errorHTML();
    }
  });
})();
