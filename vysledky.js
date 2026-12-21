"use strict";
(() => {
  const S = SCHEDULE;
  const app = document.getElementById("app");
  const CACHE = "v26-program";
  let shown = null;
  let changedAt = performance.now();
  let timer = 0;
  let busy = false;

  const read = () => { try { return JSON.parse(localStorage.getItem(CACHE)); } catch { return null; } };
  const keep = (program) => { try { localStorage.setItem(CACHE, JSON.stringify(program)); } catch { /* soukromé okno */ } };
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) key === "onclick" ? (node.onclick = value) : node.setAttribute(key, value);
    node.append(...children.filter(Boolean));
    return node;
  }

  function poster(f) {
    const image = el("img", { alt: "", referrerpolicy: "no-referrer", src: f.poster.startsWith("https:") ? f.poster : `https://images.justwatch.com/poster/${f.poster}/s332/plakat.webp` });
    image.onerror = () => image.remove();
    return el("span", { class: "pic" }, image);
  }

  function wire() {
    const box = el("div", { class: "wire-top", "aria-hidden": "true" });
    const y = (x) => 4 + 9 * Math.abs(Math.sin((x / 340) * Math.PI * 3));
    let path = "", bulbs = "";
    for (let x = 0; x <= 340; x += 5) path += `${x ? "L" : "M"}${x} ${y(x).toFixed(1)}`;
    for (let i = 0; i < 20; i++) { const x = 8.5 + i * 17; bulbs += `<circle cx="${x}" cy="${(y(x) + 3.6).toFixed(1)}" r="3" class="b${i % 3}"/>`; }
    box.innerHTML = `<svg viewBox="0 0 340 22"><path d="${path}"/>${bulbs}</svg>`;
    return box;
  }

  function row(b) {
    const f = b.film ? FILMS[b.film - 1] : null;
    return el("li", { class: f ? "" : "other" },
      el("time", {}, S.clock(b.start)),
      f || BLOCK_POSTERS[b.key] ? poster(f || { poster: BLOCK_POSTERS[b.key] }) : el("span", { class: "pic none" }),
      el("span", { class: "what" }, el("b", {}, f ? f.title : b.title), el("span", {}, `do ${S.clock(S.end(b))}`)));
  }

  function draw(saved) {
    const blocks = S.fit(S.fromServer(saved));
    const days = S.DAYS.map((d, i) => ({ d, list: S.sorted(blocks).filter((b) => S.day(b.start) === i) })).filter((x) => x.list.length);
    const body = el("div", { class: "body" }, ...days.map(({ d, list }) => el("section", {},
      el("h2", {}, d.name, " ", el("small", {}, d.date)), el("ol", {}, ...list.map(row)))));
    const sheet = el("article", { class: "sheet" }, wire(), el("h1", {}, "Kino u stromečku"), body);
    app.replaceChildren(
      el("nav", { class: "above" }, el("a", { class: "link", href: "./" }, "Zpět na jména"), el("button", { class: "link", type: "button", onclick: () => window.print() }, "Vytisknout")),
      sheet,
      el("p", { class: "below" }, "Program se ještě může měnit. Stránka se obnovuje sama."));
    fit(sheet, body);
    document.fonts?.ready.then(() => fit(sheet, body));
  }

  /* Písmo se zmenší nebo zvětší tak, aby program vyplnil právě jednu A4. */
  function fit(sheet, body) {
    for (let s = 1.25; s >= 0.2; s -= 0.025) {
      sheet.style.setProperty("--s", s.toFixed(3));
      if (body.scrollHeight <= body.clientHeight + 1) break;
    }
  }

  function message(text) {
    app.replaceChildren(el("nav", { class: "above" }, el("a", { class: "link", href: "./" }, "Zpět na jména")), el("p", { class: "soon" }, text));
  }

  function show(program) {
    const key = JSON.stringify(program);
    if (key === shown) return;
    shown = key;
    changedAt = performance.now();
    if (program?.blocks.length) draw(program.blocks);
    else message("Program se ještě skládá. Až bude hotový, objeví se tady sám.");
  }

  async function load() {
    if (busy) return;
    busy = true;
    clearTimeout(timer);
    const abort = new AbortController();
    const limit = setTimeout(() => abort.abort(), 20000);
    try {
      const response = await fetch(CONFIG.ENDPOINT, { method: "POST", signal: abort.signal, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: '{"program":true}' });
      const r = await response.json();
      if (r.ok) keep(r.program);
      show(r.ok ? r.program : null);
    } catch {
      if (shown === null) message("Program se nepodařilo načíst, zkouším to znovu.");
    } finally {
      clearTimeout(limit);
      busy = false;
      // Po deseti klidných minutách stačí ptát se míň často.
      timer = setTimeout(() => { if (!document.hidden) load(); }, performance.now() - changedAt > 600000 ? 30000 : 6000);
    }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
  window.addEventListener("online", load);

  const last = read();
  if (last) show(last); else message("Načítám program…");
  load();
})();
