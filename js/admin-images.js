// Fotos eines Rezepts im Admin-Formular verwalten: hinzufügen (mehrere auf einmal),
// sortieren (Pfeile oder Ziehen), entfernen. Das erste Foto ist das Titelbild.
//
//   const images = AdminImages.init({ list, input });
//   images.set(recipe.images)   – vorhandene Fotos [{ file, url }] beim Bearbeiten
//   images.appendTo(formData)   – Reihenfolge ("imageOrder") + neue Dateien ("images")
//   images.changed()            – wurde etwas geändert?
//
// Server: server.js (uploadImages, imageOrder) – gleiche Grenzen wie hier.
(function () {
  const TYPES = ["image/jpeg", "image/png", "image/webp"];
  const MAX_MB = 10;
  const MAX_COUNT = 12;

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const t = (key, params) => I18N.t(key, params);

  function init({ list, input }) {
    // { file, url } = schon gespeichert, { blob, url } = neu gewählt
    let items = [];
    let initial = "";
    let dragFrom = null;

    const key = () => items.map((it) => it.file || it.url).join("|");

    function render(focusIndex, focusAction) {
      list.innerHTML = items.length
        ? items
            .map(
              (it, i) => `
          <li class="img-item${i === 0 ? " is-cover" : ""}" draggable="true" data-index="${i}">
            <img src="${esc(it.url)}" alt="" />
            ${i === 0 ? `<span class="img-cover-badge">${esc(t("admin.imgCover"))}</span>` : ""}
            ${it.blob ? `<span class="img-new-badge">${esc(t("admin.imgNew"))}</span>` : ""}
            <div class="img-actions">
              <button type="button" data-img="left" ${i === 0 ? "disabled" : ""}
                aria-label="${esc(t("admin.imgLeft", { n: i + 1 }))}" title="${esc(t("admin.imgLeft", { n: i + 1 }))}">←</button>
              ${i === 0 ? "" : `<button type="button" data-img="cover"
                aria-label="${esc(t("admin.imgMakeCover", { n: i + 1 }))}" title="${esc(t("admin.imgMakeCover", { n: i + 1 }))}">★</button>`}
              <button type="button" data-img="right" ${i === items.length - 1 ? "disabled" : ""}
                aria-label="${esc(t("admin.imgRight", { n: i + 1 }))}" title="${esc(t("admin.imgRight", { n: i + 1 }))}">→</button>
              <button type="button" data-img="remove" class="img-remove"
                aria-label="${esc(t("admin.imgRemove", { n: i + 1 }))}" title="${esc(t("admin.imgRemove", { n: i + 1 }))}">✕</button>
            </div>
          </li>`,
            )
            .join("")
        : `<li class="img-empty">${esc(t("admin.imgNone"))}</li>`;
      const label = input.closest("label");
      if (label) label.hidden = items.length >= MAX_COUNT;
      if (focusIndex != null) {
        const li = list.querySelector(`[data-index="${focusIndex}"]`);
        (li?.querySelector(`[data-img="${focusAction}"]:not([disabled])`) || li?.querySelector("button:not([disabled])"))?.focus();
      }
    }

    function move(from, to) {
      if (to < 0 || to >= items.length || from === to) return;
      const [it] = items.splice(from, 1);
      items.splice(to, 0, it);
    }

    list.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-img]");
      if (!btn) return;
      const i = Number(btn.closest("[data-index]").dataset.index);
      const action = btn.dataset.img;
      if (action === "left") move(i, i - 1);
      if (action === "right") move(i, i + 1);
      if (action === "cover") move(i, 0);
      if (action === "remove") {
        const [it] = items.splice(i, 1);
        if (it.blob) URL.revokeObjectURL(it.url);
      }
      const next = { left: i - 1, right: i + 1, cover: 0, remove: Math.min(i, items.length - 1) }[action];
      render(items.length ? next : null, action === "remove" ? "remove" : action === "cover" ? "right" : action);
    });

    // Ziehen & Ablegen (Maus); auf dem Handy gehen die Pfeile
    list.addEventListener("dragstart", (e) => {
      const li = e.target.closest("[data-index]");
      if (!li) return;
      dragFrom = Number(li.dataset.index);
      e.dataTransfer.effectAllowed = "move";
      li.classList.add("is-dragging");
    });
    list.addEventListener("dragover", (e) => {
      if (dragFrom == null) return;
      e.preventDefault();
      list.querySelectorAll(".drop-target").forEach((el) => el.classList.remove("drop-target"));
      e.target.closest("[data-index]")?.classList.add("drop-target");
    });
    list.addEventListener("drop", (e) => {
      const li = e.target.closest("[data-index]");
      if (dragFrom == null || !li) return;
      e.preventDefault();
      move(dragFrom, Number(li.dataset.index));
      dragFrom = null;
      render();
    });
    list.addEventListener("dragend", () => {
      dragFrom = null;
      render();
    });

    input.addEventListener("change", () => {
      const files = [...input.files];
      input.value = "";
      const problems = [];
      for (const blob of files) {
        if (items.length >= MAX_COUNT) {
          problems.push(t("admin.imgTooMany", { n: MAX_COUNT }));
          break;
        }
        if (!TYPES.includes(blob.type)) {
          problems.push(`${blob.name}: ${t("admin.imageType")}`);
          continue;
        }
        if (blob.size > MAX_MB * 1024 * 1024) {
          problems.push(`${blob.name}: ${t("admin.imageTooBig")}`);
          continue;
        }
        items.push({ blob, url: URL.createObjectURL(blob) });
      }
      render();
      if (problems.length) alert(problems.join("\n"));
    });

    render();

    return {
      set(images) {
        items = (images || []).map(({ file, url }) => ({ file, url }));
        initial = key();
        render();
      },
      changed: () => key() !== initial,
      count: () => items.length,
      appendTo(formData) {
        let n = 0;
        const order = items.map((it) => {
          if (it.file) return `file:${it.file}`;
          formData.append("images", it.blob, it.blob.name);
          return `new:${n++}`;
        });
        formData.append("imageOrder", JSON.stringify(order));
      },
    };
  }

  window.AdminImages = { init };
})();
