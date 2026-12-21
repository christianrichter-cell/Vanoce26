"use strict";
(() => {
  const S = SCHEDULE;
  const app = document.getElementById("app");
  const statusEl = document.getElementById("status");
  const dialog = document.getElementById("detail");
  const KEY = "v26-program-heslo";
  const PENDING = "v26-program-neodeslano";
  const HISTORY = "v26-program-historie";
  const store = {
    get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
    set(key, value) { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch { /* soukromé okno */ } },
  };

  let password = store.get(KEY);
  let votes = null;
  let blocks = S.PROPOSAL;
  let rev = 0;
  let published = false;
  let view = "ours";
  let undo = [];
  let redo = [];

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key.startsWith("on")) node[key] = value;
      else if (value !== null && value !== undefined && value !== false) node.setAttribute(key, value === true ? "" : value);
    }
    node.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
    return node;
  }
  const button = (label, onclick, cls = "pill", extra = {}) => el("button", { type: "button", class: cls, onclick, ...extra }, label);

  let hide = 0;
  function say(text, stay) {
    clearTimeout(hide);
    statusEl.textContent = text;
    if (!stay) hide = setTimeout(() => { statusEl.textContent = ""; }, 3500);
  }

  async function ask(message) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 25000);
    try {
      const response = await fetch(CONFIG.ENDPOINT, { method: "POST", signal: abort.signal, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ ...message, password }) });
      return await response.json();
    } finally { clearTimeout(timer); }
  }

  /* Filmy a body */
  const filmOf = (b) => (b.film ? FILMS[b.film - 1] : null);
  const title = (b) => filmOf(b)?.title || b.title;
  /* Plakát filmu, nebo bloku, který ho má (seriál). */
  const art = (b) => filmOf(b) || (BLOCK_POSTERS[b.key] ? { poster: BLOCK_POSTERS[b.key] } : null);
  const points = (id) => CONFIG.PEOPLE.reduce((sum, name) => sum + (votes[name]?.[id] ?? 0), 0);
  const who = (id, value) => CONFIG.PEOPLE.filter((name) => votes[name]?.[id] === value);
  const posterUrl = (f) => (f.poster.startsWith("https:") ? f.poster : `https://images.justwatch.com/poster/${f.poster}/s166/plakat.webp`);
  function poster(f) {
    const image = el("img", { alt: "", draggable: "false", referrerpolicy: "no-referrer", src: posterUrl(f) });
    image.onerror = () => image.remove();
    return el("span", { class: "thumb" }, image);
  }
  const badge = (id) => el("span", { class: `points p${points(id) >= 7 ? "top" : points(id) >= 4 ? "mid" : "low"}`, title: "Body z hlasování" }, String(points(id)));
  const bodu = (n) => `${n} ${Math.abs(n) === 1 ? "bod" : Math.abs(n) >= 2 && Math.abs(n) <= 4 ? "body" : "bodů"}`;
  const pool = () => FILMS.filter((f) => !blocks.some((b) => b.film === f.id)).sort((a, b) => points(b.id) - points(a.id) || a.id - b.id);

  /* Přihlášení */
  function login(message) {
    const input = el("input", { type: "password", autocomplete: "current-password", required: true, id: "heslo" });
    const form = el("form", { class: "login" },
      el("h1", {}, "Skládání programu"),
      el("label", { for: "heslo" }, "Heslo"),
      input,
      message ? el("p", { class: "error", role: "alert" }, message) : null,
      el("button", { class: "pill main", type: "submit" }, "Otevřít"),
      el("a", { href: "vysledky" }, "Kino u stromečku"));
    form.onsubmit = (event) => { event.preventDefault(); password = input.value; open(); };
    app.replaceChildren(form);
    input.focus();
  }

  async function open() {
    app.replaceChildren(el("p", { class: "wait" }, "Načítám program a hlasy…"));
    let r;
    try { r = await ask({ editor: true }); } catch {
      app.replaceChildren(el("div", { class: "login" }, el("p", {}, "Program se nepodařilo načíst. Zkontroluj připojení."), button("Zkusit znovu", open, "pill main")));
      return;
    }
    if (!r.ok) {
      password = null;
      store.set(KEY, null);
      return login({ password: "Heslo nesedí.", locked: "Ve skriptu u tabulky ještě není nastavené heslo." }[r.error] || "Skript u tabulky ještě není vyměněný za novou verzi.");
    }
    store.set(KEY, password);
    votes = r.votes;
    take(r.program);
    const unsent = store.get(PENDING);
    if (unsent) { blocks = unsent.blocks; rev = unsent.rev; sent = unsent.sent || null; dirty = true; }
    recall();
    correct();
    build();
    render();
    if (dirty) save();
  }

  /* Když se u filmů zpřesní délka, srovná se i uložený program. */
  function correct() {
    const next = S.fit(blocks);
    const before = new Map(blocks.map((b) => [b.key, b]));
    const count = next.filter((b) => b.min !== before.get(b.key).min).length;
    const moved = next.some((b) => b.start !== before.get(b.key).start);
    if (!count && !moved) return;
    blocks = next;
    dirty = true;
    remember();
    corrected = `U ${count} ${count === 1 ? "filmu" : "filmů"} se opravila délka.${moved ? " Některé začátky se kvůli tomu posunuly." : ""}`;
  }
  let corrected = "";

  function take(program) {
    published = Boolean(program);
    rev = program ? program.rev : 0;
    if (program) blocks = S.fromServer(program.blocks);
  }

  /* Ukládání: po každé úpravě, vždy jen jeden požadavek najednou. */
  let dirty = false;
  let saving = false;
  let timer = 0;
  let sent = null;
  const same = (a, b) => JSON.stringify(S.sorted(a).map((x) => [x.key, x.film, x.title, x.min, x.start])) === JSON.stringify(S.sorted(b).map((x) => [x.key, x.film, x.title, x.min, x.start]));

  /* Historie přežije i zavření stránky. Platí jen k programu, ze kterého vznikla. */
  const remember = () => store.set(HISTORY, undo.length || redo.length ? { undo, redo, blocks } : null);
  function forget() { undo = []; redo = []; remember(); }
  function recall() {
    const old = store.get(HISTORY);
    if (old && same(old.blocks, blocks)) { undo = old.undo; redo = old.redo; } else forget();
  }

  function change(next, message) {
    undo.push(blocks);
    if (undo.length > 100) undo.shift();
    redo = [];
    apply(next, message);
  }
  function travel(from, to) {
    if (!from.length || view !== "ours" || drag) return;
    to.push(blocks);
    apply(from.pop());
  }
  const back = () => travel(undo, redo);
  const forward = () => travel(redo, undo);
  function apply(next, message) {
    blocks = S.fit(next);
    dirty = true;
    remember();
    store.set(PENDING, { blocks, rev, sent });
    render();
    say(message || "Ukládám…", true);
    clearTimeout(timer);
    timer = setTimeout(save, 500);
  }

  async function save() {
    if (saving || !dirty) return;
    saving = true;
    dirty = false;
    clearTimeout(timer);
    const now = blocks;
    const before = sent;
    sent = now;
    store.set(PENDING, { blocks, rev, sent });
    try {
      const r = await ask({ saveProgram: { blocks: S.toServer(now) }, rev });
      if (r.ok) {
        rev = r.rev;
        published = true;
        sent = null;
      } else if (r.error === "conflict") {
        // Když dorazil náš vlastní pokus, na který jen nepřišla odpověď, pokračuje se dál.
        const ours = r.program && [now, before].some((x) => x && same(x, S.fromServer(r.program.blocks)));
        sent = null;
        if (ours) { rev = r.program.rev; published = true; dirty = dirty || !same(blocks, S.fromServer(r.program.blocks)); }
        else {
          dirty = false;
          store.set(PENDING, null);
          take(r.program);
          if (!r.program) blocks = S.PROPOSAL;
          forget();
          saving = false;
          if (drag) release(false);
          render();
          return say("Program mezitím změnilo jiné zařízení. Načetla se novější verze, poslední úpravu udělej znovu.", true);
        }
      } else if (r.error === "password" || r.error === "locked") {
        saving = false;
        dirty = true;
        store.set(PENDING, { blocks, rev, sent: null });
        if (dialog.open) dialog.close();
        return login("Heslo už neplatí, zadej ho znovu. Úprava na tebe počká.");
      } else throw new Error(r.error);
      saving = false;
      if (dirty) { store.set(PENDING, { blocks, rev, sent }); return save(); }
      store.set(PENDING, null);
      renderBar();
      say(`Uloženo, rodina vidí novou verzi. ${corrected}`.trim(), Boolean(corrected));
      corrected = "";
    } catch {
      saving = false;
      dirty = true;
      say("Úprava zatím není uložená. Nech stránku otevřenou, zkusí to znovu.", true);
      timer = setTimeout(save, 8000);
    }
  }

  async function refresh() {
    if (!votes || dirty || saving || drag || document.hidden) return;
    const from = blocks;
    let r;
    try { r = await ask({ editor: true }); } catch { return; }
    if (!r.ok || dirty || saving || drag || blocks !== from) return;
    votes = r.votes;
    if (r.program && r.program.rev !== rev) { take(r.program); forget(); }
    render();
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { if (dirty) save(); else refresh(); } });
  window.addEventListener("online", () => save());

  /* Obrazovka */
  let parts = {};
  let nodes = new Map();
  const scale = () => parts.tracks[0].getBoundingClientRect().height / (S.DAYS[0].to - S.DAYS[0].from);

  function build() {
    nodes = new Map();
    parts = { bar: el("header", { class: "top" }), note: el("div", { class: "note" }), tray: el("aside", { class: "tray", "aria-label": "Filmy mimo program" }) };
    parts.tracks = S.DAYS.map((d, i) => {
      const track = el("div", { class: "track", "data-day": i, style: `--len:${d.to - d.from}` });
      for (let m = d.from; m <= d.to; m += 60) track.append(el("span", { class: "hour", style: `--at:${m - d.from}` }, S.clock(m)));
      if (d.free) track.append(el("div", { class: "busy", style: `--at:${d.free - d.from};--h:${d.to - d.free}` }, "Od 14:00 už nemáme volno"));
      return track;
    });
    app.replaceChildren(parts.bar, el("div", { class: "desk" },
      el("main", { class: "days" }, parts.note, ...S.DAYS.map((d, i) => el("section", { class: "day" }, el("h2", {}, d.name, " ", el("small", {}, d.date)), parts.tracks[i]))),
      parts.tray));
  }

  const shown = () => (view === "ours" ? blocks : S.PROPOSAL);

  function renderBar() {
    const tab = (id, label) => button(label, () => { view = id; render(); }, "tab", { "aria-pressed": String(view === id) });
    parts.bar.replaceChildren(
      el("div", { class: "tabs" }, tab("ours", "Náš program"), tab("draft", "Návrh")),
      el("div", { class: "tools" },
        button(undo.length ? `Zpět (${undo.length})` : "Zpět", back, "link", { disabled: !undo.length || view !== "ours", "aria-label": `Vrátit zpět, kroků: ${undo.length}` }),
        button(redo.length ? `Znovu (${redo.length})` : "Znovu", forward, "link", { disabled: !redo.length || view !== "ours", "aria-label": `Provést znovu, kroků: ${redo.length}` }),
        el("a", { class: "link", href: "vysledky", target: "_blank", rel: "noopener" }, "Kino u stromečku")));
    const start = () => { view = "ours"; change(S.PROPOSAL); };
    if (view === "draft") parts.note.replaceChildren(el("p", {}, "Návrh slouží jen k porovnání. Upravuje se Náš program."), same(blocks, S.PROPOSAL) && published ? "" : button("Začít znovu z návrhu", start));
    else if (!published) parts.note.replaceChildren(el("p", {}, "Rodina zatím nic nevidí. Program se jí ukáže s první úpravou."), button("Ukázat hned", () => apply(blocks)));
    else parts.note.replaceChildren(el("p", {}, "Blok přetáhni na jiný čas, prstem ho nejdřív podrž. Puštěním na střed jiného se prohodí. Klepnutím otevřeš detail."));
  }

  /* Na bloku jen to hlavní, zbytek je v detailu. */
  function whereShort(b) {
    const f = S.find(b);
    if (!f) return null;
    const lines = [];
    const today = (m) => m >= 0 && S.day(m) === S.day(b.start);
    if (f.online.length) lines.push(f.online.map(([name]) => name).join(", "));
    if (f.back.length) lines.push(`Zpětně ${f.back[0][2]}, ${today(f.back[0][0]) ? S.when(f.back[0][0]).replace(/^.* 12\. /, "dnes ") : S.when(f.back[0][0])}`);
    if (f.file) lines.push("Stažený soubor");
    return lines.map((text) => el("span", { class: "find" }, text));
  }

  function whereFull(b, start) {
    const f = S.find(b, start);
    if (!f) return null;
    const air = ([from, to, channel]) => el("li", {}, el("b", {}, channel), `, ${S.when(from)}, konec ${S.clock(((to % 1440) + 1440) % 1440)}`);
    const part = (label, ...content) => [el("dt", {}, label), el("dd", {}, ...content)];
    return el("section", { class: "where" },
      el("h3", {}, "Kde to najdeš"),
      el("dl", {},
        f.live ? part("Živě", el("ul", {}, air(f.live))) : null,
        f.online.length ? part("Online", el("span", { class: "links" }, f.online.map(([name, url]) => el("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, name)))) : null,
        f.back.length ? part("Zpětně v TV", el("ul", {}, f.back.map(air))) : null,
        f.file ? part("Soubor", "Počítá se se staženým, ověř si, že ho máte.") : null,
        f.later.length ? part("Až potom", el("ul", {}, f.later.map(air))) : null));
  }

  function fill(node, b, loose) {
    const f = filmOf(b);
    const info = loose ? null : S.note(b);
    node.className = `block ${f ? "movie" : "other"}${b.min < 50 ? " short" : ""}${info?.warn ? " warn" : ""}${view === "draft" ? " still" : ""}`;
    node.style.setProperty("--h", b.min);
    node.setAttribute("aria-label", `${title(b)}, ${S.clock(b.start)} až ${S.clock(S.end(b))}`);
    node.replaceChildren(...[
      art(b) ? poster(art(b)) : null,
      el("span", { class: "words" },
        el("span", { class: "time" }, loose ? `${b.min} min` : `${S.clock(b.start)} až ${S.clock(S.end(b))}`),
        el("b", {}, title(b)),
        info ? el("span", { class: "info" }, info.text) : null,
        loose ? null : whereShort(b)),
      f ? badge(f.id) : null,
    ].filter(Boolean));
  }

  function render() {
    if (!parts.tracks?.[0].isConnected) return;
    renderBar();
    const list = S.sorted(shown());
    for (const [key, node] of nodes) if (!list.some((b) => b.key === key)) { node.remove(); nodes.delete(key); }
    for (const b of list) {
      let node = nodes.get(b.key);
      if (!node) {
        node = el("button", { type: "button", "data-key": b.key, onclick: () => detail(b.key) });
        nodes.set(b.key, node);
      }
      fill(node, b);
      const d = S.day(b.start);
      node.style.setProperty("--at", b.start - S.DAYS[d].from);
      if (node.parentNode !== parts.tracks[d]) parts.tracks[d].append(node);
      // Když se text nevejde, ustoupí mu plakát.
      const words = node.querySelector(".words");
      node.classList.toggle("tight", words.scrollHeight > words.clientHeight + 1);
    }
    app.querySelectorAll(".gap").forEach((n) => n.remove());
    for (const d of [0, 1]) {
      const day = list.filter((b) => S.day(b.start) === d);
      day.slice(1).forEach((b, i) => {
        const from = S.end(day[i]), min = b.start - from;
        const text = min < 60 ? `pauza ${min} min` : `volno ${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`;
        parts.tracks[d].append(el("span", { class: "gap", style: `--at:${from - S.DAYS[d].from};--h:${min}` }, text));
      });
    }
    renderTray();
  }

  function renderTray() {
    const place = parts.tray.querySelector(".pool")?.scrollLeft || 0;
    const list = el("div", { class: "pool" }, pool().map((f) => el("button", { type: "button", class: "spare", "data-spare": f.id, "aria-label": `${f.title}, ${bodu(points(f.id))}`, onclick: () => detail("f" + f.id) }, poster(f), badge(f.id), el("span", { class: "name" }, f.title))));
    parts.tray.replaceChildren(
      el("div", { class: "trayhead" }, el("h2", {}, "Mimo program"), button("Přidat jídlo nebo jiný blok", custom, "link")),
      list, el("div", { class: "bin" }, "Sem pusť, co má z programu ven"));
    parts.tray.hidden = view !== "ours";
    list.scrollLeft = place;
  }

  /* Detail bloku nebo filmu ze zásobníku */
  function put(block, start, message) {
    const next = S.drop(blocks, block, start);
    if (!next) return false;
    change(next, message);
    return true;
  }

  function custom() { detail(null, { key: "x" + Date.now().toString(36), title: "Jídlo", min: 60 }); }

  function detail(key, fresh) {
    const inside = key && shown().find((b) => b.key === key);
    const b = inside || fresh || S.film(Number(key.slice(1)), 0);
    const f = filmOf(b);
    const still = view === "draft";
    const error = el("p", { class: "error", role: "alert" });
    const gap = inside ? b.start : S.firstGap(blocks, b.min);
    const dayPick = el("select", { id: "d-day" }, S.DAYS.map((d, i) => el("option", { value: i, selected: S.day(gap ?? 600) === i }, i ? "25. 12." : "24. 12.")));
    const time = el("input", { type: "time", id: "d-time", step: 300, required: true, value: S.clock(gap ?? 600).padStart(5, "0") });
    const name = f ? null : el("input", { type: "text", id: "d-name", maxlength: 60, required: true, value: b.title });
    const length = f ? null : el("input", { type: "number", id: "d-min", min: 5, max: 600, step: 5, inputmode: "numeric", required: true, value: b.min });
    const form = el("form", { class: "card" },
      el("div", { class: "cardhead" },
        art(b) ? poster(art(b)) : null,
        el("div", {},
          el("h2", {}, f ? f.title : inside ? b.title : "Nový blok"),
          f ? el("p", {}, `${f.year}, ${f.min} minut${inside && b.min !== f.min ? `, živě v televizi ${b.min}` : ""}, ${bodu(points(f.id))}`) : null)),
      whereFull(b, inside ? b.start : gap ?? 1200),
      f ? el("dl", {}, [[2, "Chci"], [1, "Klidně"], [0, "Je mi to jedno"], [-1, "Radši ne"]].filter(([v]) => who(f.id, v).length).map(([v, label]) => [el("dt", { class: "v" + v }, label), el("dd", {}, who(f.id, v).join(", "))])) : null,
      still ? null : el("div", { class: "fields" },
        name ? el("label", { class: "wide" }, "Název", name) : null,
        el("label", {}, "Den", dayPick),
        el("label", {}, "Začátek", time),
        length ? el("label", {}, "Minut", length) : null),
      !inside && gap === null ? el("p", { class: "hint" }, "Do žádné mezery se nevejde celý. Když zadáš čas, ostatní se odsunou.") : null,
      error,
      el("div", { class: "actions" },
        still ? null : el("button", { class: "pill main", type: "submit" }, inside ? "Uložit" : "Přidat do programu"),
        inside && !still ? button("Vyhodit z programu", () => { dialog.close(); change(blocks.filter((x) => x.key !== b.key)); }) : null,
        button("Zavřít", () => dialog.close(), "link")));
    form.onsubmit = (event) => {
      event.preventDefault();
      const [h, m] = time.value.split(":").map(Number);
      const d = Number(dayPick.value);
      let start = h * 60 + m + d * 1440;
      if (d === 0 && h < 4) start += 1440;
      const next = { ...b, ...(f ? {} : { title: name.value.trim(), min: Math.max(5, Number(length.value)) }) };
      if (!f && !next.title) { error.textContent = "Doplň název."; return; }
      const { from, to } = S.DAYS[d];
      if (start < from || start + S.sized(next, start).min > to) { error.textContent = `Osa pro ${d ? "25" : "24"}. prosince je od ${S.clock(from)} do ${S.clock(to)}.`; return; }
      if (put(next, start)) dialog.close();
      else error.textContent = "Nevejde se. Nejdřív z toho dne něco vyhoď nebo zkrať.";
    };
    dialog.replaceChildren(form);
    dialog.showModal();
    dialog.focus();
  }
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });

  /* Přetahování: ostatní bloky při tahu stojí a jen ukážou nový čas, pohnou se až po puštění. */
  let drag = null;
  let scrolledAt = 0;
  document.addEventListener("scroll", () => { scrolledAt = performance.now(); }, { passive: true, capture: true });

  function lift() {
    const { source, block, inside } = drag;
    drag.active = true;
    const k = scale();
    drag.k = k;
    const width = inside ? source.getBoundingClientRect().width : Math.min(260, parts.tracks[0].clientWidth - 60);
    drag.grab = inside ? Math.min(drag.y0 - source.getBoundingClientRect().top, block.min * k) : Math.min(40, block.min * k / 2);
    drag.left = inside ? drag.x0 - source.getBoundingClientRect().left : width / 2;
    drag.ghost = el("div", {});
    dress(block, !inside);
    drag.ghost.style.setProperty("--k", `${k}px`);
    drag.ghost.style.width = `${width}px`;
    drag.slot = el("div", { class: "slot", style: `--h:${block.min}` });
    document.body.append(drag.ghost);
    source.classList.add("lifted");
    document.body.classList.add("dragging");
    document.body.classList.toggle("from-axis", inside);
    navigator.vibrate?.(15);
    follow();
    drag.frame = requestAnimationFrame(nearEdge);
  }

  function dress(b, loose) {
    const key = loose ? "volně" : b.start;
    if (drag.dressed === key) return;
    drag.dressed = key;
    fill(drag.ghost, b, loose);
    drag.ghost.classList.add("ghosted");
  }

  function follow() {
    const { block, x, y, k } = drag;
    drag.ghost.style.transform = `translate(${x - drag.left}px, ${y - drag.grab}px)`;
    const under = document.elementFromPoint(x, y);
    const overTray = Boolean(under?.closest(".tray"));
    parts.tray.classList.toggle("over", overTray && drag.inside);
    let result = null, kind = "none", target = null, label = "";
    if (overTray) { if (drag.inside) { kind = "out"; label = "Vyhodit"; } }
    else {
      const track = under?.closest(".day")?.querySelector(".track");
      if (track) {
        const d = S.DAYS[track.dataset.day];
        const minute = d.from + (y - track.getBoundingClientRect().top) / k;
        target = blocks.find((b) => b.key !== block.key && minute > b.start + b.min * 0.25 && minute < b.start + b.min * 0.75);
        if (target) {
          kind = "swap";
          result = drag.inside ? S.swap(blocks, block.key, target.key) : S.replace(blocks, target.key, block);
          label = result ? (drag.inside ? `Prohodit: ${title(target)}` : `Vyměnit: ${title(target)}`) : "Nevejde se";
        } else {
          kind = "drop";
          const start = Math.min(Math.max(minute - drag.grab / k, d.from), d.to - 1);
          result = S.drop(blocks, block, start);
          label = result ? S.clock(result.find((b) => b.key === block.key).start) : "Nevejde se";
        }
      }
    }
    Object.assign(drag, { result, kind });
        const placed = result?.find((b) => b.key === block.key);
    dress(placed || block, !placed);
    drag.ghost.dataset.label = label;
    drag.ghost.classList.toggle("bad", kind !== "none" && kind !== "out" && !result);
    if (placed) {
      const d = S.day(placed.start);
      drag.slot.style.setProperty("--h", placed.min);
      drag.slot.style.setProperty("--at", placed.start - S.DAYS[d].from);
      if (drag.slot.parentNode !== parts.tracks[d]) parts.tracks[d].append(drag.slot);
    } else drag.slot.remove();
    for (const [key, node] of nodes) {
      const was = blocks.find((b) => b.key === key), will = result?.find((b) => b.key === key);
      const moved = key !== block.key && will && will.start !== was.start;
      moved ? node.setAttribute("data-next", `nově ${S.clock(will.start)}`) : node.removeAttribute("data-next");
      node.classList.toggle("target", target?.key === key && Boolean(result));
    }
  }

  function nearEdge() {
    if (!drag?.active) return;
    const tray = parts.tray.getBoundingClientRect();
    const floor = tray.top > innerHeight / 2 ? tray.top : innerHeight;
    const roof = parts.bar.getBoundingClientRect().bottom;
    const by = drag.y < roof + 50 ? -10 : drag.y > floor - 60 && drag.y < floor ? 10 : 0;
    if (by && !document.elementFromPoint(drag.x, drag.y)?.closest(".tray")) { window.scrollBy(0, by); follow(); }
    drag.frame = requestAnimationFrame(nearEdge);
  }

  function release(dropped) {
    if (!drag) return;
    const was = drag;
    clearTimeout(was.timer);
    cancelAnimationFrame(was.frame);
    drag = null;
    if (!was.active && !(was.blocked && performance.now() - was.since > 300)) return;
    const swallow = (event) => { event.preventDefault(); event.stopPropagation(); };
    window.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 60);
    if (!was.active) return;
    was.ghost.remove();
    was.slot.remove();
    was.source.classList.remove("lifted");
    parts.tray.classList.remove("over");
    document.body.classList.remove("dragging", "from-axis");
    for (const node of nodes.values()) { node.removeAttribute("data-next"); node.classList.remove("target"); }
    if (!dropped) return;
    if (was.kind === "out") return change(blocks.filter((b) => b.key !== was.block.key));
    if (was.kind === "none") return;
    if (!was.result) return say("Nevejde se, den by přetekl. Nejdřív z něj něco vyhoď.");
    if (!same(was.result, blocks)) change(was.result);
  }

  app.addEventListener("pointerdown", (event) => {
    const source = event.target.closest("[data-key], [data-spare]");
    if (!source || event.button || drag || view !== "ours") return;
    const inside = Boolean(source.dataset.key);
    const block = inside ? blocks.find((b) => b.key === source.dataset.key) : S.film(Number(source.dataset.spare), 0);
    if (!block) return;
    drag = { source, block, inside, pointer: event.pointerId, mouse: event.pointerType === "mouse", x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY, active: false, since: performance.now() };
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
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") release(false);
    const key = event.key.toLowerCase();
    if (!(event.metaKey || event.ctrlKey) || !votes || dialog.open || event.target.closest?.("input, select") || !["z", "y"].includes(key)) return;
    event.preventDefault();
    key === "y" || event.shiftKey ? forward() : back();
  });
  document.addEventListener("touchmove", (event) => { if (drag?.active && event.cancelable) event.preventDefault(); }, { passive: false });
  app.addEventListener("contextmenu", (event) => { if (event.target.closest("[data-key], [data-spare]")) event.preventDefault(); });
  app.addEventListener("dragstart", (event) => event.preventDefault());

  password ? open() : login();
})();
