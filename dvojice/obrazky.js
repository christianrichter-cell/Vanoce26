"use strict";
/* Fotky na pozadí televize: první patří okruhu, dalších deset jeho otázkám. Kde by záběr napovídal, je null a zůstane fotka okruhu.
   Když se obrázek nenačte, kvíz běží dál na modrém pozadí. */
const FOTKY = (() => {
  // Volné fotky z Wikimedia Commons (autoři ve fotky.html), filmové záběry z JustWatch.
  const PHOTOS = [
    [], [], [], [], [],
  ];
  const box = document.createElement("div");
  box.className = "photo";
  box.setAttribute("aria-hidden", "true");
  document.body.prepend(box);
  let current = null, warm = null; // warm drží další fotku v paměti, aby naskočila hned

  const pick = (topic, place) => { const row = PHOTOS[topic - 1]; return row ? row[place] || row[0] || null : null; };
  const load = (url) => {
    const img = new Image();
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.src = url;
    return img;
  };
  const clear = () => { box.textContent = ""; document.body.classList.remove("with-photo"); };

  return {
    PHOTOS,
    /** place 0 je fotka okruhu, 1 až 10 fotka otázky. Bez okruhu se fotka schová. */
    show(topic, place, dim) {
      document.body.classList.toggle("dim", Boolean(dim));
      const id = topic ? pick(topic, place) : null;
      if (id === current) return;
      current = id;
      if (!id) { clear(); return; }
      const img = load(id);
      img.onload = () => {
        if (current !== id) return;
        const old = [...box.children];
        box.append(img);
        document.body.classList.add("with-photo");
        setTimeout(() => old.forEach((n) => n.remove()), 900);
      };
      img.onerror = () => { if (current === id) clear(); };
    },
    waiting: () => Boolean(current) && !(box.children.length === 1 && box.firstChild.src === current),
    warm(topic, place) { const id = pick(topic, place); if (id && id !== current) warm = load(id); },
  };
})();
