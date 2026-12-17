// =========================================
// Sprachsteuerung im Kochmodus (js/cook-mode.js)
// =========================================
// Befehle: "weiter", "zurück", "Timer", "Stopp", "Zutaten" (auch ru/en).
//
// Datenschutz:
// - Nur nach aktivem Einschalten (Mikrofon-Knopf) und einem Hinweis, den man
//   bestätigen muss. Die Zustimmung merkt sich nur dieser Browser.
// - Die Spracherkennung macht der Browser selbst (Web Speech API). Chrome
//   schickt die Aufnahme dafür an Google, Safari an Apple – Recipe777 bekommt
//   keine Aufnahmen und speichert nichts. Kann der Browser auf dem Gerät
//   erkennen (processLocally), wird das genutzt.
// - Läuft nur, solange der Kochmodus offen ist; beim Schließen ist sofort Schluss.
(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const CONSENT_KEY = "recipe777.voiceConsent";
  const CONSENT_VERSION = "1";
  const LOCALES = { de: "de-DE", ru: "ru-RU", en: "en-US" };

  // Wörter je Befehl (alle Sprachen, verglichen ohne Akzente/Groß-/Kleinschreibung)
  const COMMANDS = {
    next: ["weiter", "nachster", "nachste", "next", "continue", "дальше", "далее", "следующий", "следующии", "вперед"],
    prev: ["zuruck", "vorheriger", "vorherige", "back", "previous", "назад", "предыдущий", "предыдущии"],
    timer: ["timer", "wecker", "таймер"],
    stop: ["stopp", "stop", "aus", "ruhe", "стоп", "хватит", "выключи"],
    ingredients: ["zutaten", "ingredients", "ингредиенты", "продукты"],
  };

  const supported = !!SR;
  const t = (k, v) => I18N.t(k, v);
  const esc = (s) => RecipeUI.esc(s);
  const norm = (s) => (window.RecipeUI ? RecipeUI.normalize(s) : String(s).toLowerCase());

  function hasConsent() {
    try {
      return localStorage.getItem(CONSENT_KEY) === CONSENT_VERSION;
    } catch {
      return false;
    }
  }
  function saveConsent(on) {
    try {
      if (on) localStorage.setItem(CONSENT_KEY, CONSENT_VERSION);
      else localStorage.removeItem(CONSENT_KEY);
    } catch {
      /* privater Modus: dann fragt der Hinweis eben nächstes Mal wieder */
    }
  }

  // Stichwörter genauso vereinfachen wie das Gesprochene (ё -> е, й -> и, Umlaute)
  let normCommands = null;
  function commandOf(transcript) {
    normCommands ||= Object.entries(COMMANDS).map(([cmd, list]) => [cmd, new Set(list.map(norm))]);
    const words = norm(transcript).split(/[^\p{L}]+/u).filter(Boolean);
    // Das letzte erkannte Befehlswort zählt ("äh weiter … nein zurück" -> zurück)
    for (let i = words.length - 1; i >= 0; i--) {
      for (const [cmd, set] of normCommands) if (set.has(words[i])) return cmd;
    }
    return null;
  }

  // Erkennung direkt auf dem Gerät, wenn der Browser das anbietet (neuere Chrome-Versionen)
  async function tryLocal(rec, lang) {
    try {
      if (typeof SR.available !== "function" || !("processLocally" in rec)) return false;
      const state = await SR.available({ langs: [lang], processLocally: true });
      if (state === "available") {
        rec.processLocally = true;
        return true;
      }
    } catch {
      /* nicht unterstützt */
    }
    return false;
  }

  // setup({ root, button, panel, onCommand(cmd) }) -> { stop(), isOn() }
  function setup({ button, panel, onCommand }) {
    if (!supported || !button || !panel) return { stop() {}, isOn: () => false };
    button.hidden = false;

    let rec = null;
    let on = false;
    let local = false;
    let statusTimer = null;

    function paintButton() {
      button.classList.toggle("listening", on);
      button.setAttribute("aria-pressed", String(on));
      const label = t(on ? "voice.turnOff" : "voice.turnOn");
      button.setAttribute("aria-label", label);
      button.title = label;
    }

    function showPanel(html, { sticky = false } = {}) {
      clearTimeout(statusTimer);
      panel.innerHTML = html;
      panel.hidden = !html;
      if (html && !sticky) statusTimer = setTimeout(() => on && showListening(), 2500);
    }

    function showListening() {
      showPanel(
        `<p class="voice-status"><span class="voice-dot" aria-hidden="true"></span>${esc(t("voice.listening"))}</p>
         <p class="voice-hint">${esc(t("voice.commands"))}${local ? ` · ${esc(t("voice.local"))}` : ""}</p>`,
        { sticky: true }
      );
    }

    function showConsent() {
      showPanel(
        `<div class="voice-consent" role="group" aria-labelledby="voice-consent-title">
          <h3 id="voice-consent-title">🎙️ ${esc(t("voice.consentTitle"))}</h3>
          <p>${esc(t("voice.consentText"))}</p>
          <p class="voice-small">${esc(t("voice.consentPrivacy"))} <a href="datenschutz.html#sprachsteuerung" target="_blank" rel="noopener">${esc(t("voice.privacyLink"))}</a></p>
          <div class="voice-actions">
            <button type="button" class="cook-nav primary" data-voice="accept">${esc(t("voice.accept"))}</button>
            <button type="button" class="cook-nav" data-voice="cancel">${esc(t("voice.cancel"))}</button>
          </div>
        </div>`,
        { sticky: true }
      );
      panel.querySelector('[data-voice="accept"]').focus();
    }

    async function start() {
      const lang = LOCALES[I18N.lang] || "en-US";
      rec = new SR();
      rec.lang = lang;
      rec.continuous = true;
      rec.interimResults = false;
      rec.maxAlternatives = 3;
      local = await tryLocal(rec, lang);

      rec.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (!e.results[i].isFinal) continue;
          let cmd = null;
          for (let a = 0; a < e.results[i].length && !cmd; a++) cmd = commandOf(e.results[i][a].transcript);
          if (cmd) {
            onCommand(cmd);
            showPanel(`<p class="voice-status voice-heard">✓ ${esc(t(`voice.cmd.${cmd}`))}</p>`);
          }
        }
      };
      rec.onerror = (e) => {
        if (e.error === "no-speech" || e.error === "aborted") return; // einfach weiter zuhören
        const key =
          e.error === "not-allowed" || e.error === "service-not-allowed"
            ? "voice.errDenied"
            : e.error === "network"
              ? "voice.errNetwork"
              : "voice.errGeneric";
        stop();
        showPanel(`<p class="voice-status voice-error">${esc(t(key))}</p>`);
      };
      // Browser beenden die Erkennung nach einer Pause von selbst -> neu starten
      rec.onend = () => {
        if (!on) return;
        try {
          rec.start();
        } catch {
          stop();
        }
      };

      on = true;
      paintButton();
      showListening();
      try {
        rec.start();
      } catch (err) {
        console.warn("Sprachsteuerung:", err);
        stop();
        showPanel(`<p class="voice-status voice-error">${esc(t("voice.errGeneric"))}</p>`);
      }
    }

    function stop() {
      const wasOn = on;
      on = false;
      if (rec) {
        rec.onend = null;
        try {
          rec.abort();
        } catch {
          /* schon aus */
        }
        rec = null;
      }
      paintButton();
      if (wasOn) showPanel("");
    }

    button.addEventListener("click", () => {
      if (on) return stop();
      if (hasConsent()) return start();
      showConsent();
    });

    panel.addEventListener("click", (e) => {
      const action = e.target.closest("[data-voice]")?.dataset.voice;
      if (action === "accept") {
        saveConsent(true);
        start();
      } else if (action === "cancel") {
        showPanel("");
        button.focus();
      }
    });

    paintButton();
    return { stop, isOn: () => on };
  }

  window.CookVoice = { supported, setup, commandOf, revokeConsent: () => saveConsent(false), hasConsent };
})();
