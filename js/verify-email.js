// E-Mail bestätigen: Link aus der E-Mail (?token=…) beim Server einlösen
document.addEventListener("DOMContentLoaded", async () => {
  const t = I18N.t;
  const heading = document.getElementById("verify-heading");
  const text = document.getElementById("verify-text");
  const next = document.getElementById("verify-next");
  const token = new URLSearchParams(location.search).get("token");
  history.replaceState(null, "", location.pathname); // Token nicht im Verlauf lassen

  function show(headKey, textKey, ok) {
    heading.removeAttribute("data-i18n");
    heading.textContent = t(headKey);
    text.textContent = textKey ? t(textKey) : "";
    next.hidden = false;
    // Fehlgeschlagen und angemeldet: zur Konto-Seite, dort gibt es "erneut senden"
    if (!ok && Auth.isLoggedIn()) {
      next.href = "account.html";
      next.removeAttribute("data-i18n");
      next.textContent = t("account.title");
    }
  }

  if (!token) return show("verify.failed", "verify.failedText", false);

  try {
    const res = await fetch(`${API_BASE}/api/auth/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (res.ok) {
      const { user } = await res.json();
      // Angemeldet mit demselben Konto? Dann den gespeicherten Nutzer auffrischen
      if (Auth.isLoggedIn() && Auth.user()?.id === user.id) Auth.saveSession({ token: Auth.token(), user });
      show("verify.done", "verify.doneText", true);
    } else {
      show("verify.failed", res.status === 429 ? "login.tooMany" : "verify.failedText", false);
    }
  } catch {
    show("verify.failed", "login.backend", false);
  }
});
