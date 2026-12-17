// Foto im Vollbild ansehen (Rezeptseite): ganzes Bild ohne Zuschnitt, bei mehreren
// Fotos blättern, vergrößern.
//
//   Lightbox.open(["…/a.jpg", "…/b.jpg"], { index: 0, title: "Borschtsch" })
//
// Bedienung:
//   Blättern   – wischen, Pfeile, Pfeiltasten
//   Zoomen     – doppelt tippen/klicken, zwei Finger, Mausrad, +/− (Taste oder Knopf)
//   Verschieben – mit einem Finger/der Maus ziehen, wenn vergrößert
//   Schließen  – ✕, Esc, Tippen neben das Bild, nach unten wischen
(function () {
  const MAX_SCALE = 4;
  const ZOOM_STEP = 2.5;
  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const t = (key, params) => I18N.t(key, params);
  const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  let dialog, stage, img, counter, live, prevBtn, nextBtn, zoomBtn;
  let urls = [];
  let title = "";
  let index = 0;
  let returnFocus = null;
  // Zoom: scale + Verschiebung (px, Bildmitte = 0/0)
  let scale = 1;
  let tx = 0;
  let ty = 0;

  function build() {
    dialog = document.createElement("dialog");
    dialog.className = "lightbox";
    dialog.setAttribute("aria-label", t("lightbox.title"));
    dialog.innerHTML = `
      <div class="lb-stage">
        <img class="lb-img" alt="" draggable="false" />
      </div>
      <div class="lb-bar">
        <span class="lb-counter" aria-hidden="true"></span>
        <button type="button" class="lb-btn" data-lb="zoom" aria-label="${esc(t("lightbox.zoomIn"))}">＋</button>
        <button type="button" class="lb-btn" data-lb="close" aria-label="${esc(t("lightbox.close"))}">✕</button>
      </div>
      <button type="button" class="lb-btn lb-nav prev" data-lb="prev" aria-label="${esc(t("detail.prevPhoto"))}">‹</button>
      <button type="button" class="lb-btn lb-nav next" data-lb="next" aria-label="${esc(t("detail.nextPhoto"))}">›</button>
      <p class="visually-hidden" aria-live="polite"></p>`;
    document.body.appendChild(dialog);
    stage = dialog.querySelector(".lb-stage");
    img = dialog.querySelector(".lb-img");
    counter = dialog.querySelector(".lb-counter");
    live = dialog.querySelector("[aria-live]");
    prevBtn = dialog.querySelector(".prev");
    nextBtn = dialog.querySelector(".next");
    zoomBtn = dialog.querySelector('[data-lb="zoom"]');

    dialog.addEventListener("click", (e) => {
      const action = e.target.closest("[data-lb]")?.dataset.lb;
      if (action === "close") close();
      else if (action === "prev") show(index - 1);
      else if (action === "next") show(index + 1);
      else if (action === "zoom") zoomTo(scale > 1 ? 1 : ZOOM_STEP);
    });
    dialog.addEventListener("close", () => {
      document.documentElement.classList.remove("lb-open");
      returnFocus?.focus?.({ preventScroll: true });
    });
    dialog.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft" && scale === 1) show(index - 1);
      else if (e.key === "ArrowRight" && scale === 1) show(index + 1);
      else if (e.key === "+" || e.key === "=") zoomTo(Math.min(MAX_SCALE, scale * 1.5));
      else if (e.key === "-") zoomTo(scale / 1.5);
      else if (e.key === "0") zoomTo(1);
      else return;
      e.preventDefault();
    });
    stage.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        zoomTo(scale * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY);
      },
      { passive: false },
    );
    setupPointers();
  }

  // ---------- Zoom & Verschieben ----------
  // Bild so verschieben, dass es den Bildschirm nicht verlässt
  function clamp() {
    const r = stage.getBoundingClientRect();
    const w = img.offsetWidth * scale;
    const h = img.offsetHeight * scale;
    const maxX = Math.max(0, (w - r.width) / 2);
    const maxY = Math.max(0, (h - r.height) / 2);
    tx = Math.min(maxX, Math.max(-maxX, tx));
    ty = Math.min(maxY, Math.max(-maxY, ty));
  }
  function apply(animate) {
    img.style.transition = animate && !reduceMotion() ? "transform 0.2s ease" : "none";
    img.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    dialog.classList.toggle("is-zoomed", scale > 1);
    zoomBtn.textContent = scale > 1 ? "－" : "＋";
    zoomBtn.setAttribute("aria-label", t(scale > 1 ? "lightbox.zoomOut" : "lightbox.zoomIn"));
  }
  // Auf einen Punkt (Bildschirmkoordinaten) hin zoomen; ohne Punkt: Mitte
  function zoomTo(next, cx, cy, animate = true) {
    next = Math.min(MAX_SCALE, Math.max(1, next));
    const r = stage.getBoundingClientRect();
    const px = (cx ?? r.left + r.width / 2) - (r.left + r.width / 2);
    const py = (cy ?? r.top + r.height / 2) - (r.top + r.height / 2);
    // Der Punkt unter dem Finger bleibt an seiner Stelle
    tx = px - ((px - tx) * next) / scale;
    ty = py - ((py - ty) * next) / scale;
    scale = next;
    if (scale === 1) tx = ty = 0;
    clamp();
    apply(animate);
  }

  function setupPointers() {
    const pts = new Map();
    let start = null; // Beginn einer Geste
    let lastTap = { time: 0, x: 0, y: 0 };

    stage.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      try {
        stage.setPointerCapture(e.pointerId);
      } catch {
        /* Zeiger schon weg */
      }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...pts.values()];
      start = {
        x: e.clientX, y: e.clientY, tx, ty, scale,
        dist: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0,
        mid: b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null,
        moved: false, multi: !!b || start?.multi,
      };
    });

    stage.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId) || !start) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...pts.values()];
      if (b && start.dist) {
        // Zwei Finger: zoomen um die Mitte zwischen den Fingern
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        scale = start.scale;
        tx = start.tx;
        ty = start.ty;
        zoomTo((start.scale * dist) / start.dist, start.mid.x, start.mid.y, false);
        start.moved = true;
        return;
      }
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (Math.abs(dx) + Math.abs(dy) > 6) start.moved = true;
      if (scale > 1) {
        tx = start.tx + dx;
        ty = start.ty + dy;
        clamp();
        apply(false);
      } else if (!start.multi) {
        // Nicht vergrößert: Bild folgt dem Finger (blättern / nach unten schließen)
        const vertical = Math.abs(dy) > Math.abs(dx);
        img.style.transition = "none";
        img.style.transform = vertical ? `translateY(${Math.max(0, dy)}px)` : `translateX(${dx}px)`;
        dialog.style.setProperty("--lb-fade", vertical ? String(Math.max(0.3, 1 - Math.max(0, dy) / 400)) : "1");
      }
    });

    const end = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size) {
        // Ein Finger bleibt liegen: von hier aus weiter verschieben
        const [p] = [...pts.values()];
        start = { ...start, x: p.x, y: p.y, tx, ty, scale, dist: 0 };
        return;
      }
      const s = start;
      start = null;
      if (!s) return;
      dialog.style.setProperty("--lb-fade", "1");
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;

      if (!s.moved && e.type === "pointerup") {
        // Doppelt tippen: zoomen / zurück
        const now = Date.now();
        if (now - lastTap.time < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
          lastTap.time = 0;
          zoomTo(scale > 1 ? 1 : ZOOM_STEP, e.clientX, e.clientY);
          return;
        }
        lastTap = { time: now, x: e.clientX, y: e.clientY };
        // Einmal neben das Bild tippen: schließen (kurz warten, ob ein zweiter Tipp kommt)
        if (scale === 1 && e.target === stage) {
          setTimeout(() => lastTap.time === now && close(), 330);
        }
        return;
      }
      if (scale > 1 || s.multi) return;
      if (Math.abs(dy) > Math.abs(dx) && dy > 100) return close();
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) {
        const target = index + (dx < 0 ? 1 : -1);
        if (target >= 0 && target < urls.length) return show(target, dx < 0 ? 1 : -1);
      }
      apply(true); // zurückschnappen
    };
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", end);
  }

  // ---------- Fotos ----------
  function show(i, dir = 0) {
    if (i < 0 || i >= urls.length) return;
    index = i;
    scale = 1;
    tx = ty = 0;
    img.style.transition = "none";
    img.style.transform = dir && !reduceMotion() ? `translateX(${dir * 40}px)` : "none";
    img.style.opacity = dir ? "0" : "1";
    img.src = urls[i];
    img.alt = urls.length > 1 ? `${title} – ${t("detail.photoN", { n: i + 1, total: urls.length })}` : title;
    requestAnimationFrame(() => {
      img.style.transition = reduceMotion() ? "none" : "transform 0.2s ease, opacity 0.2s ease";
      img.style.opacity = "1";
      apply(!!dir);
    });
    const many = urls.length > 1;
    counter.textContent = many ? `${i + 1} / ${urls.length}` : "";
    prevBtn.hidden = nextBtn.hidden = !many;
    prevBtn.disabled = i === 0;
    nextBtn.disabled = i === urls.length - 1;
    if (many) live.textContent = t("detail.photoN", { n: i + 1, total: urls.length });
    // Nachbarn vorladen
    [i - 1, i + 1].forEach((n) => urls[n] && (new Image().src = urls[n]));
  }

  // returnFocus: wohin der Fokus nach dem Schließen geht (Standard: was gerade fokussiert ist)
  function open(list, { index: i = 0, title: name = "", returnFocus: back = null } = {}) {
    urls = (list || []).filter(Boolean);
    if (!urls.length) return;
    if (!dialog) build();
    title = name;
    returnFocus = back || document.activeElement;
    document.documentElement.classList.add("lb-open");
    dialog.showModal();
    show(Math.min(Math.max(0, i), urls.length - 1));
    dialog.querySelector('[data-lb="close"]').focus({ preventScroll: true });
  }

  function close() {
    if (dialog?.open) dialog.close();
  }

  window.Lightbox = { open, close };
})();
