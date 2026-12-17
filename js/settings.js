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

  // =====================================
  // Sprachsteuerung: Einwilligung zurücknehmen (siehe js/voice.js)
  // =====================================
  // Widerruf muss so einfach sein wie die Zustimmung (Art. 7 Abs. 3 DSGVO).
  // Danach fragt der Kochmodus beim nächsten Einschalten wieder nach.
  const voiceBtn = document.getElementById("voice-consent");
  const voiceStatus = document.getElementById("voice-consent-status");
  let voiceJustRevoked = false;

  function renderVoice() {
    if (!voiceBtn || !voiceStatus) return;
    const voice = window.CookVoice;
    let key;
    if (!voice || !voice.supported) key = "settings.voiceUnsupported";
    else if (voice.hasConsent()) key = "settings.voiceOn";
    else key = voiceJustRevoked ? "settings.voiceRevoked" : "settings.voiceOff";
    voiceStatus.textContent = I18N.t(key);
    // Nur klickbar, solange eine Zustimmung gespeichert ist
    voiceBtn.disabled = !(voice && voice.supported && voice.hasConsent());
  }

  voiceBtn?.addEventListener("click", () => {
    if (!window.CookVoice?.hasConsent()) return;
    CookVoice.revokeConsent();
    voiceJustRevoked = true;
    renderVoice();
  });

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
    renderVoice();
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

  function renderInstall() {
    if (!installBtn || !window.PWA) return;
    installBtn.hidden = PWA.mode() === "installed";
  }

  installBtn?.addEventListener("click", async () => {
    await PWA.installOrGuide();
    renderInstall();
  });
  window.PWA?.onChange(renderInstall);
  renderInstall();
});
