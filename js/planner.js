// =========================================
// Wochenplan: Was koche ich wann?
// =========================================
// Speicher nur im Browser (localStorage "recipe777.plan"), wie Favoriten und
// Einkaufsliste – nichts geht an den Server:
//   { "2026-12-14": [{ id: 15, portions: 4 }, …], … }
// Tage, die länger als 4 Wochen vorbei sind, werden beim Lesen entfernt.
//
//   Planner.add(dateKey, recipe, portions)   Planner.remove(dateKey, index)
//   Planner.days(startDate, n)                -> [{ key, date }]
//   Planner.onChange(fn)
//
// Seiten:
//   recipe-detail.html: Knopf #plan-btn öffnet die Tagesauswahl (#plan-sheet)
//   planner.html (#planner-page): Woche ansehen, Rezepte hinzufügen/entfernen,
//     alle Zutaten der Woche auf die Einkaufsliste
(function () {
  const KEY = "recipe777.plan";
  const KEEP_DAYS = 28;
  const listeners = new Set();

  const pad = (n) => String(n).padStart(2, "0");
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => {
    const [y, m, d] = k.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const today = () => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  };
  // Montag der Woche, in der d liegt
  const weekStart = (d) => addDays(d, -((d.getDay() + 6) % 7));

  function read() {
    let data = {};
    try {
      data = JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
      /* kaputt oder blockiert */
    }
    const oldest = keyOf(addDays(today(), -KEEP_DAYS));
    for (const k of Object.keys(data)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || k < oldest || !Array.isArray(data[k]) || !data[k].length) delete data[k];
    }
    return data;
  }

  function write(data) {
    try {
      if (Object.keys(data).length) localStorage.setItem(KEY, JSON.stringify(data));
      else localStorage.removeItem(KEY);
    } catch {
      /* privater Modus */
    }
    listeners.forEach((fn) => fn());
  }

  function add(dateKey, recipe, portions) {
    const data = read();
    (data[dateKey] = data[dateKey] || []).push({ id: Number(recipe.id), portions: portions || recipe.portions || 4 });
    write(data);
  }

  function remove(dateKey, index) {
    const data = read();
    data[dateKey]?.splice(index, 1);
    if (data[dateKey] && !data[dateKey].length) delete data[dateKey];
    write(data);
  }

  const days = (start, n = 7) => Array.from({ length: n }, (_, i) => addDays(start, i)).map((date) => ({ key: keyOf(date), date }));

  window.addEventListener("storage", (e) => {
    if (e.key === KEY) listeners.forEach((fn) => fn());
  });

  window.Planner = { read, add, remove, days, keyOf, fromKey, weekStart, today, addDays, onChange: (fn) => listeners.add(fn) };

  // ---------- gemeinsame Helfer ----------
  const esc = (s) => RecipeUI.esc(s);
  const t = (k, v) => I18N.t(k, v);

  // "Heute", "Morgen", sonst "Mi., 16.12."
  function dayLabel(date, { long = false } = {}) {
    const diff = Math.round((date - today()) / 86400000);
    const weekday = date.toLocaleDateString(I18N.locale, { weekday: long ? "long" : "short" });
    const day = date.toLocaleDateString(I18N.locale, { day: "numeric", month: "numeric" });
    if (diff === 0) return { main: t("plan.today"), sub: `${weekday}, ${day}` };
    if (diff === 1) return { main: t("plan.tomorrow"), sub: `${weekday}, ${day}` };
    return { main: weekday.charAt(0).toUpperCase() + weekday.slice(1), sub: day };
  }

  function openSheet(sheet, backdrop) {
    sheet.hidden = false;
    backdrop.hidden = false;
    requestAnimationFrame(() => {
      sheet.classList.add("open");
      backdrop.classList.add("open");
    });
  }
  function closeSheet(sheet, backdrop) {
    sheet.classList.remove("open");
    backdrop.classList.remove("open");
    setTimeout(() => {
      sheet.hidden = true;
      backdrop.hidden = true;
    }, 250);
  }

  function toast(el, html) {
    el.innerHTML = html;
    el.hidden = false;
    clearTimeout(el.timer);
    el.timer = setTimeout(() => (el.hidden = true), 4000);
  }

  // =========================================
  // Rezeptseite: "In den Wochenplan"
  // =========================================
  function initRecipe(recipe, button) {
    const sheet = document.getElementById("plan-sheet");
    const backdrop = document.getElementById("plan-backdrop");
    const list = document.getElementById("plan-days");
    if (!button || !sheet || !backdrop || !list) return;
    button.hidden = false;

    function render() {
      const plan = read();
      list.innerHTML = days(today(), 7)
        .map(({ key, date }) => {
          const { main, sub } = dayLabel(date);
          const n = (plan[key] || []).length;
          return `<button type="button" class="plan-day-btn" data-plan-day="${key}">
            <span class="plan-day-main">${esc(main)}</span>
            <span class="plan-day-sub">${esc(sub)}${n ? ` · ${esc(t(n === 1 ? "plan.countOne" : "plan.count", { n }))}` : ""}</span>
          </button>`;
        })
        .join("");
    }

    button.addEventListener("click", () => {
      render();
      openSheet(sheet, backdrop);
      list.querySelector("button")?.focus();
    });
    const close = () => {
      closeSheet(sheet, backdrop);
      button.focus();
    };
    backdrop.addEventListener("click", close);
    document.getElementById("plan-close")?.addEventListener("click", close);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !sheet.hidden) close();
    });

    list.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-plan-day]");
      if (!btn) return;
      const key = btn.dataset.planDay;
      add(key, recipe, window.Portions?.state.current || recipe.portions);
      close();
      const { main } = dayLabel(fromKey(key), { long: true });
      toast(
        document.getElementById("shop-toast"),
        `<span>${esc(t("plan.added", { day: main }))}</span><a href="planner.html">${esc(t("plan.open"))}</a>`
      );
    });
  }

  // =========================================
  // Seite planner.html
  // =========================================
  document.addEventListener("DOMContentLoaded", () => {
    const page = document.getElementById("planner-page");
    if (!page) return;

    const weekEl = document.getElementById("plan-week");
    const rangeEl = document.getElementById("plan-range");
    const shopBtn = document.getElementById("plan-shop");
    const toastEl = document.getElementById("shop-toast");
    const pickSheet = document.getElementById("pick-sheet");
    const pickBackdrop = document.getElementById("pick-backdrop");
    const pickInput = document.getElementById("pick-input");
    const pickList = document.getElementById("pick-list");
    const pickTitle = document.getElementById("pick-title");

    let start = weekStart(today());
    let byId = null;
    let all = [];
    let pickDay = null;

    async function loadRecipes() {
      if (byId) return byId;
      const res = await fetch(`${API_BASE}/api/recipes?lang=${I18N.lang}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      all = await res.json();
      byId = Object.fromEntries(all.map((r) => [r.id, r]));
      return byId;
    }

    function weekItems() {
      const plan = read();
      return days(start, 7).flatMap(({ key }) => (plan[key] || []).map((e) => ({ ...e, key })));
    }

    async function render() {
      const end = addDays(start, 6);
      const fmt = (d) => d.toLocaleDateString(I18N.locale, { day: "numeric", month: "short" });
      rangeEl.textContent = `${fmt(start)} – ${fmt(end)}`;
      document.getElementById("plan-this-week").hidden = keyOf(start) === keyOf(weekStart(today()));

      let recipes;
      try {
        recipes = await loadRecipes();
      } catch (err) {
        console.error("Wochenplan:", err);
        weekEl.innerHTML = RecipeUI.errorHTML();
        return;
      }
      const plan = read();
      const todayKey = keyOf(today());
      weekEl.innerHTML = days(start, 7)
        .map(({ key, date }) => {
          const { main, sub } = dayLabel(date, { long: true });
          const items = (plan[key] || [])
            .map((e, i) => {
              const r = recipes[e.id];
              if (!r) return "";
              return `<li class="plan-item">
                <a class="plan-item-link" href="recipe-detail.html?id=${encodeURIComponent(r.id)}&lang=${I18N.lang}">
                  <span class="plan-thumb">${RecipeUI.mediaHTML(r, "plan-thumb-img")}</span>
                  <span class="plan-item-text">
                    <span class="plan-item-title" lang="${esc(r.lang || "")}">${esc(r.title)}</span>
                    <span class="plan-item-meta">⏱ ${esc(r.prepTime)} ${esc(t("unit.min"))} · 👤 ${esc(e.portions)}</span>
                  </span>
                </a>
                <button type="button" class="plan-remove" data-remove="${key}:${i}" aria-label="${esc(t("plan.remove", { title: r.title }))}">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
                </button>
              </li>`;
            })
            .join("");
          return `<section class="plan-day${key === todayKey ? " is-today" : ""}${key < todayKey ? " is-past" : ""}" aria-label="${esc(`${main} ${sub}`)}">
            <header class="plan-day-head">
              <span class="plan-day-main">${esc(main)}</span>
              <span class="plan-day-sub">${esc(sub)}</span>
            </header>
            ${items ? `<ul class="plan-items">${items}</ul>` : ""}
            <button type="button" class="plan-add" data-add="${key}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>${esc(t("plan.addRecipe"))}
            </button>
          </section>`;
        })
        .join("");

      const n = weekItems().filter((e) => recipes[e.id]).length;
      shopBtn.hidden = !n;
      document.getElementById("plan-empty").hidden = !!n;
    }

    // --- Rezept auswählen ---
    function renderPick() {
      const q = pickInput.value;
      const hits = all.filter((r) => !q.trim() || RecipeUI.matchesRecipe(r, q)).slice(0, 50);
      pickList.innerHTML = hits.length
        ? hits
            .map(
              (r) => `<li><button type="button" class="pick-item" data-pick="${esc(r.id)}">
                <span class="plan-thumb">${RecipeUI.mediaHTML(r, "plan-thumb-img")}</span>
                <span class="plan-item-text">
                  <span class="plan-item-title" lang="${esc(r.lang || "")}">${RecipeUI.highlight(r.title, q)}</span>
                  <span class="plan-item-meta">⏱ ${esc(r.prepTime)} ${esc(t("unit.min"))}</span>
                </span>
              </button></li>`
            )
            .join("")
        : `<li class="pick-empty">${esc(t("plan.noMatch"))}</li>`;
    }

    function openPick(key) {
      pickDay = key;
      const { main, sub } = dayLabel(fromKey(key), { long: true });
      pickTitle.textContent = t("plan.pickFor", { day: `${main}, ${sub}` });
      pickInput.value = "";
      renderPick();
      openSheet(pickSheet, pickBackdrop);
      setTimeout(() => pickInput.focus({ preventScroll: true }), 260);
    }
    const closePick = () => closeSheet(pickSheet, pickBackdrop);

    pickInput.addEventListener("input", renderPick);
    pickBackdrop.addEventListener("click", closePick);
    document.getElementById("pick-close").addEventListener("click", closePick);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !pickSheet.hidden) closePick();
    });
    pickList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pick]");
      if (!btn || !pickDay) return;
      const r = byId[btn.dataset.pick];
      if (r) add(pickDay, r, r.portions);
      closePick();
    });

    // --- Woche wechseln, hinzufügen, entfernen ---
    page.addEventListener("click", (e) => {
      const nav = e.target.closest("[data-week]")?.dataset.week;
      if (nav) {
        start = nav === "now" ? weekStart(today()) : addDays(start, nav === "next" ? 7 : -7);
        return render();
      }
      const addKey = e.target.closest("[data-add]")?.dataset.add;
      if (addKey) return openPick(addKey);
      const rm = e.target.closest("[data-remove]")?.dataset.remove;
      if (rm) {
        const [key, i] = rm.split(":");
        remove(key, Number(i));
      }
    });

    // --- Alle Zutaten der Woche auf die Einkaufsliste ---
    // Kommt ein Rezept mehrmals vor, werden die Portionen zusammengezählt.
    shopBtn.addEventListener("click", () => {
      const total = {};
      weekItems().forEach((e) => {
        if (byId[e.id]) total[e.id] = (total[e.id] || 0) + (Number(e.portions) || byId[e.id].portions || 4);
      });
      let added = 0;
      for (const [id, portions] of Object.entries(total)) {
        const r = byId[id];
        const idx = (r.ingredients || []).map((_, i) => i);
        if (!idx.length) continue;
        added += Shopping.add(r, idx, portions / (r.portions || 4), portions);
      }
      toast(
        toastEl,
        `<span>${esc(added ? t("shop.added", { n: added }) : t("shop.alreadyThere"))}</span><a href="shopping.html">${esc(t("shop.openList"))}</a>`
      );
    });

    onChangeRender();
    function onChangeRender() {
      Planner.onChange(render);
      render();
    }
  });

  window.Planner.initRecipe = initRecipe;
})();
