// =========================================
// Rezept teilen: Bild-Karte (Foto + Titel + Kurzbeschreibung) + Text + Link
// =========================================
// - Die Karte wird im Browser auf einem <canvas> gezeichnet (1080 × 1350, JPEG).
// - Auf dem Handy öffnet "Teilen" das System-Menü (WhatsApp, Telegram, …)
//   mit Bild, Text und Link. Am PC: Bild speichern, Text kopieren, WhatsApp/Telegram.
(function () {
  const W = 1080;
  const H = 1350;
  const PHOTO_H = 780;
  const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

  const t = (k, p) => I18N.t(k, p);

  // Link zur Rezeptseite ohne Zusatz-Parameter
  const recipeUrl = (recipe) => {
    const url = new URL(location.href);
    // lang: Link-Vorschau (backend/site-server.mjs) in der Sprache des Absenders
    url.search = `?id=${encodeURIComponent(recipe.id)}&lang=${I18N.lang}`;
    url.hash = "";
    return url.toString();
  };

  // "2 reife Tomaten (oder …)" -> "2 reife Tomaten"
  const shortIngredient = (s) => String(s).replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+/g, " ").trim();

  function tagNames(recipe) {
    return (recipe.tags || []).map((id) => RecipeUI.tagTitle(id)).filter(Boolean);
  }

  // Kurzbeschreibung, z. B. "⏱ 10 Min. · 👤 2 Pers. · Italienisch, Vegetarisch"
  function metaLine(recipe) {
    return [
      `⏱ ${recipe.prepTime} ${t("unit.min")}`,
      `👤 ${window.Portions?.state.current || recipe.portions || 4} ${t("unit.persons")}`,
    ].join("  ·  ");
  }

  // Großbuchstaben mitten in der Liste klein ("…, Небольшой пучок" -> "небольшой пучок")
  // (nicht im Deutschen – dort werden Nomen großgeschrieben)
  const lowerFirst = (s) => (I18N.lang !== "de" && /^\p{Lu}\p{Ll}/u.test(s) ? s[0].toLocaleLowerCase(I18N.lang) + s.slice(1) : s);

  function ingredientsLine(recipe, max = 3) {
    // Mengen passend zur gewählten Portionenzahl (js/portions.js)
    const factor = window.Portions?.state.factor || 1;
    const list = (recipe.ingredients || [])
      .map((s) => (window.Portions ? Portions.scaleText(s, factor) : s))
      .map(shortIngredient)
      .filter(Boolean)
      .map((s, i) => (i === 0 ? s : lowerFirst(s)));
    if (!list.length) return "";
    const more = list.length > max ? ` ${t("share.more", { n: list.length - max })}` : "";
    return `${t("share.ingredients")}: ${list.slice(0, max).join(", ")}${more}`;
  }

  function shareText(recipe) {
    const tags = tagNames(recipe);
    return [
      `🍽 ${recipe.title}`,
      metaLine(recipe) + (tags.length ? `  ·  ${tags.join(", ")}` : ""),
      ingredientsLine(recipe),
    ]
      .filter(Boolean)
      .join("\n");
  }

  // ---------- Zeichnen ----------
  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = "anonymous"; // Server sendet CORS-Header, sonst wäre das Canvas "verschmutzt"
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  // Text in Zeilen umbrechen, höchstens maxLines (letzte Zeile mit …)
  function wrap(ctx, text, maxWidth, maxLines) {
    const words = String(text).split(/\s+/);
    const lines = [];
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth || !line) line = test;
      else {
        lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
    if (lines.length > maxLines) {
      lines.length = maxLines;
      let last = lines[maxLines - 1];
      while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
      lines[maxLines - 1] = `${last.trimEnd()}…`;
    }
    return lines;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  async function drawCard(recipe) {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    const style = RecipeUI.styleFor(recipe.category);

    // Hintergrund
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    // Foto (zugeschnitten wie object-fit: cover) oder Farbfläche mit Emoji
    const img = await loadImage(recipe.imageUrl);
    if (img) {
      const iw = img.naturalWidth || 1200;
      const ih = img.naturalHeight || 900;
      const scale = Math.max(W / iw, PHOTO_H / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, PHOTO_H);
      ctx.clip();
      ctx.drawImage(img, (W - dw) / 2, (PHOTO_H - dh) / 2, dw, dh);
      ctx.restore();
    } else {
      const g = ctx.createLinearGradient(0, 0, W, PHOTO_H);
      g.addColorStop(0, style.color || "#0a84ff");
      g.addColorStop(1, "#111114");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, PHOTO_H);
      ctx.font = `260px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(style.emoji || "🍽", W / 2, PHOTO_H / 2);
      ctx.textAlign = "left";
    }

    // Kategorie-Chip auf dem Foto
    const catTitle = style.title || "";
    if (catTitle) {
      ctx.font = `600 34px ${FONT}`;
      ctx.textBaseline = "middle";
      const label = `${style.emoji || ""} ${catTitle}`.trim();
      const cw = ctx.measureText(label).width + 48;
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
      roundRect(ctx, 48, 48, cw, 68, 34);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(label, 72, 83);
    }

    // Textbereich
    const x = 64;
    const maxW = W - x * 2;
    let y = PHOTO_H + 64;
    ctx.textBaseline = "top";

    ctx.fillStyle = "#111114";
    ctx.font = `800 70px ${FONT}`;
    for (const line of wrap(ctx, recipe.title, maxW, 2)) {
      ctx.fillText(line, x, y);
      y += 84;
    }

    y += 14;
    ctx.fillStyle = "#0a84ff";
    ctx.font = `600 38px ${FONT}`;
    ctx.fillText(metaLine(recipe), x, y);
    y += 62;

    const tags = tagNames(recipe);
    if (tags.length) {
      ctx.fillStyle = "#4b5563";
      ctx.font = `500 34px ${FONT}`;
      ctx.fillText(wrap(ctx, tags.join("  ·  "), maxW, 1)[0], x, y);
      y += 56;
    }

    const ing = ingredientsLine(recipe, 4);
    if (ing && y < H - 200) {
      ctx.fillStyle = "#6b7280";
      ctx.font = `400 32px ${FONT}`;
      const room = Math.max(1, Math.floor((H - 150 - y) / 44));
      for (const line of wrap(ctx, ing, maxW, Math.min(2, room))) {
        ctx.fillText(line, x, y);
        y += 44;
      }
    }

    // Fußzeile mit Marke
    ctx.fillStyle = "#e5e7eb";
    ctx.fillRect(x, H - 110, maxW, 2);
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#111114";
    ctx.font = `800 36px ${FONT}`;
    ctx.fillText("Recipe777", x, H - 56);
    ctx.textAlign = "right";
    ctx.fillStyle = "#6b7280";
    ctx.font = `500 30px ${FONT}`;
    ctx.fillText(t("share.cta"), W - x, H - 56);
    ctx.textAlign = "left";

    return new Promise((resolve) => {
      try {
        canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.9);
      } catch {
        resolve(null); // Canvas blockiert (fremdes Bild ohne CORS)
      }
    });
  }

  // ---------- Bottom Sheet ----------
  function fileName(recipe) {
    const slug = String(recipe.title)
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
    return `recipe777-${slug || recipe.id}.jpg`;
  }

  function init(recipe, openBtn) {
    const sheet = document.getElementById("share-sheet");
    const backdrop = document.getElementById("share-backdrop");
    const preview = document.getElementById("share-preview");
    const textEl = document.getElementById("share-text");
    const nativeBtn = document.getElementById("share-native");
    const saveLink = document.getElementById("share-save");
    const copyBtn = document.getElementById("share-copy");
    const waLink = document.getElementById("share-whatsapp");
    const tgLink = document.getElementById("share-telegram");
    const status = document.getElementById("share-status");
    if (!sheet || !openBtn) return;

    const url = recipeUrl(recipe);
    let file = null;
    let blobUrl = null;
    let ready = null;

    // Andere Portionenzahl -> Karte beim nächsten Öffnen neu zeichnen
    document.addEventListener("portions:change", () => {
      if (!ready) return;
      ready = null;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      blobUrl = null;
      file = null;
      preview.hidden = true;
      sheet.classList.add("loading");
    });

    // Karte erst beim ersten Öffnen zeichnen, danach wiederverwenden
    function prepare() {
      if (ready) return ready;
      ready = Promise.all([RecipeUI.loadTags().catch(() => {}), RecipeUI.loadCategories().catch(() => {})])
        .then(() => drawCard(recipe))
        .then((blob) => {
          const text = shareText(recipe);
          textEl.textContent = `${text}\n${url}`;
          waLink.href = `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;
          tgLink.href = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
          if (blob) {
            file = new File([blob], fileName(recipe), { type: "image/jpeg" });
            blobUrl = URL.createObjectURL(blob);
            preview.src = blobUrl;
            preview.hidden = false;
            saveLink.href = blobUrl;
            saveLink.download = file.name;
            saveLink.hidden = false;
          }
          // System-Teilen nur zeigen, wenn der Browser es kann
          nativeBtn.hidden = !navigator.share;
          sheet.classList.remove("loading");
        });
      return ready;
    }

    function show(msg) {
      status.textContent = msg;
      status.hidden = !msg;
    }

    function open() {
      show("");
      sheet.hidden = false;
      backdrop.hidden = false;
      requestAnimationFrame(() => {
        sheet.classList.add("open");
        backdrop.classList.add("open");
      });
      prepare().then(() => (nativeBtn.hidden ? copyBtn : nativeBtn).focus());
    }

    function close() {
      sheet.classList.remove("open");
      backdrop.classList.remove("open");
      setTimeout(() => {
        sheet.hidden = true;
        backdrop.hidden = true;
      }, 250);
      openBtn.focus();
    }

    openBtn.hidden = false;
    openBtn.addEventListener("click", open);
    backdrop.addEventListener("click", close);
    document.getElementById("share-close").addEventListener("click", close);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !sheet.hidden) close();
    });

    // Muss direkt im Klick passieren (Safari), deshalb ist die Karte schon fertig
    nativeBtn.addEventListener("click", async () => {
      const text = shareText(recipe);
      const withFile = { title: recipe.title, text: `${text}\n${url}`, files: file ? [file] : [] };
      try {
        if (file && navigator.canShare?.(withFile)) await navigator.share(withFile);
        else await navigator.share({ title: recipe.title, text, url });
        close();
      } catch (err) {
        if (err.name !== "AbortError") show(t("share.failed"));
      }
    });

    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(textEl.textContent);
        show(t("share.copied"));
      } catch {
        // Fallback: Text markieren, damit man ihn selbst kopieren kann
        const range = document.createRange();
        range.selectNodeContents(textEl);
        const sel = getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        show(t("share.copyManual"));
      }
    });
  }

  window.RecipeShare = { init, shareText, drawCard };
})();
