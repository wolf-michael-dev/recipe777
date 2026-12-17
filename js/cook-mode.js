// =========================================
// Kochmodus (Seite recipe-detail.html)
// =========================================
// - Vollbild, ein Schritt pro Ansicht, große Schrift
// - Weiter/Zurück per Button, Wischen oder Pfeiltasten; Esc/Zurück schließt
// - Bildschirm bleibt an (Screen Wake Lock, wo der Browser es kann)
// - Zeitangaben im Text ("20 Minuten", "1,5 часа", "10–15 min") werden zu
//   antippbaren Timern; mehrere Timer laufen parallel, auch bei geschlossenem
//   Kochmodus, und klingeln + vibrieren am Ende
// - "Weiter" hakt den Schritt in der normalen Liste ab
// - Zutaten jederzeit aufklappbar, dort ebenfalls abhakbar
(function () {
  const esc = (s) => RecipeUI.esc(s);
  const t = (k, v) => I18N.t(k, v);

  // ---------------------------------------
  // Zeitangaben im Text finden
  // ---------------------------------------
  const NUM = "(\\d+(?:[.,]\\d+)?)";
  const RANGE = `${NUM}(?:\\s*(?:[-–—]|bis|to|до)\\s*${NUM})?`;
  const HOURS = "stunden|stunde|std|hours|hour|hrs|hr|h|часов|часа|час|ч";
  const MINUTES = "minuten|minute|min|minutes|mins|минуты|минуту|минута|минут|мин";
  const SECONDS = "sekunden|sekunde|sek|seconds|second|secs|sec|секунды|секунду|секунда|секунд|сек";
  const HALF = "полчаса|halbe[n]?\\s+stunde|half\\s+an\\s+hour";
  const TIME_RE = new RegExp(
    `(?<![\\p{L}\\d])(?:${RANGE}\\s*(?:(${HOURS})|(${MINUTES})|(${SECONDS}))|(${HALF}))(?![\\p{L}])`,
    "giu"
  );

  // Text -> [{ text }, { text, seconds }, …]
  function splitTimes(text) {
    const parts = [];
    let last = 0;
    for (const m of text.matchAll(TIME_RE)) {
      let seconds;
      if (m[6]) seconds = 1800;
      else {
        const n = parseFloat(m[1].replace(",", ".")); // bei "10–15" die kürzere Zeit: lieber früher nachsehen
        seconds = Math.round(n * (m[3] ? 3600 : m[4] ? 60 : 1));
      }
      if (seconds < 5 || seconds > 24 * 3600) continue;
      if (m.index > last) parts.push({ text: text.slice(last, m.index) });
      parts.push({ text: m[0], seconds });
      last = m.index + m[0].length;
    }
    if (last < text.length) parts.push({ text: text.slice(last) });
    return parts;
  }

  function fmt(sec) {
    sec = Math.max(0, Math.ceil(sec));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const mm = String(m).padStart(h ? 2 : 1, "0");
    return `${h ? h + ":" : ""}${mm}:${String(s).padStart(2, "0")}`;
  }

  const ICON = {
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M10 2h4"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z"/></svg>',
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21M8.5 21h7"/></svg>',
  };

  // ---------------------------------------
  // Ton & Vibration (AudioContext erst nach einem Antippen, sonst blockiert)
  // ---------------------------------------
  let audio = null;
  function unlockAudio() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
    } catch {
      audio = null;
    }
  }

  function beep() {
    if (audio) {
      const now = audio.currentTime;
      [0, 0.22, 0.44].forEach((d) => {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = "sine";
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.0001, now + d);
        gain.gain.exponentialRampToValueAtTime(0.35, now + d + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + d + 0.18);
        osc.connect(gain).connect(audio.destination);
        osc.start(now + d);
        osc.stop(now + d + 0.2);
      });
    }
    // Vibration nur nach einem Antippen erlaubt (sonst Konsolenfehler, z. B. nach Neuladen)
    if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.([250, 120, 250]);
  }

  // ---------------------------------------
  // Hauptteil
  // ---------------------------------------
  function init(recipe, checklist, startBtn, ingrChecklist) {
    const steps = (recipe.instructions || []).map((s, i) => ({
      // Automatische Titel ("Schritt 3") weglassen – die Nummer steht schon im Kreis
      title: s.title && !/^(Schritt|Step|Шаг)\s*\d+$/i.test(s.title.trim()) ? s.title : "",
      parts: splitTimes(s.text || ""),
    }));
    if (!steps.length || !startBtn) return;

    const ingredients = recipe.ingredients || [];
    const timersKey = `recipe777.timers.${recipe.id}`;
    // Abgehakte Zutaten teilt sich der Kochmodus mit der Rezeptseite
    const ingr = ingrChecklist || { isDone: () => false, toggle() {}, onChange() {} };

    let current = 0;
    let finished = false;
    let isOpen = false;
    let wakeLock = null;

    // --- Aufbau ----------------------------------------------------------
    const root = document.createElement("div");
    root.className = "cook-mode";
    root.id = "cook-mode";
    root.hidden = true;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "cook-step-label");
    root.innerHTML = `
      <div class="cook-inner">
        <div class="cook-top">
          <button type="button" class="cook-icon-btn" data-cook="close" aria-label="${esc(t("cook.close"))}">${ICON.close}</button>
          <div class="cook-heading">
            <div class="cook-recipe-title">${esc(recipe.title)}</div>
            <div class="cook-step-label" id="cook-step-label"></div>
          </div>
          <div class="cook-top-actions">
            <!-- Sprachsteuerung (js/voice.js), nur wo der Browser sie kann -->
            <button type="button" class="cook-icon-btn cook-voice-btn" data-cook-voice aria-pressed="false" hidden>${ICON.mic}</button>
            <button type="button" class="cook-icon-btn" data-cook="ingredients" aria-expanded="false" aria-controls="cook-ingredients" aria-label="${esc(t("detail.ingredients"))}" ${ingredients.length ? "" : "hidden"}>${ICON.list}</button>
          </div>
        </div>
        <div class="cook-voice-panel" aria-live="polite" hidden></div>
        <div class="cook-progress" aria-hidden="true">${steps.map(() => "<span></span>").join("")}</div>
        <div class="cook-timers-slot"></div>
        <div class="cook-stage" aria-live="polite"></div>
        <div class="cook-bottom">
          <button type="button" class="cook-nav" data-cook="prev">${ICON.prev}<span>${esc(t("cook.prev"))}</span></button>
          <button type="button" class="cook-nav primary" data-cook="next"></button>
        </div>
      </div>
      <div class="cook-ingredients" id="cook-ingredients" hidden>
        <div class="cook-ingredients-head">
          <h2>${esc(t("detail.ingredients"))}</h2>
          <button type="button" class="cook-icon-btn" data-cook="ingredients" aria-label="${esc(t("cook.close"))}">${ICON.close}</button>
        </div>
        <ul class="cook-ingr-list">
          ${ingredients
            .map(
              (ing, i) => `<li><button type="button" class="cook-ingr" data-ingr="${i}" aria-pressed="false">
                <span class="cook-ingr-box">${ICON.check}</span><span class="cook-ingr-text"></span></button></li>`
            )
            .join("")}
        </ul>
      </div>`;
    document.body.appendChild(root);

    const stage = root.querySelector(".cook-stage");
    const label = root.querySelector(".cook-step-label");
    const bars = [...root.querySelectorAll(".cook-progress span")];
    const prevBtn = root.querySelector('[data-cook="prev"]');
    const nextBtn = root.querySelector('[data-cook="next"]');
    const ingrPanel = root.querySelector(".cook-ingredients");
    const ingrToggle = root.querySelector('.cook-top [data-cook="ingredients"]');
    const timersSlot = root.querySelector(".cook-timers-slot");

    // Sprachsteuerung: dieselben Aktionen wie die Knöpfe
    const voice = window.CookVoice
      ? CookVoice.setup({
          button: root.querySelector("[data-cook-voice]"),
          panel: root.querySelector(".cook-voice-panel"),
          onCommand(cmd) {
            if (cmd === "next") go(1);
            else if (cmd === "prev") go(-1);
            else if (cmd === "ingredients") showIngredients(ingrPanel.hidden);
            else if (cmd === "timer") stage.querySelector(".cook-time")?.click();
            else if (cmd === "stop") timerBar.querySelector(".cook-timer-main[data-timer-stop]")?.click();
          },
        })
      : null;

    // Timer-Leiste: im Kochmodus oben, sonst schwebend über der Navigation
    const timerBar = document.createElement("div");
    timerBar.className = "cook-timers";
    timerBar.setAttribute("role", "region");
    timerBar.setAttribute("aria-label", t("cook.timers"));
    timerBar.hidden = true;
    document.body.appendChild(timerBar);

    // --- Schritt anzeigen -------------------------------------------------
    function stepHTML(i) {
      const s = steps[i];
      const text = s.parts
        .map((p, k) =>
          p.seconds
            ? `<button type="button" class="cook-time" data-step="${i}" data-part="${k}">${ICON.clock}<span>${esc(p.text)}</span></button>`
            : esc(p.text)
        )
        .join("");
      return `
        <article class="cook-step">
          <div class="cook-step-num">${i + 1}</div>
          ${s.title ? `<h2 class="cook-step-title">${esc(s.title)}</h2>` : ""}
          <p class="cook-step-text">${text}</p>
        </article>`;
    }

    function finishHTML() {
      return `
        <article class="cook-step cook-finish">
          <div class="cook-finish-emoji" aria-hidden="true">🎉</div>
          <h2 class="cook-step-title">${esc(t("cook.doneTitle"))}</h2>
          <p class="cook-finish-text">${esc(t("cook.doneText"))}</p>
          ${window.RecipeRating ? `<div class="rating-widget cook-rating" data-rating-widget></div>` : ""}
          <div class="cook-finish-actions">
            ${
              // "Ich hab's gekocht"-Fotos nur, wenn es den Bereich gibt (wie bei den Kommentaren)
              document.getElementById("cooked")
                ? `<button type="button" class="cook-nav primary" data-cook="photo">📸 ${esc(t("cook.sharePhoto"))}</button>`
                : ""
            }
            ${
              // Nur, wenn es Kommentare gibt (nicht im Nur-Lesen-Modus, nicht bei Entwürfen) –
              // kommen sie zurück, ist der Knopf automatisch wieder da
              document.getElementById("comments")
                ? `<button type="button" class="cook-nav" data-cook="comment">${esc(t("cook.leaveComment"))}</button>`
                : ""
            }
            <button type="button" class="cook-nav${document.getElementById("cooked") ? "" : " primary"}" data-cook="close">${esc(t("cook.backToRecipe"))}</button>
          </div>
        </article>`;
    }

    function render(dir) {
      stage.innerHTML = finished ? finishHTML() : stepHTML(current);
      if (finished) window.RecipeRating?.render(); // Sterne im Abschluss füllen
      const card = stage.firstElementChild;
      if (dir) card.classList.add(dir > 0 ? "from-right" : "from-left");

      label.textContent = finished ? t("cook.doneTitle") : t("cook.stepOf", { n: current + 1, total: steps.length });
      bars.forEach((b, i) => {
        b.classList.toggle("done", finished || i < current || checklist?.isDone(i));
        b.classList.toggle("active", !finished && i === current);
      });

      root.querySelector(".cook-bottom").hidden = finished;
      prevBtn.disabled = current === 0;
      const last = current === steps.length - 1;
      nextBtn.innerHTML = last
        ? `${ICON.check}<span>${esc(t("cook.finish"))}</span>`
        : `<span>${esc(t("cook.next"))}</span>${ICON.next}`;
      paintTimers();
    }

    function go(dir) {
      if (finished) {
        if (dir < 0) {
          finished = false;
          render(-1);
        }
        return;
      }
      if (dir > 0) {
        checklist?.setDone(current, true);
        if (current === steps.length - 1) {
          finished = true;
          RecipeUI.countStat(recipe.id, "cooked"); // "So oft gekocht" für die Autorin/den Autor
          window.RecipeRating?.cookedNow?.(); // Bewerten danach ohne Nachfrage
          render(1);
          return;
        }
        current++;
      } else {
        if (current === 0) return;
        current--;
      }
      render(dir);
    }

    // --- Öffnen / Schließen ----------------------------------------------
    async function keepAwake() {
      try {
        if ("wakeLock" in navigator && document.visibilityState === "visible") {
          wakeLock = await navigator.wakeLock.request("screen");
        }
      } catch {
        wakeLock = null; // z. B. Energiesparmodus – dann eben ohne
      }
    }

    function open(atStep) {
      if (isOpen) {
        if (atStep != null) {
          finished = false;
          current = atStep;
          render(0);
        }
        return;
      }
      isOpen = true;
      finished = false;
      if (atStep != null) current = atStep;
      else {
        const firstOpen = steps.findIndex((_, i) => !checklist?.isDone(i));
        current = firstOpen === -1 ? 0 : firstOpen;
      }
      unlockAudio();
      render(0);
      root.hidden = false;
      timersSlot.appendChild(timerBar);
      document.documentElement.classList.add("cook-open");
      requestAnimationFrame(() => root.classList.add("open"));
      history.pushState({ cookMode: true }, "");
      keepAwake();
      nextBtn.focus({ preventScroll: true });
    }

    function close(fromHistory) {
      if (!isOpen) return;
      isOpen = false;
      voice?.stop(); // Mikrofon aus, sobald der Kochmodus zu ist
      root.classList.remove("open");
      window.PWA?.suggest("cook"); // dezenter App-Hinweis, siehe pwa.js
      root.hidden = true;
      showIngredients(false);
      document.body.appendChild(timerBar);
      document.documentElement.classList.remove("cook-open");
      wakeLock?.release().catch(() => {});
      wakeLock = null;
      paintTimers();
      if (!fromHistory && history.state?.cookMode) history.back();
      startBtn.focus({ preventScroll: true });
    }

    function showIngredients(on) {
      ingrPanel.hidden = !on;
      ingrToggle.setAttribute("aria-expanded", String(on));
      root.classList.toggle("ingr-open", on);
    }

    // Mengen passend zur gewählten Portionenzahl (js/portions.js)
    function paintIngredientAmounts(factor) {
      root.querySelectorAll(".cook-ingr-text").forEach((el, i) => {
        el.innerHTML = window.Portions ? Portions.scaleHTML(ingredients[i], factor) : esc(ingredients[i]);
      });
      const head = root.querySelector(".cook-ingredients-head h2");
      const n = window.Portions?.state.current;
      head.textContent = n ? `${t("detail.ingredients")} · ${n} ${t("unit.persons")}` : t("detail.ingredients");
    }
    document.addEventListener("portions:change", (e) => paintIngredientAmounts(e.detail.factor));

    function paintIngredients() {
      root.querySelectorAll(".cook-ingr").forEach((el) => {
        const on = ingr.isDone(Number(el.dataset.ingr));
        el.classList.toggle("done", on);
        el.setAttribute("aria-pressed", String(on));
      });
    }

    // --- Timer -------------------------------------------------------------
    // { id, step, label, total, endAt, left (wenn pausiert), ringing }
    let timers = [];
    let ticker = null;
    let alarm = null;

    function saveTimers() {
      try {
        if (timers.length) localStorage.setItem(timersKey, JSON.stringify(timers));
        else localStorage.removeItem(timersKey);
      } catch {
        /* ignorieren */
      }
    }

    function loadTimers() {
      try {
        const saved = JSON.parse(localStorage.getItem(timersKey));
        // Alte Timer (länger als 1 Stunde abgelaufen) nicht wiederbeleben
        if (Array.isArray(saved)) timers = saved.filter((x) => x.left != null || x.endAt > Date.now() - 3600 * 1000);
      } catch {
        timers = [];
      }
    }

    const remaining = (x) => (x.left != null ? x.left : (x.endAt - Date.now()) / 1000);

    function startTimer(step, part) {
      const p = steps[step]?.parts[part];
      if (!p?.seconds) return;
      unlockAudio();
      const id = `${step}-${part}`;
      const existing = timers.find((x) => x.id === id);
      if (existing) {
        if (existing.ringing) stopTimer(id);
        else togglePause(id);
        return;
      }
      timers.push({ id, step, label: p.text, total: p.seconds, endAt: Date.now() + p.seconds * 1000, left: null, ringing: false });
      saveTimers();
      tick();
    }

    function togglePause(id) {
      const x = timers.find((y) => y.id === id);
      if (!x || x.ringing) return;
      if (x.left != null) {
        x.endAt = Date.now() + x.left * 1000;
        x.left = null;
      } else {
        x.left = remaining(x);
      }
      saveTimers();
      tick();
    }

    function stopTimer(id) {
      timers = timers.filter((x) => x.id !== id);
      saveTimers();
      tick();
    }

    function tick() {
      let changed = false;
      timers.forEach((x) => {
        if (!x.ringing && x.left == null && remaining(x) <= 0) {
          x.ringing = true;
          changed = true;
        }
      });
      if (changed) saveTimers();

      const ringing = timers.some((x) => x.ringing);
      if (ringing && !alarm) {
        beep();
        let n = 0;
        alarm = setInterval(() => (++n > 40 ? clearInterval(alarm) : beep()), 1500);
      } else if (!ringing && alarm) {
        clearInterval(alarm);
        alarm = null;
      }

      if (timers.length && !ticker) ticker = setInterval(tick, 250);
      if (!timers.length && ticker) {
        clearInterval(ticker);
        ticker = null;
      }
      paintTimers();
    }

    let lastBarHTML = "";
    function paintTimers() {
      // Laufende Zeit direkt im Text des Schritts
      stage.querySelectorAll(".cook-time").forEach((btn) => {
        const x = timers.find((y) => y.id === `${btn.dataset.step}-${btn.dataset.part}`);
        btn.classList.toggle("running", !!x && !x.ringing);
        btn.classList.toggle("ringing", !!x?.ringing);
        btn.classList.toggle("paused", x?.left != null);
        const span = btn.querySelector("span");
        const want = x ? (x.ringing ? t("cook.timerDone") : fmt(remaining(x))) : steps[btn.dataset.step].parts[btn.dataset.part].text;
        if (span.textContent !== want) span.textContent = want;
      });

      timerBar.hidden = !timers.length;
      const html = timers
        .map((x) => {
          const sub = `${esc(t("detail.step", { n: x.step + 1 }))} · ${esc(x.label)}`;
          if (x.ringing) {
            return `<div class="cook-timer ringing">
              <button type="button" class="cook-timer-main" data-timer-stop="${x.id}">
                <span class="cook-timer-time">${esc(t("cook.timerDone"))}</span><span class="cook-timer-sub">${sub}</span>
              </button>
              <button type="button" class="cook-timer-btn wide" data-timer-stop="${x.id}">${esc(t("cook.timerStop"))}</button>
            </div>`;
          }
          const paused = x.left != null;
          return `<div class="cook-timer${paused ? " paused" : ""}">
            <button type="button" class="cook-timer-main" data-timer-goto="${x.step}" aria-label="${esc(t("cook.timerGoto", { n: x.step + 1 }))}">
              <span class="cook-timer-time">${fmt(remaining(x))}</span><span class="cook-timer-sub">${sub}</span>
            </button>
            <button type="button" class="cook-timer-btn" data-timer-pause="${x.id}" aria-label="${esc(t(paused ? "cook.timerResume" : "cook.timerPause"))}">${paused ? ICON.play : ICON.pause}</button>
            <button type="button" class="cook-timer-btn" data-timer-stop="${x.id}" aria-label="${esc(t("cook.timerCancel"))}">${ICON.close}</button>
          </div>`;
        })
        .join("");
      if (html !== lastBarHTML) {
        timerBar.innerHTML = html;
        lastBarHTML = html;
      }
      const ringing = timers.some((x) => x.ringing);
      timerBar.classList.toggle("has-ringing", ringing);
      document.title = ringing ? `⏰ ${t("cook.timerDone")}` : `${recipe.title} - Recipe777`;
    }

    // --- Ereignisse --------------------------------------------------------
    startBtn.hidden = false;
    startBtn.addEventListener("click", () => open());

    root.addEventListener("click", (e) => {
      const time = e.target.closest(".cook-time");
      if (time) return startTimer(Number(time.dataset.step), Number(time.dataset.part));

      const ingrBtn = e.target.closest(".cook-ingr");
      if (ingrBtn) {
        return ingr.toggle(Number(ingrBtn.dataset.ingr));
      }

      const action = e.target.closest("[data-cook]")?.dataset.cook;
      if (action === "close") close();
      else if (action === "prev") go(-1);
      else if (action === "next") go(1);
      else if (action === "ingredients") showIngredients(ingrPanel.hidden);
      else if (action === "photo") {
        close();
        setTimeout(() => document.getElementById("cooked")?.scrollIntoView({ behavior: "smooth" }), 50);
      } else if (action === "comment") {
        close();
        setTimeout(() => {
          document.getElementById("comments")?.scrollIntoView({ behavior: "smooth" });
          document.querySelector("#comment-compose textarea")?.focus({ preventScroll: true });
        }, 50);
      }
    });

    timerBar.addEventListener("click", (e) => {
      const stop = e.target.closest("[data-timer-stop]");
      if (stop) return stopTimer(stop.dataset.timerStop);
      const pause = e.target.closest("[data-timer-pause]");
      if (pause) return togglePause(pause.dataset.timerPause);
      const goto = e.target.closest("[data-timer-goto]");
      if (goto) open(Number(goto.dataset.timerGoto));
    });

    document.addEventListener("keydown", (e) => {
      if (!isOpen || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (!ingrPanel.hidden) showIngredients(false);
        else close();
      } else if (e.key === "ArrowRight" && ingrPanel.hidden) go(1);
      else if (e.key === "ArrowLeft" && ingrPanel.hidden) go(-1);
    });

    // Wischen nach links/rechts
    let touch = null;
    stage.addEventListener("touchstart", (e) => {
      const p = e.touches[0];
      touch = { x: p.clientX, y: p.clientY };
    }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      if (!touch) return;
      const p = e.changedTouches[0];
      const dx = p.clientX - touch.x;
      const dy = p.clientY - touch.y;
      touch = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
    }, { passive: true });

    // Zurück-Taste des Handys schließt den Kochmodus statt die Seite zu verlassen
    window.addEventListener("popstate", () => {
      if (isOpen) close(true);
    });

    // Wake Lock geht beim App-Wechsel verloren -> neu anfordern; Timer sofort nachziehen
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      if (isOpen) keepAwake();
      if (timers.length) tick();
    });

    // Gespeicherte Timer (z. B. nach Neuladen) weiterlaufen lassen
    loadTimers();
    paintIngredientAmounts(window.Portions?.state.factor || 1);
    paintIngredients();
    ingr.onChange(paintIngredients);
    if (timers.length) tick();
  }

  window.CookMode = { init, splitTimes };
})();
