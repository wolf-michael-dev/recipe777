// Konto-Seite: Name, Passwort, Abmelden, Konto löschen (auth.js)
document.addEventListener("DOMContentLoaded", async () => {
  const t = I18N.t;
  let leaving = false; // Seite wird gerade verlassen (nach Löschen)

  if (!Auth.isLoggedIn()) {
    location.replace("login.html?next=account.html");
    return;
  }

  function render(user) {
    if (!user) return;
    document.getElementById("account-name").textContent = user.displayName;
    document.getElementById("account-email").textContent = user.email;
    document.getElementById("account-avatar").textContent = (user.displayName || "?").trim().charAt(0).toUpperCase();
    const nameInput = document.getElementById("name");
    if (document.activeElement !== nameInput) nameInput.value = user.displayName;
    document.getElementById("verify-note").hidden = !!user.emailVerified;
    document.getElementById("notify-replies").checked = user.notifyReplies !== false;
    document.getElementById("notify-recipes").checked = user.notifyRecipes !== false;
    document.getElementById("notify-hint").hidden = !!user.emailVerified;
    // Für Passwort-Manager: zu welchem Konto das Passwort gehört
    document.querySelectorAll('input[autocomplete="username"]').forEach((el) => (el.value = user.email));
  }

  render(Auth.user());
  const fresh = await Auth.refresh();
  if (fresh === false) {
    location.replace("login.html?next=account.html");
    return;
  }
  render(fresh || Auth.user());

  function message(form, text, ok) {
    const el = form.querySelector(".form-msg");
    el.textContent = text;
    el.className = `form-msg ${ok ? "is-ok" : "is-error"}`;
    el.hidden = !text;
  }

  // Fehler vom Server -> übersetzte Meldung
  function errorKey(status) {
    if (status === 429) return "login.tooMany";
    if (status === 401) return "account.errWrongPassword";
    if (status === 400) return "auth.errInput";
    if (status === 403) return "account.errSession";
    return "auth.errServer";
  }

  // Formular absenden mit gesperrtem Knopf; run() liefert { ok, text } oder wirft bei Netzwerkfehler
  function handle(formId, run) {
    const form = document.getElementById(formId);
    const btn = form.querySelector("button[type=submit]");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      message(form, "");
      btn.disabled = true;
      try {
        const result = await run(form);
        if (result) message(form, result.text, result.ok);
      } catch {
        message(form, t("login.backend"), false);
      }
      btn.disabled = false;
      // Token ungültig geworden -> neu anmelden
      if (!leaving && !Auth.isLoggedIn()) location.replace("login.html?next=account.html");
    });
  }

  // Schalter speichern sofort
  const notifyMsg = document.getElementById("notify-msg");
  [
    ["notify-replies", "notifyReplies"],
    ["notify-recipes", "notifyRecipes"],
  ].forEach(([elId, field]) => {
    const notifyBox = document.getElementById(elId);
    notifyBox.addEventListener("change", async () => {
      const wanted = notifyBox.checked;
      notifyBox.disabled = true;
      notifyMsg.hidden = true;
      let ok = false;
      try {
        const r = await Auth.api("/me", { method: "PATCH", body: { [field]: wanted, lang: I18N.lang } });
        if (r.ok) {
          Auth.saveSession({ token: Auth.token(), user: r.data.user });
          render(r.data.user);
          ok = true;
        }
      } catch {}
      if (!ok) notifyBox.checked = !wanted;
      notifyMsg.textContent = t(ok ? "account.saved" : "auth.errServer");
      notifyMsg.className = `form-msg ${ok ? "is-ok" : "is-error"}`;
      notifyMsg.hidden = false;
      notifyBox.disabled = false;
    });
  });

  handle("name-form", async () => {
    const name = document.getElementById("name").value.trim();
    if (!name) return { ok: false, text: t("auth.errName") };
    const r = await Auth.api("/me", { method: "PATCH", body: { displayName: name } });
    if (!r.ok) return { ok: false, text: t(errorKey(r.status)) };
    Auth.saveSession({ token: Auth.token(), user: r.data.user });
    render(r.data.user);
    return { ok: true, text: t("account.saved") };
  });

  handle("password-form", async (form) => {
    const current = document.getElementById("current-password");
    const next = document.getElementById("new-password");
    if (!current.value) return { ok: false, text: t("auth.errPasswordEmpty") };
    if (next.value.length < 8) return { ok: false, text: t("auth.errPasswordShort") };
    const r = await Auth.api("/password", {
      method: "POST",
      body: { currentPassword: current.value, newPassword: next.value },
    });
    if (!r.ok) return { ok: false, text: t(errorKey(r.status)) };
    Auth.saveSession(r.data); // neuer Token; andere Geräte sind jetzt abgemeldet
    form.reset();
    render(r.data.user);
    return { ok: true, text: t("account.passwordChanged") };
  });

  handle("delete-form", async () => {
    const pw = document.getElementById("delete-password");
    if (!pw.value) return { ok: false, text: t("auth.errPasswordEmpty") };
    if (!confirm(t("account.deleteConfirm"))) return null;
    const r = await Auth.api("/me", { method: "DELETE", body: { password: pw.value } });
    if (!r.ok) return { ok: false, text: t(errorKey(r.status)) };
    Auth.logout();
    leaving = true;
    alert(t("account.deleted"));
    location.replace("profile.html");
    return null;
  });

  // Datenexport: Datei vom Server holen und als Download anbieten
  document.getElementById("export-btn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const sub = document.getElementById("export-sub");
    btn.disabled = true;
    sub.removeAttribute("data-i18n");
    sub.textContent = t("account.exporting");
    try {
      const res = await fetch(`${API_BASE}/api/auth/export`, { headers: { Authorization: `Bearer ${Auth.token()}` } });
      if (res.status === 403) {
        Auth.clear();
        location.replace("login.html?next=account.html");
        return;
      }
      if (!res.ok) throw new Error(res.status === 429 ? "tooMany" : `HTTP ${res.status}`);
      const blob = await res.blob();
      const name = `recipe777-${new Date().toISOString().slice(0, 10)}.json`;
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), { href: url, download: name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      sub.textContent = t("account.exportDone");
    } catch (err) {
      sub.textContent = t(err.message === "tooMany" ? "login.tooMany" : "auth.errServer");
    }
    btn.disabled = false;
  });

  document.getElementById("verify-resend").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const text = document.getElementById("verify-note-text");
    btn.disabled = true;
    try {
      const r = await Auth.resendVerification();
      text.removeAttribute("data-i18n");
      text.textContent = t(r.ok ? "verify.resent" : r.status === 429 ? "login.tooMany" : "auth.errServer");
      if (!r.ok) btn.disabled = false;
    } catch {
      text.textContent = t("login.backend");
      btn.disabled = false;
    }
  });

  document.getElementById("logout-btn").addEventListener("click", () => {
    Auth.logout();
    location.replace("profile.html");
  });

  document.getElementById("logout-all-btn").addEventListener("click", async () => {
    if (!confirm(t("account.logoutAllConfirm"))) return;
    try {
      await Auth.api("/logout-all", { method: "POST" });
    } catch {
      alert(t("login.backend"));
      return;
    }
    Auth.logout();
    location.replace("profile.html");
  });
});
