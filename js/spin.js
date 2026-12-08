// =========================================
// "Ich weiß nicht, was ich kochen soll" – Rezept-Walze (Startseite)
// =========================================
// Wie ein Spielautomat: die Walze dreht sich und bleibt auf einem zufälligen
// Rezept stehen. Filter: Zeit (≤ 30 / ≤ 60 Min.) und Kategorie.
// Alle Rezepte kommen einmal aus /api/recipes, die Auswahl passiert im Browser.
(function () {
  const ROW = 84; // Höhe einer Zeile in px (siehe css/spin.css)
  const SPIN_ROWS = 26; // so viele Zeilen rauschen vorbei

  document.addEventListener("DOMContentLoaded", () => {
    const box = document.getElementById("spin-section");
    if (!box) return;
    const { esc } = RecipeUI;
    const t = I18N.t;

    const strip = box.querySelector(".spin-strip");
    const windowEl = box.querySelector(".spin-window");
    const spinBtn = box.querySelector("#spin-btn");
    const result = box.querySelector("#spin-result");
    const openLink = box.querySelector("#spin-open");
    const timeChips = box.querySelector("#spin-time");
    const catChips = box.querySelector("#spin-cats");

    let recipes = null;
    let maxTime = 0;
    let category = "";
    let lastId = null;
    let spinning = false;

    const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function rowHTML(r) {
      return `
        <div class="spin-row">
          <div class="spin-thumb">${RecipeUI.mediaHTML(r, "spin-img")}</div>
          <div class="spin-row-text">
            <span class="spin-row-title">${esc(r.title)}</span>
            <span class="spin-row-meta">⏱ ${r.prepTime} ${esc(t("unit.min"))}</span>
          </div>
        </div>`;
    }

    function idleHTML() {
      return `<div class="spin-row spin-idle"><span class="spin-idle-icon" aria-hidden="true">🎰</span><span>${esc(t("spin.idle"))}</span></div>`;
    }

    function setStrip(html, y, animate) {
      strip.style.transition = "none";
      strip.innerHTML = html;
      strip.style.transform = `translateY(${y}px)`;
      if (animate) {
        void strip.offsetHeight; // Neustart der Animation erzwingen
        strip.style.transition = "";
      }
    }

    async function load() {
      if (recipes) return recipes;
      const res = await fetch(`${API_BASE}/api/recipes?lang=${I18N.lang}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      recipes = await res.json();
      return recipes;
    }

    const pool = () =>
      recipes.filter((r) => (!maxTime || r.prepTime <= maxTime) && (!category || r.category === category));

    async function spin() {
      if (spinning) return;
      spinning = true;
      spinBtn.disabled = true;
      result.hidden = true;
      box.classList.remove("landed");
      try {
        await load();
      } catch (err) {
        console.error("Walze:", err);
        setStrip(`<div class="spin-row spin-idle">${esc(t("error.backend"))}</div>`, 0);
        spinning = false;
        spinBtn.disabled = false;
        return;
      }

      const list = pool();
      if (!list.length) {
        setStrip(`<div class="spin-row spin-idle"><span class="spin-idle-icon" aria-hidden="true">🤷</span><span>${esc(t("spin.none"))}</span></div>`, 0);
        spinning = false;
        spinBtn.disabled = false;
        return;
      }

      // Gewinner (möglichst nicht derselbe wie eben), davor zufällige Zeilen
      const choices = list.length > 1 ? list.filter((r) => r.id !== lastId) : list;
      const winner = choices[Math.floor(Math.random() * choices.length)];
      lastId = winner.id;
      const rows = Array.from({ length: SPIN_ROWS }, () => list[Math.floor(Math.random() * list.length)]);
      rows.push(winner);

      const finish = () => {
        spinning = false;
        spinBtn.disabled = false;
        box.classList.add("landed");
        openLink.href = `pages/recipe-detail.html?id=${winner.id}&lang=${I18N.lang}`;
        result.hidden = false;
        spinBtn.querySelector("span").textContent = t("spin.again");
        if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(30);
      };

      if (reduceMotion()) {
        setStrip(rowHTML(winner), 0);
        return finish();
      }

      setStrip(rows.map(rowHTML).join(""), 0, true);
      requestAnimationFrame(() => {
        strip.style.transform = `translateY(${-(rows.length - 1) * ROW}px)`;
      });
      strip.addEventListener(
        "transitionend",
        () => {
          // Nur den Gewinner behalten (leichter für den Browser, bleibt stehen)
          setStrip(rowHTML(winner), 0);
          finish();
        },
        { once: true }
      );
    }

    // --- Filter ---
    timeChips.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-time]");
      if (!chip) return;
      maxTime = Number(chip.dataset.time);
      timeChips.querySelectorAll("[data-time]").forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
    });

    catChips.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-cat]");
      if (!chip) return;
      category = chip.dataset.cat;
      catChips.querySelectorAll("[data-cat]").forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
    });

    RecipeUI.loadCategories()
      .then((cats) => {
        catChips.insertAdjacentHTML(
          "beforeend",
          cats
            .map(
              (c) =>
                `<button type="button" class="spin-chip" data-cat="${esc(c.id)}" aria-pressed="false">${esc(c.icon || "🍽️")} ${esc(I18N.catTitle(c))}</button>`
            )
            .join("")
        );
      })
      .catch(() => {});

    spinBtn.addEventListener("click", spin);
    // Antippen der Walze: drehen – oder das gefundene Rezept öffnen
    windowEl.addEventListener("click", () => {
      if (spinning) return;
      if (!result.hidden) location.href = openLink.href;
      else spin();
    });
    setStrip(idleHTML(), 0);
  });
})();
