// =========================================
// Statistik für Admins (pages/admin-stats.html)
// =========================================
// Besucher der Website (heute, gestern, 7 Tage, gesamt + Verlauf über die ganze
// Zeit: pro Tag, Woche oder Monat), Konten, Inhalte und die meistgesehenen Rezepte. Backend: GET /api/admin/stats (backend/adminstats.js).
// Besucher werden pro Tag gezählt, ohne Cookies und ohne gespeicherte IP.
(function () {
  document.addEventListener("DOMContentLoaded", async () => {
    const root = document.getElementById("astats");
    if (!root) return;
    const { esc } = RecipeUI;
    const t = I18N.t;

    if (!AdminAuth.isLoggedIn()) return AdminAuth.toLogin();

    const nf = new Intl.NumberFormat(I18N.locale);
    const num = (n) => nf.format(n || 0);
    const dayLabel = (iso, opts = { day: "numeric", month: "short" }) =>
      new Date(`${iso}T12:00:00Z`).toLocaleDateString(I18N.locale, opts);

    // Veränderung gegenüber der Vorwoche: "+12 %" / "−5 %"
    function trend(now, before) {
      if (!before) return "";
      const p = Math.round(((now - before) / before) * 100);
      if (!p) return `<span class="astats-trend">±0 %</span>`;
      return `<span class="astats-trend ${p > 0 ? "up" : "down"}">${p > 0 ? "▲ +" : "▼ −"}${Math.abs(p)} %</span>`;
    }

    const tile = (value, label, sub = "") => `
      <div class="astats-tile">
        <span class="astats-num">${esc(num(value))}</span>
        <span class="astats-label">${esc(label)}</span>
        ${sub ? `<span class="astats-sub">${sub}</span>` : ""}
      </div>`;

    // Beschriftung eines Zeitraums je nach Einheit (Tag / Woche ab Montag / Monat)
    let unit = "day";
    function periodLabel(start, long = false) {
      if (unit === "month") return dayLabel(start, { month: long ? "long" : "short", year: "numeric" });
      if (unit === "week") return long ? t("astats.weekOf", { date: dayLabel(start) }) : dayLabel(start);
      return dayLabel(start, long ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short" });
    }

    // Säulen über die ganze Zeit (eine Reihe: Besucher). Tooltip beim Zeigen/Antippen,
    // Tabelle für Screenreader.
    function chartHTML(points) {
      const max = Math.max(1, ...points.map((d) => d.visitors));
      const bars = points
        .map((d, i) => {
          const h = d.visitors ? Math.max(4, Math.round((d.visitors / max) * 100)) : 0;
          return `<button type="button" class="astats-bar" data-i="${i}" style="--h:${h}%" aria-label="${esc(
            t("astats.tooltip", { day: periodLabel(d.start, true), v: num(d.visitors), p: num(d.pageviews) })
          )}"><span></span></button>`;
        })
        .join("");
      const rows = points
        .map((d) => `<tr><th scope="row">${esc(periodLabel(d.start, true))}</th><td>${esc(num(d.visitors))}</td><td>${esc(num(d.pageviews))}</td></tr>`)
        .join("");
      return `
        <div class="astats-chart" role="group" aria-label="${esc(t(`astats.chartLabel.${unit}`))}">
          <div class="astats-axis-top" aria-hidden="true">${esc(num(max))} · ${esc(t(`astats.per.${unit}`))}</div>
          <div class="astats-bars${points.length > 60 ? " dense" : ""}">${bars}</div>
          <div class="astats-axis" aria-hidden="true">
            <span>${esc(periodLabel(points[0].start))}</span>
            <span>${esc(periodLabel(points.at(-1).start))}</span>
          </div>
          <div class="astats-tip" id="astats-tip" hidden></div>
        </div>
        <table class="visually-hidden">
          <caption>${esc(t(`astats.chartLabel.${unit}`))}</caption>
          <thead><tr><th>${esc(t("astats.day"))}</th><th>${esc(t("astats.visitors"))}</th><th>${esc(t("astats.pageviews"))}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>`;
    }

    // Dieses Gerät mitzählen? (auth.js: eigene Geräte zählen nicht)
    function renderDevice() {
      const box = document.getElementById("astats-device");
      if (!box || !window.Auth?.countsVisits) return;
      const counted = Auth.countsVisits();
      box.innerHTML = `${counted ? "📱" : "🚫"} ${esc(t(counted ? "astats.deviceCounted" : "astats.deviceNotCounted"))}
        <button type="button" class="astats-device-btn" data-count-device="${counted ? "0" : "1"}">${esc(t(counted ? "astats.deviceExclude" : "astats.deviceInclude"))}</button>`;
    }
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-count-device]");
      if (!btn) return;
      Auth.setCountsVisits(btn.dataset.countDevice === "1");
      renderDevice();
      document.querySelector("[data-count-device]")?.focus();
    });

    function render(d) {
      const { visits: v, accounts: a, content: c } = d;
      unit = d.series.unit;
      const since = v.since ? t("astats.since", { date: dayLabel(v.since, { day: "numeric", month: "long", year: "numeric" }) }) : t("astats.noData");
      root.innerHTML = `
        <section class="astats-card">
          <h2>👥 ${esc(t("astats.visitorsTitle"))}</h2>
          <div class="astats-grid">
            ${tile(v.today.visitors, t("astats.today"), esc(t("astats.pagesN", { n: num(v.today.pageviews) })))}
            ${tile(v.yesterday.visitors, t("astats.yesterday"), esc(t("astats.pagesN", { n: num(v.yesterday.pageviews) })))}
            ${tile(v.last7.visitors, t("astats.last7"), trend(v.last7.visitors, v.prev7.visitors))}
            ${tile(v.total.visitors, t("astats.allTime"), esc(t("astats.pagesN", { n: num(v.total.pageviews) })))}
          </div>
          ${chartHTML(d.series.points)}
          <p class="astats-note">${esc(t("astats.visitorsNote"))} ${esc(since)}</p>
          <p class="astats-device" id="astats-device"></p>
        </section>

        ${sourcesHTML(d.sources)}
        ${langsHTML(d.langs)}

        <section class="astats-card">
          <h2>🔑 ${esc(t("astats.accountsTitle"))}</h2>
          <div class="astats-grid">
            ${tile(a.total, t("astats.accTotal"), a.newToday ? esc(t("astats.newToday", { n: num(a.newToday) })) : "")}
            ${tile(a.verified, t("astats.accVerified"), a.total ? esc(`${Math.round((a.verified / a.total) * 100)} %`) : "")}
            ${tile(a.new7, t("astats.accNew7"))}
            ${tile(a.new30, t("astats.accNew30"))}
            ${tile(a.authors, t("astats.accAuthors"))}
            ${tile(a.banned, t("astats.accBanned"))}
          </div>
          <p class="astats-note">${esc(t("astats.staff", { a: num(a.admins), m: num(a.moderators) }))}</p>
        </section>

        <section class="astats-card">
          <h2>📖 ${esc(t("astats.contentTitle"))}</h2>
          <div class="astats-grid">
            ${tile(c.recipes, t("astats.recipes"), c.pendingRecipes ? `<a href="moderation.html">${esc(t("astats.pending", { n: num(c.pendingRecipes) }))}</a>` : "")}
            ${tile(c.recipeViews, t("astats.recipeViews"))}
            ${tile(c.likes, t("astats.likes"))}
            ${tile(c.comments, t("astats.comments"))}
            ${tile(c.cooks, t("astats.cooks"))}
            ${tile(c.photos, t("astats.photos"))}
          </div>
        </section>

        <section class="astats-card">
          <h2>🔥 ${esc(t("astats.topTitle"))}</h2>
          ${
            d.topRecipes.length
              ? `<ol class="astats-top">${d.topRecipes
                  .map(
                    (r) => `<li><a href="recipe-detail.html?id=${r.id}">${esc(r.title || `#${r.id}`)}</a>
                      <span>👁 ${esc(num(r.views))}${r.cooks ? ` · 👨‍🍳 ${esc(num(r.cooks))}` : ""}</span></li>`
                  )
                  .join("")}</ol>`
              : `<p class="astats-note">${esc(t("astats.topEmpty"))}</p>`
          }
        </section>`;
      bindChart(d.series.points);
      renderDevice();
    }

    // Herkunft der Besucher: Tabelle heute / gestern / 7 / 30 Tage, Balken = Anteil in 7 Tagen
    function sourcesHTML(src) {
      if (!src) return "";
      const ORDER = ["telegram", "pinterest", "google", "yandex", "bing", "duckduckgo", "ecosia", "search", "ai", "instagram", "facebook", "vk", "ok", "whatsapp", "youtube", "tiktok", "social", "direct", "other"];
      const all = src.total || src.last30;
      const p = [src.today, src.yesterday, src.last7, src.last30, all];
      const rows = ORDER.filter((k) => all.by[k]);
      const body = rows.length
        ? `<div class="astats-table-wrap"><table class="astats-src">
            <thead><tr><th scope="col">${esc(t("astats.srcCol"))}</th>
              <th scope="col">${esc(t("astats.srcToday"))}</th><th scope="col">${esc(t("astats.srcYesterday"))}</th>
              <th scope="col">${esc(t("astats.src7"))}</th><th scope="col">${esc(t("astats.src30"))}</th>
              <th scope="col">${esc(t("astats.srcAll"))}</th></tr></thead>
            <tbody>${rows
              .map((k) => {
                const share = src.last7.total ? Math.round(((src.last7.by[k] || 0) / src.last7.total) * 100) : 0;
                return `<tr><th scope="row"><span class="astats-src-name">${esc(t(`astats.src.${k}`))}</span>
                  <span class="astats-src-bar" aria-hidden="true"><i style="width:${share}%"></i></span></th>
                  ${p.map((x) => `<td>${esc(num(x.by[k] || 0))}</td>`).join("")}</tr>`;
              })
              .join("")}</tbody>
            <tbody class="astats-src-dev">
              <tr><th scope="rowgroup" colspan="6">${esc(t("astats.srcDeviceTitle"))}</th></tr>
              ${["mobile", "desktop"]
                .map((k) => {
                  const share = all.total ? Math.round(((all[k] || 0) / all.total) * 100) : 0;
                  return `<tr><th scope="row"><span class="astats-src-name">${k === "mobile" ? "📱" : "💻"} ${esc(t(`astats.dev.${k}`))} <span class="astats-src-pct">${share} %</span></span>
                    <span class="astats-src-bar" aria-hidden="true"><i style="width:${share}%"></i></span></th>
                    ${p.map((x) => `<td>${esc(num(x[k] || 0))}</td>`).join("")}</tr>`;
                })
                .join("")}
            </tbody></table></div>`
        : `<p class="astats-note">${esc(t("astats.srcEmpty"))}</p>`;
      const since = src.since ? ` ${t("astats.srcSince", { date: dayLabel(src.since, { day: "numeric", month: "long", year: "numeric" }) })}` : "";
      return `<section class="astats-card">
          <h2>🧭 ${esc(t("astats.sourcesTitle"))}</h2>
          ${body}
          <p class="astats-note">${esc(t("astats.srcNote") + since)}</p>
        </section>`;
    }

    // Sprachen: angezeigte Sprache und Browsersprache, gleiche Spalten wie die Herkunft
    function langsHTML(L) {
      if (!L) return "";
      const all = L.total;
      const p = [L.today, L.yesterday, L.last7, L.last30, all];
      const group = (kind, order, title) => {
        const keys = [...order.filter((k) => all[kind][k]), ...Object.keys(all[kind]).filter((k) => !order.includes(k)).sort()];
        if (!keys.length) return "";
        const tot = all[`${kind}Total`];
        return `<tbody class="astats-src-dev">
            <tr><th scope="rowgroup" colspan="6">${esc(title)}</th></tr>
            ${keys
              .sort((a, b) => (a === "other") - (b === "other") || (all[kind][b] || 0) - (all[kind][a] || 0))
              .map((k) => {
                const share = tot ? Math.round(((all[kind][k] || 0) / tot) * 100) : 0;
                return `<tr><th scope="row"><span class="astats-src-name">${esc(t(`astats.lang.${k}`) === `astats.lang.${k}` ? k.toUpperCase() : t(`astats.lang.${k}`))} <span class="astats-src-pct">${share} %</span></span>
                  <span class="astats-src-bar" aria-hidden="true"><i style="width:${share}%"></i></span></th>
                  ${p.map((x) => `<td>${esc(num(x[kind][k] || 0))}</td>`).join("")}</tr>`;
              })
              .join("")}
          </tbody>`;
      };
      const ui = group("ui", ["de", "ru", "en"], t("astats.langUi"));
      const br = group("browser", ["de", "ru", "uk", "en"], t("astats.langBrowser"));
      const body = ui || br
        ? `<div class="astats-table-wrap"><table class="astats-src">
            <thead><tr><th scope="col">${esc(t("astats.langCol"))}</th>
              <th scope="col">${esc(t("astats.srcToday"))}</th><th scope="col">${esc(t("astats.srcYesterday"))}</th>
              <th scope="col">${esc(t("astats.src7"))}</th><th scope="col">${esc(t("astats.src30"))}</th>
              <th scope="col">${esc(t("astats.srcAll"))}</th></tr></thead>
            ${ui}${br}</table></div>`
        : `<p class="astats-note">${esc(t("astats.srcEmpty"))}</p>`;
      const since = L.since ? ` ${t("astats.srcSince", { date: dayLabel(L.since, { day: "numeric", month: "long", year: "numeric" }) })}` : "";
      return `<section class="astats-card">
          <h2>🌐 ${esc(t("astats.langsTitle"))}</h2>
          ${body}
          <p class="astats-note">${esc(t("astats.langNote") + since)}</p>
        </section>`;
    }

    function bindChart(points) {
      const bars = root.querySelector(".astats-bars");
      const tip = root.querySelector("#astats-tip");
      if (!bars) return;
      const show = (btn) => {
        const d = points[Number(btn.dataset.i)];
        tip.innerHTML = `<strong>${esc(periodLabel(d.start, true))}</strong>
          <span>${esc(t("astats.visitorsN", { n: num(d.visitors) }))}</span>
          <span>${esc(t("astats.pagesN", { n: num(d.pageviews) }))}</span>`;
        tip.hidden = false;
        const chart = bars.parentElement.getBoundingClientRect();
        const b = btn.getBoundingClientRect();
        const x = Math.min(Math.max(b.left + b.width / 2 - chart.left, 60), chart.width - 60);
        tip.style.left = `${x}px`;
        bars.querySelectorAll(".is-active").forEach((el) => el.classList.remove("is-active"));
        btn.classList.add("is-active");
      };
      const hide = () => {
        tip.hidden = true;
        bars.querySelectorAll(".is-active").forEach((el) => el.classList.remove("is-active"));
      };
      bars.addEventListener("pointerover", (e) => {
        const btn = e.target.closest(".astats-bar");
        if (btn) show(btn);
      });
      bars.addEventListener("pointerleave", hide);
      bars.addEventListener("focusin", (e) => {
        const btn = e.target.closest(".astats-bar");
        if (btn) show(btn);
      });
      bars.addEventListener("focusout", hide);
      bars.addEventListener("click", (e) => {
        const btn = e.target.closest(".astats-bar");
        if (btn) show(btn);
      });
    }

    async function load() {
      root.innerHTML = RecipeUI.loadingHTML(2);
      try {
        const res = await AdminAuth.fetch(`${API_BASE}/api/admin/stats`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        render(await res.json());
      } catch (err) {
        if (err.message === "Nicht angemeldet") return;
        console.error("Statistik:", err);
        root.innerHTML = RecipeUI.errorHTML();
      }
    }

    RecipeUI.bindEmptyActions(root, { retry: load });
    load();
  });
})();
