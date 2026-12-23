"use strict";
(() => {
  const { el, ask, LETTERS } = QUIZ;
  const app = document.getElementById("app");
  const store = {
    get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* soukromé okno */ } },
  };
  // Podle náhodného čísla pozná hra telefon i po obnovení stránky.
  let id = store.get("v26-kviz-id");
  if (!/^[0-9a-f]{16}$/.test(id)) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
    store.set("v26-kviz-id", id);
  }
  let password = store.get("v26-kviz-heslo");
  let state = null, picking = false, drawn = "", lamps = null, count = null, sent = null, busy = false;

  const points = (n) => n.toLocaleString("cs-CZ") + (n === 1 ? " bod" : n >= 2 && n <= 4 ? " body" : " bodů");
  const me = () => state.players.find((p) => p.name === state.me);
  // Než server potvrdí odpověď, drží ji telefon.
  const mine = () => (sent && sent.game === state.game && sent.q === state.q ? sent : null);
  const choice = () => (state.mine !== null && state.mine !== undefined ? state.mine : mine() && !mine().lost ? mine().choice : null);

  async function join(name) {
    if (busy) return;
    busy = true;
    draw(true);
    try {
      const result = await ask({ quiz: "join", id, name });
      if (result.ok) {
        picking = false;
        store.set("v26-kviz-jmeno", name);
        QUIZ.say("");
        QUIZ.stayAwake();
      } else QUIZ.say({ taken: "Tohle jméno už někdo má, zkus jiné.", full: `Hra je plná, hraje už ${state.max} lidí.`, name: "Napiš jméno, nejvýš 12 znaků." }[result.error] || "Připojení se nepovedlo, zkus to znovu.");
    } catch { QUIZ.say("Připojení se nepovedlo, zkus to znovu."); }
    busy = false;
    draw(true);
  }

  async function answer(index) {
    if (choice() !== null) return;
    const mineNow = sent = { game: state.game, q: state.q, choice: index, ms: QUIZ.now() - state.start, saved: false, lost: false };
    draw(true);
    while (!mineNow.saved && !mineNow.lost) {
      try {
        const result = await ask({ quiz: "answer", id, game: mineNow.game, q: mineNow.q, choice: index, ms: mineNow.ms });
        if (result.ok) mineNow.saved = true; else mineNow.lost = true;
      } catch { await new Promise((done) => setTimeout(done, 700)); }
    }
    draw(true);
  }

  async function host(action) {
    if (busy) return;
    busy = true;
    draw(true);
    try {
      const result = await ask({ quiz: "host", id, password, action, q: state.q, game: state.game });
      if (result.error === "password" || result.error === "locked") {
        password = null; store.set("v26-kviz-heslo", null);
        QUIZ.say(result.error === "locked" ? "Ve skriptu u tabulky zatím není heslo." : "Heslo nesedí.");
      } else { store.set("v26-kviz-heslo", password); QUIZ.say(""); }
    } catch { QUIZ.say("Nepovedlo se to odeslat, zkus to znovu."); }
    busy = false;
    draw(true);
  }

  function hostPanel() {
    if (password) {
      const label = { lobby: "Spustit kvíz", reveal: state.q + 1 === state.total ? "Ukázat vítěze" : "Další otázka" }[state.phase];
      const empty = state.phase === "lobby" && !state.players.length;
      return el("section", { class: "host" },
        label && el("button", { class: "go", type: "button", disabled: busy || empty, onclick: () => host("next") }, busy ? "Moment…" : label),
        empty && el("p", {}, "Nejdřív se musí někdo připojit."),
        state.phase !== "lobby" && el("button", { class: "link", type: "button", disabled: busy, onclick: () => { if (confirm("Smazat body a začít novou hru?")) host("reset"); } }, "Začít novou hru"));
    }
    const field = el("input", { type: "password", id: "heslo", autocomplete: "current-password", required: true });
    return el("details", { class: "host" }, el("summary", {}, "Vést hru"),
      el("form", { onsubmit: (e) => { e.preventDefault(); password = field.value; host("check"); } },
        el("label", { for: "heslo" }, "Heslo, stejné jako u programu"), field,
        el("button", { class: "go", type: "submit" }, "Odemknout")));
  }

  function entry() {
    const field = el("input", { id: "jmeno", type: "text", maxlength: 12, required: true, autocomplete: "nickname", autocapitalize: "words", spellcheck: "false", enterkeyhint: "go", value: state.me || store.get("v26-kviz-jmeno") || "" });
    return el("main", { class: "screen calm entry" }, el("h1", {}, "Filmový kvíz"),
      el("form", { onsubmit: (e) => { e.preventDefault(); join(field.value.trim()); } },
        el("label", { for: "jmeno" }, "Tvoje jméno nebo přezdívka"), field,
        el("button", { class: "go", type: "submit", disabled: busy }, busy ? "Připojuji…" : picking ? "Uložit jméno" : "Vstoupit do hry")),
      hostPanel());
  }

  function top() {
    return el("header", { class: "top" }, el("b", {}, state.me), el("span", {}, points(me().score)));
  }

  function screen() {
    if (picking || !me()) return entry();
    const table = QUIZ.ranked(state.players), rank = table.find((p) => p.name === state.me);
    if (state.phase === "lobby") return el("main", { class: "screen calm" }, el("h1", {}, "Jsi ve hře, " + state.me),
      el("p", {}, "Otázky uvidíš na televizi i tady. Čím dřív správně odpovíš, tím víc bodů."),
      el("button", { class: "link", type: "button", onclick: () => { picking = true; draw(true); } }, "Změnit jméno"), hostPanel());
    if (state.phase === "final") return el("main", { class: "screen calm" }, el("p", { class: "place" }, rank.place + "."), el("h1", {}, rank.place === 1 ? "Vítězství!" : "Konec hry"), el("p", {}, points(rank.score)), hostPanel());
    if (state.phase === "reveal") {
      const good = state.mine === state.correct;
      return el("main", { class: "screen calm" }, top(),
        el("p", { class: "place" + (good ? " good" : "") }, good ? "+" + rank.gain : "0"),
        el("h1", {}, good ? "Správně!" : state.mine === null ? "Bez odpovědi" : "Tentokrát vedle"),
        !good && el("p", {}, "Správně bylo: ", el("b", {}, state.options[state.correct])),
        el("p", {}, "Teď máš " + rank.place + ". místo."), hostPanel());
    }
    if (QUIZ.now() < state.start) {
      count = el("p", { class: "place", "aria-hidden": "true" });
      return el("main", { class: "screen calm" }, top(), el("p", {}, "Otázka " + (state.q + 1) + " z " + state.total), el("h1", {}, state.topic), count);
    }
    const picked = choice(), over = QUIZ.now() >= state.end;
    lamps = QUIZ.bulbs();
    const note = mine() && mine().lost ? "Odpověď už nestihla dorazit." : picked !== null ? (state.mine === null && !mine().saved ? "Odesílám…" : "Odpověď je uložená, čekáme na ostatní.") : over ? "Čas vypršel." : "";
    return el("main", { class: "screen asking" }, top(), lamps, el("h1", {}, state.text),
      el("div", { class: "answers" }, ...state.options.map((text, i) =>
        el("button", { class: "answer a" + i + (picked === i ? " picked" : ""), type: "button", disabled: picked !== null || over || (mine() && mine().lost), "aria-pressed": String(picked === i), onclick: () => answer(i) }, el("b", {}, LETTERS[i]), el("span", {}, text)))),
      el("p", { class: "note", role: "status" }, note));
  }

  // Překreslí jen při změně, jinak by se mazalo rozepsané heslo.
  function draw(force) {
    if (!state) return;
    const stage = state.phase !== "question" ? "" : QUIZ.now() < state.start ? "soon" : QUIZ.now() < state.end ? "open" : "over";
    // Kdo teprve píše jméno, tomu se obrazovka mění jen kvůli ovládání hry.
    const key = !me() && !password ? "jmeno" + state.game : [state.game, state.phase, state.q, stage, state.mine, state.me, me() ? me().score : "-", !state.players.length].join("|");
    if (force || key !== drawn) {
      drawn = key; lamps = count = null;
      const typed = Array.from(app.querySelectorAll("input"), (n) => [n.id, n.value]), focus = document.activeElement.id;
      app.replaceChildren(screen());
      typed.forEach(([field, value]) => { const n = document.getElementById(field); if (n) n.value = value; });
      if (focus && document.getElementById(focus)) document.getElementById(focus).focus();
    }
    if (lamps) lamps.update(Math.max(0, Math.min(1, (state.end - QUIZ.now()) / (state.end - state.start))));
    if (count) count.textContent = Math.max(1, Math.ceil((state.start - QUIZ.now()) / 1000));
  }

  app.append(el("main", { class: "screen calm" }, el("p", {}, "Načítám kvíz…")));
  QUIZ.start(() => ({ id }), (next) => { state = next; draw(); });
  setInterval(draw, 100);
})();
