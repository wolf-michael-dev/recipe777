// =========================================
// Einkaufsliste
// =========================================
// Speicher (localStorage "recipe777.shopping"), gemeinsam für alle Seiten:
//   { recipes: [{ id, factor, portions, idx: [Zutat-Nr., …] }],
//     custom:  [{ id, text }],                  – selbst eingetippte Einträge
//     checked: ["<rezept>:<nr>", "c:<id>", …] }   – schon im Wagen
// Gespeichert werden nur Rezept-ID + Zutat-Nummer, nicht der Text. Deshalb kann
// die Liste in jeder Sprache angezeigt werden: Die Seite holt die Zutaten in der
// gewählten Sprache und rechnet sie mit `factor` (Portionen) um.
//
//   Shopping.add(recipe, idxList, factor, portions) -> Anzahl neuer Zutaten
//   Shopping.count()                               -> offene Einträge
//   Shopping.onChange(fn)                          -> auch bei Änderung in anderem Tab
//
// Auf pages/shopping.html (Element #shopping-page) baut dieselbe Datei die Seite.
(function () {
  const KEY = "recipe777.shopping";
  const listeners = new Set();

  function read() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.recipes)) {
        return { recipes: d.recipes, custom: d.custom || [], checked: d.checked || [] };
      }
    } catch {
      /* kaputt oder blockiert */
    }
    return { recipes: [], custom: [], checked: [] };
  }

  function write(d) {
    try {
      if (!d.recipes.length && !d.custom.length) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify(d));
    } catch {
      /* privater Modus */
    }
    listeners.forEach((fn) => fn());
  }

  function add(recipe, idxList, factor, portions) {
    const d = read();
    const entry = d.recipes.find((r) => r.id === recipe.id);
    let added = idxList.length;
    if (entry) {
      added = idxList.filter((i) => !entry.idx.includes(i)).length;
      entry.idx = [...new Set([...entry.idx, ...idxList])].sort((a, b) => a - b);
      entry.factor = factor;
      entry.portions = portions;
      // erneut hinzugefügt = wieder offen
      d.checked = d.checked.filter((k) => !idxList.some((i) => k === `${recipe.id}:${i}`));
    } else {
      d.recipes.push({ id: recipe.id, factor, portions, idx: [...idxList] });
    }
    write(d);
    return added;
  }

  function count() {
    const d = read();
    const total = d.recipes.reduce((n, r) => n + r.idx.length, 0) + d.custom.length;
    return Math.max(0, total - d.checked.length);
  }

  window.addEventListener("storage", (e) => {
    if (e.key === KEY) listeners.forEach((fn) => fn());
  });

  window.Shopping = { read, write, add, count, onChange: (fn) => listeners.add(fn) };

  // =========================================
  // Seite pages/shopping.html
  // =========================================
  document.addEventListener("DOMContentLoaded", () => {
    const page = document.getElementById("shopping-page");
    if (!page) return;
    const { esc } = RecipeUI;
    const t = I18N.t;

    const listEl = document.getElementById("shop-list");
    const recipesEl = document.getElementById("shop-recipes");
    const langEl = document.getElementById("shop-langs");
    const actionsEl = document.getElementById("shop-actions");
    const form = document.getElementById("shop-add");
    const input = document.getElementById("shop-input");
    const statusEl = document.getElementById("shop-status");

    let listLang = I18N.lang;
    const cache = {}; // Sprache -> { id: rezept }
    let lines = [];

    // Sprachwahl: "Liste auf Deutsch / Русский / English"
    langEl.innerHTML = I18N.supported
      .map(
        (code) =>
          `<button type="button" class="spin-chip" data-lang="${code}" lang="${code}" aria-pressed="${code === listLang}">${esc(I18N.names[code])}</button>`
      )
      .join("");

    async function recipesIn(lang) {
      if (cache[lang]) return cache[lang];
      const res = await fetch(`${API_BASE}/api/recipes?lang=${lang}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      cache[lang] = Object.fromEntries((await res.json()).map((r) => [r.id, r]));
      return cache[lang];
    }

    // "500 g Zwiebeln" -> { qty: 500, unit: "g", rest: "zwiebeln" } zum Zusammenzählen
    const UNIT = "g|kg|ml|l|el|tl|г|кг|мл|л|ст\\.\\s?л\\.|ч\\.\\s?л\\.|tbsp|tsp";
    const LINE_RE = new RegExp(`^(\\d+(?:[.,]\\d+)?|\\d*[½¼¾])\\s*(?:(${UNIT})(?![\\p{L}]))?\\s+(.+)$`, "iu");

    function splitLine(text) {
      const m = text.match(LINE_RE);
      if (!m) return null;
      return { qty: Portions.parse(m[1]), unit: (m[2] || "").toLowerCase().replace(/\s/g, ""), unitRaw: m[2] || "", rest: m[3] };
    }

    function build(byId) {
      const d = read();
      const out = [];
      const add = (text, key, recipeTitle) => {
        const parts = splitLine(text);
        const mergeKey = parts ? `${parts.unit}|${parts.rest.toLowerCase()}` : `=${text.toLowerCase()}`;
        let line = out.find((l) => l.mergeKey === mergeKey);
        if (line) {
          line.keys.push(key);
          if (recipeTitle && !line.from.includes(recipeTitle)) line.from.push(recipeTitle);
          if (parts && line.parts) {
            line.parts.qty += parts.qty;
            const metric = /^(g|kg|ml|l|г|кг|мл|л)$/.test(parts.unit);
            line.text = `${Portions.format(line.parts.qty, metric)}${parts.unitRaw ? " " + parts.unitRaw : ""} ${parts.rest}`;
          }
          return;
        }
        out.push({ mergeKey, text, parts, keys: [key], from: recipeTitle ? [recipeTitle] : [] });
      };

      for (const r of d.recipes) {
        const rec = byId[r.id];
        if (!rec) continue; // Rezept gelöscht
        for (const i of r.idx) {
          const ing = rec.ingredients?.[i];
          if (ing) add(Portions.scaleText(ing, r.factor || 1), `${r.id}:${i}`, rec.title);
        }
      }
      for (const c of d.custom) add(c.text, `c:${c.id}`, null);

      const checked = new Set(d.checked);
      out.forEach((l) => (l.done = l.keys.every((k) => checked.has(k))));
      // Offene nach Supermarkt-Abteilung (js/aisles.js), erledigte ganz nach unten
      out.forEach((l) => (l.aisle = window.Aisles ? Aisles.aisleOf(l.parts ? l.parts.rest : l.text) : "other"));
      const open = out.filter((l) => !l.done).sort((a, b) => (window.Aisles ? Aisles.order(a.aisle) - Aisles.order(b.aisle) : 0));
      return [...open, ...out.filter((l) => l.done)];
    }

    function emptyHTML() {
      return `
        <div class="search-empty shop-empty">
          <span class="shop-empty-icon" aria-hidden="true">🛒</span>
          <p class="search-empty-title">${esc(t("shop.emptyTitle"))}</p>
          <p class="search-empty-hint">${esc(t("shop.emptyHint"))}</p>
          <a class="fav-browse" href="recipes.html">${esc(t("fav.browse"))}</a>
        </div>`;
    }

    async function render() {
      const d = read();
      let byId;
      try {
        byId = d.recipes.length ? await recipesIn(listLang) : {};
      } catch (err) {
        console.error("Einkaufsliste:", err);
        listEl.innerHTML = RecipeUI.errorHTML();
        return;
      }
      lines = build(byId);
      const open = lines.filter((l) => !l.done).length;

      listEl.setAttribute("lang", listLang);
      // Überschrift, sobald eine neue Abteilung beginnt (erledigte: "Im Wagen")
      const headFor = (l, n) => {
        const prev = lines[n - 1];
        const group = l.done ? "done" : l.aisle;
        if (prev && (prev.done ? "done" : prev.aisle) === group) return "";
        const icon = l.done ? "✅" : window.Aisles?.list.find((a) => a.id === l.aisle)?.icon || "🛒";
        return `<li class="shop-aisle" role="presentation"><span aria-hidden="true">${icon}</span> ${esc(I18N.tIn(listLang, `aisle.${group}`))}</li>`;
      };
      listEl.innerHTML = lines.length
        ? lines
            .map(
              (l, n) => `${headFor(l, n)}
          <li><button type="button" class="shop-item${l.done ? " done" : ""}" data-line="${n}" aria-pressed="${l.done}">
            <span class="cook-ingr-box"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
            <span class="shop-item-text">
              <span>${esc(l.text)}</span>
              ${l.from.length ? `<span class="shop-item-from">${esc(l.from.join(" · "))}</span>` : ""}
            </span>
          </button></li>`
            )
            .join("")
        : "";
      if (!lines.length) listEl.innerHTML = `<li>${emptyHTML()}</li>`;

      statusEl.hidden = !lines.length;
      statusEl.textContent = open ? t("shop.open", { n: open }) : t("shop.allDone");
      actionsEl.hidden = !lines.length;

      // Rezepte, aus denen die Liste stammt
      const ui = await recipesIn(I18N.lang).catch(() => byId);
      recipesEl.innerHTML = d.recipes
        .filter((r) => ui[r.id])
        .map(
          (r) => `
          <span class="shop-recipe">
            <a href="recipe-detail.html?id=${r.id}&lang=${I18N.lang}">${esc(ui[r.id].title)}</a>
            <span class="shop-recipe-meta">${r.portions ? `${r.portions} ${esc(t("unit.persons"))}` : ""}</span>
            <button type="button" class="shop-recipe-remove" data-remove="${r.id}" aria-label="${esc(t("shop.removeRecipe", { title: ui[r.id].title }))}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
          </span>`
        )
        .join("");
      recipesEl.parentElement.hidden = !d.recipes.length;
    }

    // Text zum Teilen – Überschrift in der Sprache der Liste
    function shareText() {
      const open = lines.filter((l) => !l.done);
      const items = (open.length ? open : lines).map((l) => `• ${l.text}`).join("\n");
      return `🛒 ${I18N.tIn(listLang, "shop.title")}\n\n${items}\n\n— Recipe777`;
    }

    function flash(msg) {
      const el = document.getElementById("shop-toast");
      el.textContent = msg;
      el.hidden = false;
      clearTimeout(flash.timer);
      flash.timer = setTimeout(() => (el.hidden = true), 2200);
    }

    // --- Ereignisse ---
    listEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".shop-item");
      if (!btn) return;
      const line = lines[Number(btn.dataset.line)];
      const d = read();
      const set = new Set(d.checked);
      line.keys.forEach((k) => (line.done ? set.delete(k) : set.add(k)));
      d.checked = [...set];
      write(d);
    });

    recipesEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove]");
      if (!btn) return;
      const id = Number(btn.dataset.remove);
      const d = read();
      d.recipes = d.recipes.filter((r) => r.id !== id);
      d.checked = d.checked.filter((k) => !k.startsWith(`${id}:`));
      write(d);
    });

    langEl.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-lang]");
      if (!chip) return;
      listLang = chip.dataset.lang;
      langEl.querySelectorAll("[data-lang]").forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
      render();
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = input.value.trim().slice(0, 120);
      if (!text) return;
      const d = read();
      d.custom.push({ id: Date.now().toString(36), text });
      write(d);
      input.value = "";
    });

    actionsEl.addEventListener("click", async (e) => {
      const action = e.target.closest("[data-shop]")?.dataset.shop;
      if (!action) return;
      const text = shareText();
      if (action === "share") {
        if (navigator.share) {
          try {
            await navigator.share({ text });
          } catch {
            /* abgebrochen */
          }
        } else {
          window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
        }
      } else if (action === "whatsapp") {
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      } else if (action === "telegram") {
        window.open(`https://t.me/share/url?url=${encodeURIComponent(text)}`, "_blank", "noopener");
      } else if (action === "copy") {
        try {
          await navigator.clipboard.writeText(text);
          flash(t("shop.copied"));
        } catch {
          flash(t("shop.copyFailed"));
        }
      } else if (action === "clear-done") {
        const d = read();
        const checked = new Set(d.checked);
        d.recipes.forEach((r) => (r.idx = r.idx.filter((i) => !checked.has(`${r.id}:${i}`))));
        d.recipes = d.recipes.filter((r) => r.idx.length);
        d.custom = d.custom.filter((c) => !checked.has(`c:${c.id}`));
        d.checked = [];
        write(d);
      } else if (action === "clear-all") {
        if (confirm(t("shop.confirmClear"))) write({ recipes: [], custom: [], checked: [] });
      }
    });

    Shopping.onChange(render);
    render();
  });
})();
