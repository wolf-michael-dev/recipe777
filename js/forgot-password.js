// Passwort vergessen: ohne ?token= -> Link anfordern, mit ?token= -> neues Passwort setzen
document.addEventListener("DOMContentLoaded", () => {
  const t = I18N.t;
  const token = new URLSearchParams(location.search).get("token");
  const requestForm = document.getElementById("request-form");
  const resetForm = document.getElementById("reset-form");

  function message(form, text, ok) {
    const el = form.querySelector(".form-msg");
    el.textContent = text;
    el.className = `form-msg ${ok ? "is-ok" : "is-error"}`;
    el.hidden = !text;
  }

  // "/forgot" braucht den Bot-Nachweis (gegen Mail-Spam an fremde Adressen)
  async function post(path, body, retry = true) {
    let headers = { "Content-Type": "application/json" };
    if (path === "/forgot") headers = await Auth.botHeaders(headers);
    const res = await fetch(`${API_BASE}/api/auth${path}`, { method: "POST", headers, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (res.status === 428 && data.code === "BOT_CHECK" && retry) return post(path, body, false);
    return { ok: res.ok, status: res.status, data };
  }

  if (!token) {
    requestForm.hidden = false;
    const email = document.getElementById("email");
    email.focus();
    requestForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
        message(requestForm, t("auth.errEmail"), false);
        return;
      }
      const btn = requestForm.querySelector("button");
      btn.disabled = true;
      try {
        const r = await post("/forgot", { email: email.value.trim(), lang: I18N.lang });
        if (r.status === 429) message(requestForm, t("login.tooMany"), false);
        else if (!r.ok) message(requestForm, t("auth.errServer"), false);
        else message(requestForm, t("forgot.sent"), true); // gleich, ob es das Konto gibt
      } catch {
        message(requestForm, t("login.backend"), false);
      }
      btn.disabled = false;
    });
    return;
  }

  // Token nicht im Verlauf/Lesezeichen stehen lassen
  history.replaceState(null, "", location.pathname);

  resetForm.hidden = false;
  const pw = document.getElementById("new-password");
  pw.focus();
  resetForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (pw.value.length < 8) {
      message(resetForm, t("auth.errPasswordShort"), false);
      return;
    }
    const btn = resetForm.querySelector("button");
    btn.disabled = true;
    try {
      const r = await post("/reset", { token, password: pw.value });
      if (r.ok) {
        Auth.clear(); // evtl. anderes Konto auf diesem Gerät abmelden
        Auth.saveSession(r.data); // direkt angemeldet; Favoriten holt die nächste Seite
        message(resetForm, t("reset.done"), true);
        setTimeout(() => location.replace("profile.html"), 1200);
        return;
      }
      if (r.data.code === "BAD_TOKEN") {
        message(resetForm, t("reset.badToken"), false);
        document.getElementById("reset-again").hidden = false;
      } else {
        message(resetForm, t(r.status === 429 ? "login.tooMany" : r.status === 400 ? "auth.errInput" : "auth.errServer"), false);
      }
    } catch {
      message(resetForm, t("login.backend"), false);
    }
    btn.disabled = false;
  });
});
