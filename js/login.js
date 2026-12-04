// Anmelden / Registrieren mit Nutzer-Konto (auth.js)
document.addEventListener("DOMContentLoaded", () => {
  const t = I18N.t;
  const form = document.getElementById("auth-form");
  const nameGroup = document.getElementById("name-group");
  const nameInput = document.getElementById("name");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const passwordHint = document.getElementById("password-hint");
  const submitBtn = document.getElementById("submit-btn");
  const msg = document.getElementById("form-msg");
  const heading = document.getElementById("auth-heading");
  const subtitle = document.getElementById("auth-subtitle");
  const tabs = document.querySelectorAll(".auth-tab");

  // Nach dem Login zurück zur Seite, von der man kam (?next=favorites.html), sonst Profil
  const next = new URLSearchParams(location.search).get("next");
  const target = next && /^[a-z0-9-]+\.html(\?[\w=&%.-]*)?$/i.test(next) ? next : "profile.html";

  if (Auth.isLoggedIn()) {
    location.replace(target);
    return;
  }

  let mode = new URLSearchParams(location.search).get("mode") === "register" ? "register" : "login";

  function setMode(m) {
    mode = m;
    const reg = mode === "register";
    tabs.forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.mode === mode)));
    nameGroup.hidden = !reg;
    passwordHint.hidden = !reg;
    document.getElementById("forgot-link").hidden = reg;
    passwordInput.autocomplete = reg ? "new-password" : "current-password";
    heading.textContent = t(reg ? "auth.registerHeading" : "auth.loginHeading");
    subtitle.textContent = t(reg ? "auth.registerSub" : "auth.loginSub");
    submitBtn.textContent = t(reg ? "auth.submitRegister" : "auth.submitLogin");
    showError("");
  }

  function showError(text) {
    msg.textContent = text;
    msg.hidden = !text;
  }

  tabs.forEach((tab) => tab.addEventListener("click", () => setMode(tab.dataset.mode)));
  document.addEventListener("languagechange", () => setMode(mode));
  setMode(mode);

  // Gleiche Regeln wie der Server (users.js), aber mit übersetzten Meldungen
  function validate() {
    const email = emailInput.value.trim();
    if (mode === "register" && !nameInput.value.trim()) return { el: nameInput, key: "auth.errName" };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { el: emailInput, key: "auth.errEmail" };
    if (mode === "register" && passwordInput.value.length < 8) return { el: passwordInput, key: "auth.errPasswordShort" };
    if (mode === "login" && !passwordInput.value) return { el: passwordInput, key: "auth.errPasswordEmpty" };
    return null;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      showError(t(problem.key));
      problem.el.focus();
      return;
    }

    showError("");
    submitBtn.disabled = true;
    submitBtn.textContent = t("login.checking");

    try {
      const email = emailInput.value.trim();
      const r =
        mode === "register"
          ? await Auth.register(email, passwordInput.value, nameInput.value.trim())
          : await Auth.login(email, passwordInput.value);

      if (r.ok) {
        location.replace(target); // "Zurück" führt nicht wieder zum Login
        return;
      }
      const key =
        r.status === 429 ? "login.tooMany"
        : r.status === 409 ? "auth.errEmailTaken"
        : r.status === 401 ? "auth.errInvalid"
        : r.status === 400 ? "auth.errInput"
        : "auth.errServer";
      showError(t(key));
    } catch {
      showError(t("login.backend"));
    }
    submitBtn.disabled = false;
    submitBtn.textContent = t(mode === "register" ? "auth.submitRegister" : "auth.submitLogin");
  });
});
