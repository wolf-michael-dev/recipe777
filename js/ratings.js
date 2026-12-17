// =========================================
// Sterne-Bewertung (Seite recipe-detail.html, backend/ratings.js)
// =========================================
// - 5 Sterne unter der Zubereitung und am Ende des Kochmodus
//   (überall, wo ein Element mit [data-rating-widget] steht – alle bleiben gleich)
// - Ø und Anzahl als Plakette oben bei Zeit/Aufrufen/Likes (#detail-rating)
// - Ohne Konto: die eigene Wahl merkt sich nur dieser Browser (localStorage),
//   der Server zählt anonym. Mit Konto: der Server merkt sich die Wahl.
// - Erneut auf den gewählten Stern tippen oder "Zurücknehmen" nimmt sie zurück.
(function () {
  const KEY = "recipe777.ratings";
  const esc = (s) => RecipeUI.esc(s);
  const t = (k, v) => I18N.t(k, v);
  // Fallback, falls der Browser noch eine ältere recipe-ui.js aus dem Cache hat
  const fmt = (avg) =>
    RecipeUI.formatRating
      ? RecipeUI.formatRating(avg)
      : new Intl.NumberFormat(I18N.locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(avg || 0);
  const STAR = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>`;

  function readLocal() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
      return {};
    }
  }
  function writeLocal(id, stars) {
    try {
      const all = readLocal();
      if (stars) all[id] = stars;
      else delete all[id];
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      /* privater Modus – dann eben nur für diese Seite */
    }
  }

  const loggedIn = () => !!(window.Auth && Auth.isLoggedIn() && Auth.user()?.id);

  let recipe = null;
  // ask = Sterne, die nach "Schon nachgekocht?" vergeben werden sollen; later = "Noch nicht" gewählt
  const state = { avg: null, count: 0, mine: 0, own: false, busy: false, thanks: false, error: "", ask: 0, later: false };

  // ---------- "Schon nachgekocht?" ----------
  // Ohne Nachfrage bewerten darf, wer alle Schritte abgehakt hat (recipe-detail.js,
  // gilt 12 Stunden), den Kochmodus bis zum Ende benutzt oder die Frage schon mit
  // "Ja" beantwortet hat – oder das Rezept schon bewertet hat. Nur eine Hürde gegen
  // Bewertungen "einfach so", keine Prüfung (alles nur in diesem Browser).
  const COOKED_KEY = "recipe777.cooked";
  const STEPS_TTL_MS = 12 * 60 * 60 * 1000;

  function cookedIds() {
    try {
      const list = JSON.parse(localStorage.getItem(COOKED_KEY));
      return Array.isArray(list) ? list.map(String) : [];
    } catch {
      return [];
    }
  }
  function markCooked(id = recipe?.id) {
    if (id == null) return;
    try {
      const list = [String(id), ...cookedIds().filter((x) => x !== String(id))].slice(0, 300);
      localStorage.setItem(COOKED_KEY, JSON.stringify(list));
    } catch {
      /* privater Modus */
    }
  }
  function stepsAllDone() {
    const total = recipe?.instructions?.length || 0;
    if (!total) return false;
    try {
      const saved = JSON.parse(localStorage.getItem(`recipe777.steps.${recipe.id}`));
      return !!saved && Date.now() - saved.at < STEPS_TTL_MS && Array.isArray(saved.done) && saved.done.length >= total;
    } catch {
      return false;
    }
  }
  const hasCooked = () => !!recipe && (state.mine > 0 || cookedIds().includes(String(recipe.id)) || stepsAllDone());

  function summaryText() {
    if (!state.count) return t("rating.none");
    return t(state.count === 1 ? "rating.summaryOne" : "rating.summary", {
      avg: fmt(state.avg),
      n: state.count,
    });
  }

  function widgetHTML() {
    const stars = [1, 2, 3, 4, 5]
      .map(
        (n) => `<button type="button" class="rating-star${n <= (state.ask || state.mine) ? " on" : ""}" data-rate="${n}"
          role="radio" aria-checked="${n === (state.ask || state.mine)}" aria-label="${esc(t("rating.star", { n }))}"
          title="${esc(t("rating.star", { n }))}"${state.busy ? " disabled" : ""}>${STAR}</button>`
      )
      .join("");
    const mineLine = state.mine
      ? `<p class="rating-mine">${esc(t(state.thanks ? "rating.thanks" : "rating.yours", { n: state.mine }))}
           <button type="button" class="rating-undo" data-rate="0">${esc(t("rating.undo"))}</button></p>`
      : "";
    const askBox = state.ask
      ? `<div class="rating-ask" role="group" aria-labelledby="rating-ask-q">
           <p class="rating-ask-q" id="rating-ask-q">${esc(t("rating.askQuestion"))}</p>
           <div class="rating-ask-actions">
             <button type="button" class="rating-ask-yes" data-rate-confirm="yes">${esc(t("rating.askYes", { n: state.ask }))}</button>
             <button type="button" class="rating-ask-no" data-rate-confirm="no">${esc(t("rating.askNo"))}</button>
           </div>
         </div>`
      : state.later
        ? `<p class="rating-mine">${esc(t("rating.later"))}</p>`
        : "";
    const hint = !state.own && !state.mine && !state.ask && !state.later && !hasCooked()
      ? `<p class="rating-hint">${esc(t("rating.hint"))}</p>`
      : "";
    return `
      ${hint}
      ${state.own ? "" : `<div class="rating-stars" role="radiogroup" aria-label="${esc(t("rating.title"))}">${stars}</div>`}
      <p class="rating-summary">${esc(summaryText())}</p>
      ${state.own ? `<p class="rating-mine">${esc(t("rating.own"))}</p>` : askBox || mineLine}
      ${state.error ? `<p class="rating-error" role="alert">${esc(state.error)}</p>` : ""}`;
  }

  function render() {
    document.querySelectorAll("[data-rating-widget]").forEach((el) => {
      const focused = el.contains(document.activeElement) ? document.activeElement.dataset.rate : null;
      el.innerHTML = widgetHTML();
      if (focused) el.querySelector(`.rating-star[data-rate="${focused}"]`)?.focus({ preventScroll: true });
    });
    const section = document.getElementById("rating");
    if (section) section.hidden = false;

    const badge = document.getElementById("detail-rating");
    if (badge) {
      badge.hidden = !state.count;
      if (state.count) {
        const label = t("stats.rating", { avg: fmt(state.avg), n: state.count });
        badge.innerHTML = `<span class="stat-star" aria-hidden="true">★</span> ${esc(fmt(state.avg))}
          <span class="rating-badge-count" aria-hidden="true">(${esc(RecipeUI.compactNum(state.count))})</span>`;
        badge.title = label;
        badge.setAttribute("aria-label", label);
      }
    }
  }

  function apply(data) {
    if (!data) return;
    if ("ratingAvg" in data) state.avg = data.ratingAvg;
    if ("ratingCount" in data) state.count = data.ratingCount || 0;
    if (typeof data.mine === "number") state.mine = data.mine;
  }

  async function rate(stars) {
    if (state.busy || state.own || !recipe) return;
    const previous = state.mine;
    if (stars === previous) stars = 0; // gewählten Stern nochmal antippen = zurücknehmen
    state.ask = 0;
    const before = { avg: state.avg, count: state.count, mine: state.mine };

    // Sofort zeigen, dann mit dem Server abgleichen
    const sum = (state.avg || 0) * state.count - previous + stars;
    state.count += (stars ? 1 : 0) - (previous ? 1 : 0);
    state.avg = state.count ? sum / state.count : null;
    state.mine = stars;
    state.thanks = !!stars;
    state.error = "";
    state.busy = true;
    render();

    try {
      const res = await fetch(`${API_BASE}/api/recipes/${encodeURIComponent(recipe.id)}/rate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(loggedIn() ? { Authorization: `Bearer ${Auth.token()}` } : {}),
        },
        body: JSON.stringify({ stars, previous }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(data.error || `HTTP ${res.status}`);
        err.code = data.code;
        throw err;
      }
      apply({ ratingAvg: data.ratingAvg, ratingCount: data.ratingCount });
      if (!loggedIn()) writeLocal(recipe.id, stars);
    } catch (err) {
      console.warn("Bewertung:", err);
      Object.assign(state, before, { thanks: false });
      if (err.code === "OWN_RECIPE") state.own = true;
      else state.error = t(err.code === "RATE_LIMIT" ? "rating.tooMany" : "rating.error");
    } finally {
      state.busy = false;
      render();
    }
  }

  document.addEventListener("click", (e) => {
    const widget = e.target.closest("[data-rating-widget]");
    if (!widget) return;

    const confirm = e.target.closest("[data-rate-confirm]")?.dataset.rateConfirm;
    if (confirm) {
      const stars = state.ask;
      state.ask = 0;
      if (confirm === "yes" && stars) {
        markCooked();
        rate(stars);
      } else {
        state.later = true;
        render();
        widget.querySelector(".rating-star")?.focus({ preventScroll: true });
      }
      return;
    }

    const btn = e.target.closest("[data-rate]");
    if (!btn) return;
    const stars = Number(btn.dataset.rate);
    // Erst nachfragen, wenn nichts darauf hindeutet, dass hier gekocht wurde
    if (stars && !state.own && !hasCooked()) {
      state.ask = stars;
      state.later = false;
      state.error = "";
      render();
      widget.querySelector("[data-rate-confirm='yes']")?.focus({ preventScroll: true });
      return;
    }
    state.later = false;
    rate(stars);
  });

  // Schritte abgehakt -> Hinweis "Bitte nur nach dem Kochen bewerten" ggf. ausblenden
  document.addEventListener("click", (e) => {
    if (recipe && !state.ask && e.target.closest(".instruction-step, #steps-reset")) setTimeout(render, 0);
  });

  // Pfeiltasten in der Sternreihe (wie bei Radio-Buttons)
  document.addEventListener("keydown", (e) => {
    const btn = e.target.closest?.(".rating-star");
    if (!btn || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const dir = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 1;
    const n = Math.min(5, Math.max(1, Number(btn.dataset.rate) + dir));
    btn.parentElement.querySelector(`[data-rate="${n}"]`)?.focus();
  });

  async function init(r) {
    recipe = r;
    apply({ ratingAvg: r.ratingAvg, ratingCount: r.ratingCount });
    state.own = loggedIn() && Auth.user()?.id === r.authorId && !!r.authorId;
    state.mine = loggedIn() ? 0 : Number(readLocal()[r.id]) || 0;
    render();
    if (!loggedIn()) return;
    // Mit Konto: eigene Wahl vom Server (auch von anderen Geräten)
    try {
      const res = await fetch(`${API_BASE}/api/recipes/${encodeURIComponent(r.id)}/rating`, {
        headers: { Authorization: `Bearer ${Auth.token()}` },
      });
      if (res.ok) {
        apply(await res.json());
        render();
      }
    } catch {
      /* offline */
    }
  }

  // Kochmodus bis zum Ende: zählt als "gekocht" (js/cook-mode.js)
  function cookedNow() {
    markCooked();
    state.later = false;
    render();
  }

  window.RecipeRating = { init, render, cookedNow };
})();
