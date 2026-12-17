// =========================================
// Systemstatus für Admins (pages/admin-system.html)
// =========================================
// Läuft alles auf dem Server? Dienste, Website, Zertifikate, Auslastung,
// Sicherungen, Aufgaben, Integrationen, Fehler im Log.
// Backend: GET /api/admin/system, POST /api/admin/system/backup (backend/adminsystem.js).
// Nur anzeigen + "Sicherung jetzt". Neustarts/Deploys gibt es nur im Leitstand auf dem Mac.
(function () {
  document.addEventListener("DOMContentLoaded", () => {
    const root = document.getElementById("asys");
    if (!root) return;
    const { esc } = RecipeUI;
    const t = I18N.t;

    if (!AdminAuth.isLoggedIn()) return AdminAuth.toLogin();

    const nf = new Intl.NumberFormat(I18N.locale);
    const HOUR = 3600e3;
    const bytes = (n) => {
      if (n == null) return "–";
      const u = ["B", "KB", "MB", "GB", "TB"];
      let i = 0;
      while (n >= 1024 && i < u.length - 1) (n /= 1024), i++;
      return `${n.toLocaleString(I18N.locale, { maximumFractionDigits: n < 10 && i ? 1 : 0 })} ${u[i]}`;
    };
    const ago = (iso) => {
      const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60e3));
      if (m < 60) return t("asys.agoMin", { n: m });
      const h = Math.round(m / 60);
      return h < 48 ? t("asys.agoH", { n: h }) : t("asys.agoD", { n: Math.round(h / 24) });
    };
    const duration = (s) =>
      s >= 86400 ? t("asys.durD", { d: Math.floor(s / 86400) }) : s >= 3600 ? t("asys.durH", { h: Math.floor(s / 3600) }) : t("asys.durM", { m: Math.max(0, Math.floor(s / 60)) });
    const pct = (used, total) => (total ? (used / total) * 100 : 0);
    const level = (v, warn, err) => (v > err ? "error" : v > warn ? "warn" : "ok");

    // Eine Zeile: Punkt · Bezeichnung · Wert · (Detail)
    const row = (status, label, value, detail = "") => ({ status, label, value, detail });
    const rowHTML = (r) => `
      <li class="asys-row is-${r.status}">
        <span class="asys-dot" aria-hidden="true"></span>
        <span class="asys-label">${esc(r.label)}</span>
        <span class="asys-value">${esc(r.value)}</span>
        ${r.detail ? `<span class="asys-detail">${esc(r.detail)}</span>` : ""}
      </li>`;
    const card = (title, rows, extra = "") => `
      <section class="astats-card">
        <h2>${esc(title)}</h2>
        ${rows.length ? `<ul class="asys-rows">${rows.map(rowHTML).join("")}</ul>` : ""}
        ${extra}
      </section>`;
    const bar = (label, p, text) => `
      <div class="asys-meter is-${level(p, 80, 90)}">
        <span>${esc(label)}</span>
        <span class="asys-bar"><i style="width:${Math.min(100, p).toFixed(0)}%"></i></span>
        <span>${esc(text)}</span>
      </div>`;

    let backupMsg = "";

    function build(d) {
      const sections = {};

      // Website + Zertifikate
      const site = (d.site || []).map((p, i) => {
        const name = t(["asys.home", "asys.impressum", "asys.datenschutz"][i]);
        if (p.status !== 200) return row("error", name, p.status ? `HTTP ${p.status}` : p.error || "–");
        return row(p.ms > 3000 ? "warn" : "ok", name, `${nf.format(p.ms)} ms`);
      });
      const certs = (d.certs || []).map((c) => {
        const label = t("asys.cert", { host: c.host });
        if (c.error && c.daysLeft == null) return row("error", label, c.error);
        const st = !c.ok || c.daysLeft < 7 ? "error" : c.daysLeft < 20 ? "warn" : "ok";
        return row(st, label, t("asys.daysLeft", { n: c.daysLeft }), c.issuer);
      });
      sections.website = site.length || certs.length ? [...site, ...certs] : [row("unknown", t("asys.website"), t("asys.notAvailable"))];

      // Dienste
      sections.services = d.services
        ? d.services.map((s) => row(s.state === "active" ? "ok" : "error", t(`asys.svc.${s.name}`), s.state === "active" ? t("asys.running") : s.state))
        : [row("unknown", t("asys.services"), t("asys.notAvailable"))];

      // Server
      const sys = d.system;
      const loadP = (sys.load[0] / sys.cpus) * 100;
      const memP = sys.memAvail == null ? null : pct(sys.memTotal - sys.memAvail, sys.memTotal);
      const diskP = sys.diskTotal ? pct(sys.diskTotal - sys.diskFree, sys.diskTotal) : null;
      sections.server = [
        row(level(loadP, 90, 150), t("asys.cpu"), sys.load.map((x) => x.toFixed(2)).join(" / "), `${sys.cpus} CPU`),
        ...(memP == null ? [] : [row(level(memP, 85, 92), t("asys.mem"), `${memP.toFixed(0)} %`, `${bytes(sys.memTotal - sys.memAvail)} / ${bytes(sys.memTotal)}`)]),
        ...(diskP == null ? [] : [row(level(diskP, 80, 90), t("asys.disk"), `${diskP.toFixed(0)} %`, `${bytes(sys.diskTotal - sys.diskFree)} / ${bytes(sys.diskTotal)}`)]),
      ];
      const serverExtra = `
        <div class="asys-meters">
          ${bar(t("asys.cpu"), loadP, sys.load[0].toFixed(2))}
          ${memP == null ? "" : bar(t("asys.mem"), memP, `${memP.toFixed(0)} %`)}
          ${diskP == null ? "" : bar(t("asys.disk"), diskP, `${diskP.toFixed(0)} %`)}
        </div>
        <p class="astats-note">${esc(t("asys.uptime"))} ${esc(duration(sys.uptimeS))} · ${esc(t("asys.backendUp"))} ${esc(duration(d.node.uptimeS))} · Node ${esc(d.node.version)} · ${esc(d.host)}</p>`;

      // Sicherungen
      const b = d.backups;
      const age = b.newest ? Date.now() - Date.parse(b.newest.time) : Infinity;
      sections.backups = [
        b.newest
          ? row(age > 50 * HOUR ? "error" : age > 26 * HOUR ? "warn" : "ok", t("asys.newestBackup"), ago(b.newest.time), `${b.newest.name} · ${bytes(b.newest.size)}`)
          : row("error", t("asys.newestBackup"), t("asys.none")),
        row("ok", t("asys.backups"), nf.format(b.count), t("asys.backupCount", { n: b.count, keep: b.keep })),
        row(b.auto ? "ok" : "warn", t("asys.autoBackup"), t(b.auto ? "asys.on" : "asys.off")),
      ];
      const backupExtra = `
        <div class="asys-actions">
          <button type="button" class="asys-btn" data-act="backup">${esc(t("asys.backupNow"))}</button>
          <span class="asys-msg" id="asys-backup-msg">${esc(backupMsg)}</span>
        </div>`;

      // Aufgaben (Inhalte)
      const db = d.db;
      sections.tasks = [
        row(db.feedbackOpen ? "info" : "ok", t("asys.feedbackOpen"), nf.format(db.feedbackOpen ?? 0)),
        row(db.pending ? "info" : "ok", t("asys.pending"), nf.format(db.pending ?? 0)),
        row(db.reports ? "warn" : "ok", t("asys.reports"), nf.format(db.reports ?? 0)),
        row("ok", t("asys.published"), nf.format(db.published ?? 0), bytes(db.size)),
      ];
      const taskLinks = `<p class="astats-note"><a href="admin-feedback.html">${esc(t("afb.title"))}</a> · <a href="moderation.html">${esc(t("asys.reports"))}</a> · <a href="admin-stats.html">${esc(t("astats.title"))}</a></p>`;

      // Integrationen & Einstellungen
      const s = d.settings;
      const integ = (key, mode) => {
        const label = t(`asys.${key}`);
        if (mode === "off" || !db[key]) return row("off", label, mode === "off" ? t("asys.off") : mode);
        const j = db[key];
        return row(j.lastError ? "warn" : "ok", label, `${mode} · ${t("asys.queue", { n: j.queued })}`,
          j.lastError ? t("asys.queueError", { id: j.lastError.recipeId, msg: j.lastError.message }) : "");
      };
      sections.integrations = [
        row(s.readonly ? "ok" : "warn", t("asys.readonly"), t(s.readonly ? "asys.on" : "asys.off")),
        integ("telegram", s.telegram),
        integ("pinterest", s.pinterest),
        row(s.translator === "off" ? "off" : "info", t("asys.translator"), s.translator === "off" ? t("asys.off") : s.translator),
      ];

      // Log
      const log = d.log;
      sections.log = [
        !d.services ? row("unknown", t("asys.log"), t("asys.notAvailable"))
          : !log.readable ? row("unknown", t("asys.log"), "–", t("asys.logUnreadable"))
          : row(log.count > 20 ? "error" : log.count ? "warn" : "ok", t("asys.log"), log.count ? t("asys.logCount", { n: log.count }) : "0", log.count ? "" : t("asys.logEmpty")),
      ];
      const logExtra = log.lines.length ? `<pre class="asys-log">${esc(log.lines.join("\n"))}</pre>` : "";

      return { sections, serverExtra, backupExtra, taskLinks, logExtra };
    }

    function render(d) {
      const { sections, serverExtra, backupExtra, taskLinks, logExtra } = build(d);
      const all = Object.values(sections).flat();
      const errors = all.filter((r) => r.status === "error");
      const warns = all.filter((r) => r.status === "warn");
      const overall = errors.length ? "error" : warns.length ? "warn" : "ok";
      const head = [errors.length ? t("asys.errors", { n: errors.length }) : "", warns.length ? t("asys.warnings", { n: warns.length }) : ""].filter(Boolean).join(" · ") || t("asys.allOk");
      const problems = [...errors, ...warns];
      const time = new Date(d.at).toLocaleTimeString(I18N.locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" });

      root.innerHTML = `
        <section class="astats-card asys-summary is-${overall}">
          <div class="asys-summary-head">
            <span class="asys-dot" aria-hidden="true"></span>
            <h2>${esc(head)}</h2>
            <button type="button" class="asys-btn" data-act="refresh">${esc(t("asys.refresh"))}</button>
          </div>
          ${problems.length ? `<ul class="asys-rows">${problems.map(rowHTML).join("")}</ul>` : ""}
          <p class="astats-note">${esc(t("asys.updated", { time }))}</p>
        </section>
        ${card(t("asys.website"), sections.website)}
        ${card(t("asys.services"), sections.services)}
        ${card(t("asys.server"), [], serverExtra)}
        ${card(t("asys.backups"), sections.backups, backupExtra)}
        ${card(t("asys.tasks"), sections.tasks, taskLinks)}
        ${card(t("asys.integrations"), sections.integrations)}
        ${card(logExtra ? `${t("asys.log")} · ${t("asys.logCount", { n: d.log.count })}` : t("asys.log"), logExtra ? [] : sections.log, logExtra)}
        <p class="astats-note">${esc(t("asys.note"))}</p>`;
    }

    let loading = false;
    async function load(fresh = false) {
      if (loading) return;
      loading = true;
      if (!root.children.length) root.innerHTML = RecipeUI.loadingHTML(3);
      try {
        const res = await AdminAuth.fetch(`${API_BASE}/api/admin/system${fresh ? "?fresh=1" : ""}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        render(await res.json());
      } catch (err) {
        if (err.message === "Nicht angemeldet") return;
        console.error("Systemstatus:", err);
        root.innerHTML = RecipeUI.errorHTML();
      } finally {
        loading = false;
      }
    }

    async function backup(btn) {
      btn.disabled = true;
      btn.textContent = t("asys.backupRunning");
      try {
        const res = await AdminAuth.fetch(`${API_BASE}/api/admin/system/backup`, { method: "POST" });
        const body = await res.json().catch(() => ({}));
        backupMsg = res.ok ? t("asys.backupDone", { name: body.name }) : res.status === 429 || res.status === 409 ? t("asys.backupTooSoon") : t("asys.backupFailed");
      } catch (err) {
        if (err.message === "Nicht angemeldet") return;
        backupMsg = t("asys.backupFailed");
      }
      await load(true);
    }

    root.addEventListener("click", (e) => {
      if (e.target.closest('[data-empty-action="retry"]')) return load(true);
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      if (btn.dataset.act === "refresh") load(true);
      else if (btn.dataset.act === "backup") backup(btn);
    });

    load();
    // Live: alle 30 s, aber nur wenn die Seite sichtbar ist
    setInterval(() => document.visibilityState === "visible" && load(), 30e3);
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && load());
  });
})();
