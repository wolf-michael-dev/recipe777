// =========================================
// Anonymes Feedback (pages/feedback.html, backend/feedback.js)
// =========================================
// Schickt Text + optional 👍/👎, die Seite, von der man kam (nur Seitenname und
// ggf. Rezept-ID), und die Sprache. Keine Kontaktdaten.
// Aufruf mit ?from=recipe-detail&id=12 merkt sich die Herkunft.
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("feedback-form");
  if (!form) return;
  const t = (k, v) => I18N.t(k, v);
  const text = document.getElementById("feedback-message");
  const count = document.getElementById("feedback-count");
  const msg = document.getElementById("feedback-msg");
  const btn = form.querySelector(".submit-btn");
  const thanks = document.getElementById("feedback-thanks");
  const MAX = 1000;
  let mood = 0;

  const params = new URLSearchParams(location.search);
  const from = (params.get("from") || "").replace(/[^a-z0-9-]/g, "").slice(0, 40);
  const id = (params.get("id") || "").replace(/\D/g, "").slice(0, 9);
  const page = from ? (id ? `${from}?id=${id}` : from) : null;

  // Bot-Nachweis schon beim Öffnen rechnen, dann wartet beim Absenden niemand
  Auth.warmBotProof?.();

  function updateCount() {
    count.textContent = `${text.value.length} / ${MAX}`;
  }
  text.addEventListener("input", updateCount);
  updateCount();

  form.querySelectorAll(".feedback-mood-btn").forEach((b) => {
    b.addEventListener("click", () => {
      const value = Number(b.dataset.mood);
      mood = mood === value ? 0 : value; // nochmal tippen = abwählen
      form.querySelectorAll(".feedback-mood-btn").forEach((x) => {
        x.setAttribute("aria-checked", String(Number(x.dataset.mood) === mood));
      });
    });
  });

  function show(message, ok) {
    msg.hidden = !message;
    msg.textContent = message || "";
    msg.className = `form-msg ${ok ? "is-ok" : "is-error"}`;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const message = text.value.trim();
    if (message.length < 3) {
      show(t("feedback.tooShort"));
      text.focus();
      return;
    }
    btn.disabled = true;
    show("");
    try {
      const r = await Auth.api("/feedback", {
        method: "POST",
        base: "/api",
        proof: true,
        body: {
          message,
          mood,
          page,
          lang: I18N.lang,
          website: document.getElementById("feedback-website").value,
        },
      });
      if (!r.ok) {
        show(t(r.data.code === "RATE_LIMIT" ? "feedback.tooMany" : "feedback.error"));
        return;
      }
      form.hidden = true;
      thanks.hidden = false;
      thanks.querySelector("button")?.focus();
    } catch {
      show(t("feedback.offline"));
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("feedback-again")?.addEventListener("click", () => {
    text.value = "";
    mood = 0;
    form.querySelectorAll(".feedback-mood-btn").forEach((x) => x.setAttribute("aria-checked", "false"));
    updateCount();
    thanks.hidden = true;
    form.hidden = false;
    text.focus();
  });
});
