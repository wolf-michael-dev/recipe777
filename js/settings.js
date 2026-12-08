// Einstellungen: App-Sprache und Design (Hell / Dunkel / Auto) wählen.
// Speichern übernehmen I18N (js/i18n.js) und Theme (js/theme.js); die Wahl gilt auf allen Seiten.
document.addEventListener("DOMContentLoaded", () => {
  // Bottom Sheet mit Auswahlliste: öffnen, schließen, Auswahl markieren
  function setupSheet({ openBtnId, sheetId, backdropId, label, attr, current, select, labelText }) {
    const openBtn = document.getElementById(openBtnId);
    const sheet = document.getElementById(sheetId);
    const backdrop = document.getElementById(backdropId);
    const currentLabel = document.getElementById(label);
    const options = sheet.querySelectorAll(".lang-option");

    function render() {
      currentLabel.textContent = labelText(current());
      options.forEach((opt) => {
        const selected = opt.dataset[attr] === current();
        opt.classList.toggle("selected", selected);
        opt.setAttribute("aria-checked", String(selected));
      });
    }

    function openSheet() {
      sheet.hidden = false;
      backdrop.hidden = false;
      // Nächster Frame, damit die Einblend-Animation greift
      requestAnimationFrame(() => {
        sheet.classList.add("open");
        backdrop.classList.add("open");
      });
      sheet.querySelector(".lang-option.selected")?.focus();
    }

    function closeSheet() {
      sheet.classList.remove("open");
      backdrop.classList.remove("open");
      setTimeout(() => {
        sheet.hidden = true;
        backdrop.hidden = true;
      }, 250);
      openBtn.focus();
    }

    openBtn.addEventListener("click", openSheet);
    backdrop.addEventListener("click", closeSheet);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !sheet.hidden) closeSheet();
    });

    options.forEach((opt) => {
      opt.addEventListener("click", () => {
        select(opt.dataset[attr]);
        renderAll();
        setTimeout(closeSheet, 150);
      });
    });

    return render;
  }

  const renderLang = setupSheet({
    openBtnId: "open-lang-sheet",
    sheetId: "lang-sheet",
    backdropId: "lang-backdrop",
    label: "current-lang",
    attr: "lang",
    current: () => I18N.lang,
    select: (lang) => I18N.setLang(lang), // übersetzt auch diese Seite sofort neu
    labelText: (lang) => I18N.names[lang],
  });

  const renderTheme = setupSheet({
    openBtnId: "open-theme-sheet",
    sheetId: "theme-sheet",
    backdropId: "theme-backdrop",
    label: "current-theme",
    attr: "themeMode",
    current: () => Theme.pref,
    select: (mode) => Theme.set(mode),
    labelText: (mode) => I18N.t(`theme.${mode}`),
  });

  // Nach Sprachwechsel muss auch die Design-Beschriftung neu übersetzt werden
  function renderAll() {
    renderLang();
    renderTheme();
  }

  renderAll();

  // Versteckter Admin-Zugang: 5x schnell auf "Version" tippen
  const versionCard = document.getElementById("version-card");
  let taps = 0;
  let tapTimer;
  versionCard?.addEventListener("click", () => {
    taps++;
    clearTimeout(tapTimer);
    tapTimer = setTimeout(() => (taps = 0), 1500);
    if (taps >= 5) {
      taps = 0;
      location.href = AdminAuth.isLoggedIn() ? "admin.html" : "admin-login.html";
    }
  });

  // =====================================
  // App installieren (PWA, siehe js/pwa.js)
  // =====================================
  const installBtn = document.getElementById("install-app");
  const installSheet = document.getElementById("install-sheet");
  const installBackdrop = document.getElementById("install-backdrop");
  const installSteps = document.getElementById("install-steps");

  function renderInstall() {
    if (!installBtn || !window.PWA) return;
    installBtn.hidden = PWA.mode() === "installed";
  }

  function openInstallSheet(mode) {
    const keys = mode === "ios" ? ["pwa.ios1", "pwa.ios2", "pwa.ios3"] : ["pwa.manual1", "pwa.manual2"];
    installSteps.innerHTML = keys.map((k) => `<li>${I18N.t(k)}</li>`).join("");
    installSheet.hidden = false;
    installBackdrop.hidden = false;
    requestAnimationFrame(() => {
      installSheet.classList.add("open");
      installBackdrop.classList.add("open");
    });
  }

  function closeInstallSheet() {
    installSheet.classList.remove("open");
    installBackdrop.classList.remove("open");
    setTimeout(() => {
      installSheet.hidden = true;
      installBackdrop.hidden = true;
    }, 250);
    installBtn?.focus();
  }

  installBtn?.addEventListener("click", async () => {
    const mode = PWA.mode();
    if (mode === "prompt") {
      await PWA.install();
      renderInstall();
    } else if (mode !== "installed") {
      openInstallSheet(mode);
    }
  });
  installBackdrop?.addEventListener("click", closeInstallSheet);
  document.getElementById("install-close")?.addEventListener("click", closeInstallSheet);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && installSheet && !installSheet.hidden) closeInstallSheet();
  });
  window.PWA?.onChange(renderInstall);
  renderInstall();
});
