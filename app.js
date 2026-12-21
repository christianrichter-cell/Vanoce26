"use strict";
(() => {
  const VOTES = [[2, "Chci"], [1, "Klidně"], [0, "Je mi to jedno"], [-1, "Radši ne"]];
  const app = document.getElementById("app");
  const statusEl = document.getElementById("status");
  const memory = {};
  const store = {
    get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return memory[key] ?? null; } },
    set(key, value) { memory[key] = value; try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* soukromé okno: stačí paměť */ } },
  };

  let person = CONFIG.PEOPLE.includes(store.get("v26-name")) ? store.get("v26-name") : null;
  let votes = person ? load(person) : {};
  let index = 0;
  let fromOverview = false;
  let busy = false;
  let advance = 0;
  let touched = false;

  function load(name) { return store.get("v26-votes-" + name) || {}; }
  const closed = () => Date.now() >= Date.parse(CONFIG.DEADLINE);
  // 0 je taky hlas, proto se ptáme, jestli hlas existuje, ne jakou má hodnotu.
  const voted = (f) => votes[f.id] !== undefined;
  const left = () => VOTE_FILMS.filter((f) => !voted(f)).length;
  const plural = (n) => (n === 1 ? "film" : n >= 2 && n <= 4 ? "filmy" : "filmů");

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === "onclick") node.onclick = value;
      else if (value !== null && value !== undefined && value !== false) node.setAttribute(key, value === true ? "" : value);
    }
    node.append(...children.filter((c) => c !== null && c !== undefined));
    return node;
  }

  function show(...nodes) {
    app.replaceChildren(...nodes);
    document.body.classList.toggle("home", nodes[0].classList.contains("names"));
    window.scrollTo(0, 0);
  }

  /* Hlasy patří ke jménu: pravda je v tabulce, telefon drží kopii a změny, které se ještě neodeslaly. */
  let sending = false;
  let retry = 0;
  let hide = 0;
  let revision = 0;
  let syncedAt = -Infinity;
  function say(text, stay) {
    clearTimeout(hide);
    statusEl.textContent = text;
    statusEl.classList.toggle("stay", Boolean(stay));
    if (!stay) hide = setTimeout(() => { statusEl.textContent = ""; }, 1600);
  }

  function unsent(name) {
    const saved = store.get("v26-pending-" + name);
    // Starší verze stránky si pamatovala jen to, že něco chybí odeslat, ne co.
    return typeof saved === "string" ? load(name) : saved || {};
  }
  const keepUnsent = (name, changes) => store.set("v26-pending-" + name, Object.keys(changes).length ? changes : null);
  const waiting = () => CONFIG.PEOPLE.filter((name) => Object.keys(unsent(name)).length);

  async function ask(message) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 20000);
    try {
      const response = await fetch(CONFIG.ENDPOINT, {
        method: "POST",
        keepalive: true,
        signal: abort.signal,
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(message),
      });
      return await response.json();
    } finally { clearTimeout(timer); }
  }

  async function flush() {
    if (sending || !CONFIG.ENDPOINT) return;
    const name = waiting()[0];
    if (!name) return;
    sending = true;
    clearTimeout(retry);
    const changes = unsent(name);
    let again = false;
    try {
      const result = await ask({ name, votes: changes });
      if (!result.ok && result.error !== "closed") throw new Error(result.error);
      const rest = unsent(name);
      for (const id of Object.keys(changes)) if (rest[id] === changes[id]) delete rest[id];
      keepUnsent(name, rest);
      revision++;
      if (result.ok) say("Uloženo");
      else { say("Hlasování už skončilo, poslední změna se neuložila.", true); sync(); }
      again = waiting().length > 0;
    } catch {
      say("Hlas zatím není odeslaný. Nech stránku otevřenou, zkusí to znovu.", true);
      retry = setTimeout(flush, 8000);
    }
    sending = false;
    if (again) flush();
  }

  /* Načte hlasy z tabulky. Vrací false, když se to nepovedlo. */
  async function sync() {
    const name = person;
    if (!name || !CONFIG.ENDPOINT) return true;
    const from = revision;
    let result;
    try { result = await ask({ name, load: true }); } catch { return false; }
    if (person !== name || !result.ok) return true;
    // Mezitím se hlasovalo, odpověď už může být stará.
    if (revision !== from) { setTimeout(sync, 1500); return true; }
    syncedAt = performance.now();
    const fresh = { ...result.votes, ...unsent(name) };
    if (VOTE_FILMS.every((f) => fresh[f.id] === votes[f.id])) return true;
    votes = fresh;
    store.set("v26-votes-" + name, votes);
    refresh();
    return true;
  }

  function refresh() {
    if (busy || drag) { setTimeout(refresh, 400); return; }
    if (app.querySelector(".overview")) draw(true);
    else if (app.querySelector(".voting")) touched ? film() : start();
  }

  window.addEventListener("online", () => { flush(); sync(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    flush();
    if (performance.now() - syncedAt > 10000) sync();
  });

  const posterUrl = (film) => film.poster.startsWith("https:") ? film.poster : `https://images.justwatch.com/poster/${film.poster}/s332/plakat.webp`;

  function poster(film, eager) {
    const image = el("img", { alt: "", draggable: "false", loading: eager ? null : "lazy", referrerpolicy: "no-referrer", src: posterUrl(film) });
    image.onerror = () => image.remove();
    return el("div", { class: "poster" }, el("span", {}, film.title), image);
  }

  /* Vánoční řetěz: ukazuje postup a dá se po něm jezdit prstem. */
  const WIRE = (x) => 5 + 13 * Math.abs(Math.sin((x / 340) * Math.PI * 2));
  function drawLights(box, current) {
    const step = 340 / VOTE_FILMS.length;
    let wire = "";
    for (let x = 0; x <= 340; x += 5) wire += `${x ? "L" : "M"}${x} ${WIRE(x).toFixed(1)}`;
    const bulbs = VOTE_FILMS.map((film, i) => {
      const x = step * (i + 0.5);
      const at = `cx="${x.toFixed(1)}" cy="${(WIRE(x) + 5).toFixed(1)}"`;
      const vote = votes[film.id];
      return `${vote === 2 ? `<circle class="lit" ${at} r="7"/>` : ""}<circle class="bulb ${voted(film) ? "v" + vote : ""} ${i === current ? "now" : ""}" ${at} r="${i === current ? 5 : 3.6}"/>`;
    }).join("");
    box.querySelector("svg").innerHTML = `<path class="wire" d="${wire}"/>${bulbs}`;
    const at = Math.max(current, 0);
    box.setAttribute("aria-valuenow", at + 1);
    box.setAttribute("aria-valuetext", `${VOTE_FILMS[at].title}, hotovo ${VOTE_FILMS.length - left()} z ${VOTE_FILMS.length}`);
  }

  function lights(current) {
    const box = el("div", { class: "lights", role: "slider", tabindex: "0", "aria-label": "Listovat filmy", "aria-valuemin": 1, "aria-valuemax": VOTE_FILMS.length });
    box.innerHTML = '<svg viewBox="0 0 340 32" aria-hidden="true"></svg><span class="tip"></span>';
    drawLights(box, current);
    const tip = box.querySelector(".tip");
    const inFilm = () => box.parentNode.classList.contains("voting");
    let at = current;
    let dragging = false;
    const go = (i) => {
      i = Math.min(VOTE_FILMS.length - 1, Math.max(0, i));
      if (i === at) return;
      at = i;
      if (inFilm()) { index = i; film(); } else { drawLights(box, i); tip.textContent = VOTE_FILMS[i].title; }
    };
    const open = () => { index = at; fromOverview = true; film(); };
    const under = (event) => {
      const r = box.getBoundingClientRect();
      return Math.floor(((event.clientX - r.left) / r.width) * VOTE_FILMS.length);
    };
    box.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      dragging = true;
      at = inFilm() ? index : -1;
      tip.textContent = "";
      store.set("v26-hint", true);
      box.setPointerCapture(event.pointerId);
      go(under(event));
    });
    box.addEventListener("pointermove", (event) => { if (dragging) go(under(event)); });
    box.addEventListener("pointerup", () => {
      if (!dragging) return;
      dragging = false;
      if (!inFilm()) open();
    });
    box.addEventListener("pointercancel", () => {
      dragging = false;
      if (!inFilm()) { at = -1; tip.textContent = ""; drawLights(box, -1); }
    });
    box.addEventListener("keydown", (event) => {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
      if (inFilm()) at = index;
      if (by) { event.preventDefault(); go(at + by); }
      else if ((event.key === "Enter" || event.key === " ") && !inFilm() && at >= 0) { event.preventDefault(); open(); }
    });
    return box;
  }

  function snow() {
    const box = el("div", { class: "snow", "aria-hidden": "true" });
    const tree = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-60 13-36H6L18-16H9L23 6H3V14H-3V6H-23L-9-16H-18L-6-36H-13Z"/>`;
    box.innerHTML = `<svg viewBox="0 0 480 120" preserveAspectRatio="xMidYMax slice"><g transform="translate(0 -16)"><g class="far">${tree(60, 74, .9)}${tree(98, 80, .6)}${tree(392, 70, 1)}${tree(432, 78, .7)}${tree(352, 82, .5)}</g><path class="hill" d="M-400 96Q-100 60 120 88T480 80T900 92V150H-400Z"/></g></svg>`;
    return box;
  }

  function names() {
    clearTimeout(advance);
    person = null;
    store.set("v26-name", null);
    show(el("main", { class: "screen names" },
      el("h1", {}, "Na co budeme koukat na Štědrý den?"),
      el("p", {}, closed() ? "Hlasování skončilo 23. prosince ve 12:00." : "Vyber svoje jméno. Hlasovat jde do 23. prosince do 12:00."),
      el("div", { class: "tree" }, ...CONFIG.PEOPLE.map((name) =>
        el("button", { class: "bauble", type: "button", onclick: () => enter(name) },
          el("span", { class: "string" }), el("span", { class: "cap" }), el("span", { class: "ball" }, name)))),
      el("a", { class: "plan", href: "vysledky" }, "Kino u stromečku"),
      snow()));
  }

  function enter(name) {
    person = name;
    store.set("v26-name", name);
    open();
  }

  /* Na novém zařízení počká na hlasy z tabulky. Když už kopii má, ukáže ji hned a doplní na pozadí. */
  async function open() {
    const name = person;
    votes = load(name);
    touched = false;
    if (Object.keys(votes).length || !CONFIG.ENDPOINT) { start(); sync(); return; }
    const waitingRoom = el("main", { class: "screen loading" }, bar(null), el("p", {}, "Načítám hlasy…"));
    show(waitingRoom);
    const loaded = await sync();
    if (!waitingRoom.isConnected) return;
    start();
    if (!loaded) { say("Dřívější hlasy se nepodařilo načíst, zkusí se to znovu."); setTimeout(sync, 8000); }
  }

  function start() {
    if (closed() || left() === 0) return overview();
    index = VOTE_FILMS.findIndex((f) => !voted(f));
    fromOverview = false;
    film();
  }

  function bar(right) {
    return el("div", { class: "bar" },
      el("button", { class: "link", type: "button", "aria-label": `Hlasuje ${person}. Změnit jméno.`, onclick: names }, el("b", {}, person), " ", el("u", {}, "změnit")),
      el("span", { class: "bar-end" }, el("a", { class: "link cinema", href: "vysledky" }, "Kino u stromečku"), right));
  }

  function film() {
    clearTimeout(advance);
    busy = false;
    const f = VOTE_FILMS[index];
    const vote = votes[f.id];
    const off = closed();
    const option = ([value, label]) => el("button", { class: `choice c${value}`, type: "button", "aria-pressed": String(vote === value), disabled: off, onclick: () => choose(f, value) }, label);
    const card = el("section", { class: "film" },
      poster(f, true),
      el("h1", {}, f.title),
      el("p", { class: "meta" }, `${f.year}, ${f.min} minut`),
      el("p", { class: "text" }, f.text));
    const panel = el("div", { class: "vote" },
      el("div", { class: "choices" }, ...VOTES.map(option)),
      el("div", { class: "steps" },
        el("button", { class: "link", type: "button", onclick: () => move(-1) }, "Zpět"),
        el("button", { class: "link next", type: "button", onclick: () => move(1) }, "Další")));
    const screen = app.querySelector(".voting");
    if (screen) {
      // Řetěz musí zůstat na místě, jinak by se přerušil tah prstem.
      screen.querySelector(".film").replaceWith(card);
      screen.querySelector(".vote").replaceWith(panel);
      drawLights(screen.querySelector(".lights"), index);
    } else {
      const chain = lights(index);
      show(el("main", { class: "screen voting" },
        bar(el("button", { class: "link", type: "button", onclick: overview }, "Přehled")), chain, card, panel));
      if (!store.get("v26-hint")) {
        store.set("v26-hint", true);
        const tip = chain.querySelector(".tip");
        tip.textContent = "Po řetězu můžeš jezdit prstem";
        setTimeout(() => { tip.textContent = ""; }, 4000);
      }
    }
    preload();
  }

  let preloaded = false;
  function preload() {
    if (preloaded) return;
    preloaded = true;
    setTimeout(() => VOTE_FILMS.forEach((f) => {
      const image = new Image();
      image.referrerPolicy = "no-referrer";
      image.src = posterUrl(f);
    }), 1200);
  }

  function move(by) {
    index = (index + by + VOTE_FILMS.length) % VOTE_FILMS.length;
    film();
  }

  function vote(id, value) {
    votes[id] = value;
    store.set("v26-votes-" + person, votes);
    keepUnsent(person, { ...unsent(person), [id]: value });
    revision++;
    flush();
    if (!CONFIG.ENDPOINT) say("Zkušební verze, hlasy se neodesílají.", true);
  }

  function choose(f, value) {
    if (busy) return;
    if (closed()) return film();
    busy = true;
    vote(f.id, value);
    app.querySelectorAll(".choice").forEach((b) => b.setAttribute("aria-pressed", String(b.classList.contains("c" + value))));
    drawLights(app.querySelector(".lights"), index);
    advance = setTimeout(() => {
      if (fromOverview || left() === 0) return overview();
      do { index = (index + 1) % VOTE_FILMS.length; } while (voted(VOTE_FILMS[index]));
      film();
    }, 380);
  }

  function overview() {
    draw(false);
  }

  function draw(keepPlace) {
    clearTimeout(advance);
    busy = false;
    const n = left();
    const off = closed();
    const place = window.scrollY;
    const group = (value, label) => {
      const films = VOTE_FILMS.filter((f) => votes[f.id] === value);
      if (value === undefined && !films.length) return null;
      return el("section", { class: `group g${value ?? "none"}`, "data-drop": value ?? null },
        el("h2", {}, label, el("span", { class: "count" }, String(films.length))),
        films.length
          ? el("ul", { class: "grid" }, ...films.map((f) => el("li", {},
              el("button", { type: "button", "data-film": f.id, onclick: () => { index = VOTE_FILMS.indexOf(f); fromOverview = true; film(); } },
                poster(f), el("span", { class: "title" }, f.title)))))
          : el("p", { class: "empty" }, off ? "Žádný film" : "Zatím nic, můžeš sem přetáhnout plakát."));
    };
    show(el("main", { class: "screen overview" },
      bar(null),
      lights(-1),
      el("h1", {}, off ? "Hlasování skončilo" : n ? (n === VOTE_FILMS.length ? "Všechny filmy" : `Zbývá ${n} ${plural(n)}`) : "Hotovo, díky!"),
      el("p", {}, off ? "Tady jsou tvoje hlasy. Program na Štědrý den sestaví Káťa."
        : "Hlas změníš klepnutím na plakát. Nebo plakát podrž a přetáhni do jiné skupiny."),
      off || n ? null : el("p", {}, "Měnit jde do 23. prosince do 12:00. Program na Štědrý den sestaví Káťa."),
      !off && n ? el("button", { class: "go", type: "button", onclick: start }, "Hlasovat dál") : null,
      ...VOTES.map(([value, label]) => group(value, label)),
      group(undefined, "Bez hlasu")));
    if (keepPlace) window.scrollTo(0, place);
  }

  /* Přetahování plakátů v přehledu. Prstem se plakát nejdřív podrží, aby šla stránka normálně posouvat. */
  let drag = null;
  let scrolledAt = 0;
  window.addEventListener("scroll", () => { scrolledAt = performance.now(); }, { passive: true });
  const dock = el("div", { class: "dock", "aria-hidden": "true" }, ...VOTES.map(([value, label]) => el("div", { class: `choice c${value}`, "data-drop": value }, label)));
  document.body.append(dock);

  function lift() {
    const source = drag.button.querySelector(".poster");
    const size = source.getBoundingClientRect();
    drag.active = true;
    drag.ghost = source.cloneNode(true);
    drag.ghost.classList.add("ghost");
    drag.ghost.style.width = `${size.width}px`;
    document.body.append(drag.ghost);
    drag.button.classList.add("lifted");
    document.body.classList.add("dragging");
    navigator.vibrate?.(15);
    follow();
    drag.frame = requestAnimationFrame(scrollNearEdge);
  }

  function follow() {
    const target = document.elementFromPoint(drag.x, drag.y)?.closest("[data-drop]") || null;
    // Nad spodní lištou se plakát zmenší a zvedne nad prst, aby byl vidět název skupiny.
    const pose = target && dock.contains(target) ? "translate(-50%, -100%) translateY(-18px) scale(.45)" : "translate(-50%, -70%) rotate(-3deg)";
    drag.ghost.style.transform = `translate(${drag.x}px, ${drag.y}px) ${pose}`;
    if (target === drag.target) return;
    drag.target?.classList.remove("over");
    target?.classList.add("over");
    drag.target = target;
  }

  function scrollNearEdge() {
    if (!drag?.active) return;
    const floor = dock.getBoundingClientRect().top;
    const by = drag.y < 90 ? -9 : drag.y > floor - 60 && drag.y < floor ? 9 : 0;
    if (by) { window.scrollBy(0, by); follow(); }
    drag.frame = requestAnimationFrame(scrollNearEdge);
  }

  function release(drop) {
    if (!drag) return;
    const { active, blocked, since, target, id, ghost, button, timer, frame } = drag;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    drag = null;
    if (!active && !(blocked && performance.now() - since > 300)) return;
    // Po puštění přijde ještě klepnutí, to už film otevřít nemá.
    const swallow = (event) => { event.preventDefault(); event.stopPropagation(); };
    window.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 60);
    if (!active) return;
    ghost.remove();
    button.classList.remove("lifted");
    target?.classList.remove("over");
    document.body.classList.remove("dragging");
    if (!drop || !target || closed()) return;
    const value = Number(target.dataset.drop);
    if (votes[id] === value) return;
    vote(id, value);
    draw(true);
    app.querySelector(`[data-film="${id}"]`)?.classList.add("moved");
  }

  app.addEventListener("pointerdown", (event) => {
    const button = event.target.closest("[data-film]");
    if (!button || event.button || drag || closed()) return;
    drag = { button, id: Number(button.dataset.film), pointer: event.pointerId, mouse: event.pointerType === "mouse", x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY, active: false, since: performance.now() };
    // Dokud stránka po švihnutí dojíždí, patří dotyk prohlížeči a tah by se přerušil.
    drag.blocked = !drag.mouse && drag.since - scrolledAt < 100;
    if (!drag.mouse && !drag.blocked) drag.timer = setTimeout(lift, 320);
  });
  document.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (drag.active) return follow();
    const far = Math.hypot(drag.x - drag.x0, drag.y - drag.y0);
    if (drag.mouse ? far > 6 : far > 10) drag.mouse ? lift() : release(false);
  });
  document.addEventListener("pointerup", (event) => { if (drag?.pointer === event.pointerId) release(true); });
  document.addEventListener("pointercancel", (event) => { if (drag?.pointer === event.pointerId) release(false); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") release(false); });
  document.addEventListener("touchmove", (event) => { if (drag?.active && event.cancelable) event.preventDefault(); }, { passive: false });
  app.addEventListener("contextmenu", (event) => { if (event.target.closest("[data-film]")) event.preventDefault(); });
  app.addEventListener("dragstart", (event) => event.preventDefault());

  app.addEventListener("pointerdown", () => { touched = true; }, true);
  app.addEventListener("keydown", () => { touched = true; }, true);

  person ? open() : names();
  flush();
})();
