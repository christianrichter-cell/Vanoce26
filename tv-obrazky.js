"use strict";
/* Fotky na pozadí televize: první patří okruhu, dalších pět jeho otázkám. Kde by každý záběr napovídal, je null a zůstane fotka okruhu.
   Obrázky se berou z JustWatch stejně jako plakáty na hlavní stránce. Když se nenačtou, kvíz běží dál na zeleném pozadí. */
const FOTKY = (() => {
  const PHOTOS = [
    ["9368697", "9368694", null, "319546597", "11257829", "256139915"], // České pohádky
    ["256720949", "203638520", "8712210", null, "8722109", "89141025"], // Vánoce ve světě
    ["54198895", "277828", "258304225", "72515804", null, "345572460"], // Postavy a hlášky
    ["93113675", "13318362", "256720948", "319970131", "205387943", "344572402"], // Zákulisí filmů
    ["310571689", "191742952", "72515680", "8731318", "323216608", "244083093"], // Harry Potter
  ];
  const ZOOM = { 319546597: 1.16 }; // schová černé okraje a logo televize
  const box = document.createElement("div");
  box.className = "photo";
  box.setAttribute("aria-hidden", "true");
  document.body.prepend(box);
  let current = null, warm = null; // warm drží další fotku v paměti, aby naskočila hned

  const pick = (topic, place) => { const row = PHOTOS[topic - 1]; return row ? row[place] || row[0] : null; };
  const load = (id) => {
    const img = new Image();
    img.alt = "";
    if (ZOOM[id]) img.style.transform = "scale(" + ZOOM[id] + ")";
    img.referrerPolicy = "no-referrer";
    img.src = "https://images.justwatch.com/backdrop/" + id + "/s1920/foto.jpg";
    return img;
  };
  const clear = () => { box.textContent = ""; document.body.classList.remove("with-photo"); };

  return {
    /** place 0 je fotka okruhu, 1 až 5 fotka otázky. Bez okruhu se fotka schová. */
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
    waiting: () => Boolean(current) && !(box.children.length === 1 && box.firstChild.src.includes("/" + current + "/")),
    warm(topic, place) { const id = pick(topic, place); if (id && id !== current) warm = load(id); },
  };
})();
