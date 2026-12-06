// =========================================
// Portionen umrechnen (Seite recipe-detail.html)
// =========================================
// Mengen in den Zutaten sind freier Text ("500 g Rindfleisch", "3–4 EL Öl",
// "1 Dose Lachs (ca. 240 g)"). Beim Ändern der Portionen werden alle Zahlen
// einer Zutat mit demselben Faktor multipliziert und sinnvoll gerundet:
//   - Gramm/Milliliter: ganze Zahlen, ab 100 auf 5 gerundet
//   - Stück, Löffel, Dosen …: auf Viertel gerundet, als ½ ¼ ¾ angezeigt
// Nicht angefasst werden Prozentangaben ("Sahne 20 %") und Mehltypen ("Typ 405").
// Andere Skripte erfahren Änderungen über das Ereignis "portions:change".
(function () {
  const esc = (s) => RecipeUI.esc(s);

  const FRAC = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };
  // Zahl: 1 | 1,5 | 1.5 | 1/2 | 1 1/2 | ½ | 1½
  const NUM = "(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+[.,]\\d+|\\d+[½¼¾⅓⅔]?|[½¼¾⅓⅔])";
  const QTY_RE = new RegExp(`(?<![\\p{L}\\d.,/])(?<!typ\\s?)(${NUM})(?:(\\s*[-–—]\\s*)(${NUM}))?(?!\\s*%)(?![\\d.,/])(\\s*)(\\p{L}*)`, "giu");
  const METRIC = /^(g|gr|kg|ml|l|г|гр|кг|мл|л)$/i;

  function parse(s) {
    s = s.trim();
    let m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
    if (m) return +m[1] + m[2] / m[3];
    m = s.match(/^(\d+)\/(\d+)$/);
    if (m) return m[1] / m[2];
    m = s.match(/^(\d*)([½¼¾⅓⅔])$/);
    if (m) return (m[1] ? +m[1] : 0) + FRAC[m[2]];
    return parseFloat(s.replace(",", "."));
  }

  function format(v, metric) {
    const dec = I18N.lang === "en" ? "." : ",";
    if (metric) {
      if (v >= 100) v = Math.round(v / 5) * 5;
      else if (v >= 10) v = Math.round(v);
      else v = Math.max(0.5, Math.round(v * 2) / 2);
      return String(v).replace(".", dec);
    }
    if (v >= 10) return String(Math.round(v));
    const q = Math.max(1, Math.round(v * 4)); // in Vierteln, mindestens ¼
    const whole = Math.floor(q / 4);
    const frac = ["", "¼", "½", "¾"][q % 4];
    return whole ? `${whole}${frac}` : frac;
  }

  // Zutat -> HTML; geänderte Mengen werden hervorgehoben
  function scaleHTML(text, factor) {
    if (factor === 1) return esc(text);
    let out = "";
    let last = 0;
    for (const m of text.matchAll(QTY_RE)) {
      const [whole, a, dash, b, space, unit] = m;
      const metric = METRIC.test(unit);
      const qty = format(parse(a) * factor, metric) + (b ? dash + format(parse(b) * factor, metric) : "");
      out += esc(text.slice(last, m.index)) + `<b class="qty">${esc(qty)}</b>` + esc(space + unit);
      last = m.index + whole.length;
    }
    return out + esc(text.slice(last));
  }

  // Wie scaleHTML, aber als reiner Text (Einkaufsliste, Teilen)
  function scaleText(text, factor) {
    if (factor === 1) return text;
    return text.replace(QTY_RE, (whole, a, dash, b, space, unit) => {
      const metric = METRIC.test(unit);
      return format(parse(a) * factor, metric) + (b ? dash + format(parse(b) * factor, metric) : "") + space + unit;
    });
  }

  const state = { base: 4, current: 4, factor: 1 };

  function init(recipe, stepper, render) {
    const base = Number(recipe.portions) || 4;
    const key = `recipe777.portions.${recipe.id}`;
    let saved = null;
    try {
      saved = Number(sessionStorage.getItem(key)) || null;
    } catch {
      /* ignorieren */
    }
    state.base = base;

    const value = stepper.querySelector("#detail-portions");
    const minus = stepper.querySelector('[data-portions="-1"]');
    const plus = stepper.querySelector('[data-portions="1"]');
    const reset = document.getElementById("portions-reset");

    function set(n) {
      n = Math.min(50, Math.max(1, n));
      state.current = n;
      state.factor = n / base;
      value.textContent = `${n} ${I18N.t("unit.persons")}`;
      minus.disabled = n <= 1;
      plus.disabled = n >= 50;
      stepper.classList.toggle("changed", n !== base);
      if (reset) {
        reset.hidden = n === base;
        reset.textContent = I18N.t("portions.reset", { n: base });
      }
      try {
        if (n === base) sessionStorage.removeItem(key);
        else sessionStorage.setItem(key, String(n));
      } catch {
        /* ignorieren */
      }
      render(state.factor);
      document.dispatchEvent(new CustomEvent("portions:change", { detail: { ...state } }));
    }

    stepper.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-portions]");
      if (btn) set(state.current + Number(btn.dataset.portions));
    });
    reset?.addEventListener("click", () => set(base));

    stepper.hidden = false;
    set(saved || base);
  }

  window.Portions = { init, scaleHTML, scaleText, parse, format, state };
})();
