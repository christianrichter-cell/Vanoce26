"use strict";
(() => {
  const { el, ask, LETTERS, points } = QUIZ;
  const app = document.getElementById("app");
  const store = {
    get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* soukromé okno */ } },
  };
  // Podle náhodného čísla pozná hra telefon i po obnovení stránky.
  let id = store.get("kviz4-id");
  if (!/^[0-9a-f]{16}$/.test(id)) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
    store.set("kviz4-id", id);
  }
  let password = store.get("kviz4-heslo");
  let state = null, picking = false, drawn = "", shown = "", lamps = null, count = null, locking = null, sent = null, busy = false, held = 0;

  const team = () => state.teams[state.me.team];
  const nameOf = (no) => (state.players.find((p) => p.no === no) || {}).name || "";
  const mine = () => (sent && sent.game === state.game && sent.step === state.step && !sent.lost ? sent : null);
  // Než server potvrdí hlas, drží ho telefon.
  const choice = () => (mine() ? mine().choice : state.mine);
  /** Dvojice má zvoleno různě. Vidí to jen ten, kdo už odpověděl. */
  const split = () => {
    if (!state.mates || state.kind === "solo") return false;
    const now = Object.assign({}, state.mates, mine() ? { [state.me.no]: mine().choice } : {});
    const real = Object.keys(now).filter((no) => now[no] >= 0 && !state.players.find((p) => p.no === Number(no)).paused).map((no) => now[no]);
    return real.length > 1 && real.some((c) => c !== real[0]);
  };
  const hurry = () => split() && state.end - QUIZ.now() < 15000;
  const drawing = () => state.phase === "teams" && QUIZ.now() < state.drawnAt + QUIZ.DRAW_MS;

  /** Pošle zprávu a překreslí. Vrací odpověď, při výpadku null. */
  async function act(message, errors) {
    if (busy) return null;
    busy = true;
    draw(true);
    let result = null;
    try {
      result = await ask(Object.assign({ id, game: state.game, step: state.step }, message));
      QUIZ.say(result.ok ? "" : (errors || {})[result.error] || "Tohle teď nejde, hra se mezitím posunula.");
    } catch { QUIZ.say("Nepovedlo se to odeslat, zkus to znovu."); }
    busy = false;
    draw(true);
    return result;
  }

  async function join(name) {
    const result = await act({ quiz: "join", name }, { taken: "Tohle jméno už někdo má, zkus jiné.", full: "Hra je plná, hraje už " + state.max + " lidí.", name: "Napiš jméno, nejvýš 12 znaků." });
    if (result && result.ok) { picking = false; store.set("kviz4-jmeno", name); QUIZ.stayAwake(); draw(true); }
  }

  // Novější volba zruší odesílání té starší. Platí čas klepnutí, ne čas doručení.
  async function vote(index) {
    if (choice() === index) return;
    const now = sent = { game: state.game, step: state.step, choice: index, ms: QUIZ.now() - state.start, saved: false, lost: false };
    draw(true);
    while (sent === now && !now.saved && !now.lost) {
      try {
        const result = await ask({ quiz: "vote", id, game: now.game, step: now.step, choice: index, ms: now.ms });
        if (result.ok) now.saved = true; else now.lost = true;
      } catch { await new Promise((done) => setTimeout(done, 700)); }
    }
    draw(true);
  }

  async function host(action, more) {
    const result = await act(Object.assign({ quiz: "host", password, action, draws: state.draws }, more), { password: "Heslo nesedí.", locked: "Ve skriptu zatím není heslo.", few: "Potřeba je aspoň " + state.min + " hráčů." });
    if (!result) return;
    if (result.error === "password" || result.error === "locked") password = null;
    store.set("kviz4-heslo", password);
    draw(true);
  }

  const hostPanel = () => VEDOUCI.panel({ state, password, busy, send: host, unlock: (value) => { password = value; host("check"); } });
  const screen = (cls, ...children) => el("main", { class: "screen " + cls }, ...children, hostPanel());
  const top = () => el("header", { class: "top" }, el("b", {}, state.me.name + " · " + team().name), QUIZ.scored(state.teams) && el("span", {}, points(team().score)));
  const crew = () => el("ul", { class: "mates" }, ...team().members.map((no) => el("li", {}, nameOf(no) + (no === state.me.no ? " (ty)" : ""))));

  function entry() {
    const field = el("input", { id: "jmeno", type: "text", maxlength: 12, required: true, autocomplete: "nickname", autocapitalize: "words", spellcheck: "false", enterkeyhint: "go", value: (state.me && state.me.name) || store.get("kviz4-jmeno") || "" });
    return screen("calm entry", el("h1", {}, "Kvíz dvojic"),
      el("form", { onsubmit: (e) => { e.preventDefault(); join(field.value.trim()); } },
        el("label", { for: "jmeno" }, "Tvoje jméno nebo přezdívka"), field,
        el("button", { class: "go", type: "submit", disabled: busy }, busy ? "Připojuji…" : picking ? "Uložit jméno" : "Vstoupit do hry")));
  }

  function teams() {
    if (drawing()) return screen("calm", el("h1", {}, "Losuje se…"), el("p", {}, "Sleduj televizi, za chvilku uvidíš svůj tým."));
    const field = el("input", { id: "tym", type: "text", maxlength: 16, required: true, autocomplete: "off", autocapitalize: "sentences", spellcheck: "false", enterkeyhint: "done", value: team().name });
    const naming = el("form", { class: "naming", onsubmit: (e) => { e.preventDefault(); act({ quiz: "teamName", name: field.value.trim() }, { taken: "Tak se už jmenuje jiný tým.", name: "Napiš jméno, nejvýš 16 znaků." }); } },
      el("label", { for: "tym" }, "Domluvte se na jménu týmu. Napsat ho může kdokoli z vás."), field, el("button", { class: "go", type: "submit", disabled: busy }, "Uložit jméno týmu"));
    return screen("calm mine", el("p", {}, "Tvůj tým"), el("h1", {}, team().name), crew(), naming);
  }

  function guide() {
    return screen("calm", top(), el("h1", {}, "Jak se hraje"), QUIZ.rules());
  }

  function pause() {
    const t = team(), n = state.topicNo, scored = QUIZ.scored(state.teams);
    const played = t.joker && t.joker < n, on = t.joker === n, last = n === state.topics;
    let joker;
    if (played) joker = el("p", {}, "Žolíka jste už použili.");
    else if (last) joker = el("p", {}, el("b", {}, "Žolík vám platí v tomhle okruhu"), ", body se počítají dvakrát.");
    else {
      const own = t.plan && t.plan.no === state.me.no, theirs = t.plan && !own, word = (play) => (play ? "zahrát žolíka" : "žolíka si nechat");
      const text = theirs ? nameOf(t.plan.no) + " navrhuje " + word(t.plan.play) + ". Souhlasíš?" : own ? "Navrhuješ " + word(t.plan.play) + ". Čeká se, až to parťák potvrdí."
        : t.decided ? (on ? "Domluveno: žolík se zahraje, body budou dvojnásobné." : "Domluveno: žolíka si tentokrát necháváte.") : "Žolík jednou za hru zdvojnásobí body z celého okruhu. Jeden navrhne, druhý potvrdí. Ostatní týmy to do začátku neuvidí.";
      const pick = (play, label) => el("button", { type: "button", class: "choice" + (theirs && t.plan.play === play ? " ask" : ""), disabled: busy, "aria-pressed": String(own ? t.plan.play === play : !theirs && t.decided && on === play), onclick: () => act({ quiz: "joker", topic: n, play }, { used: "Žolíka jste už použili." }) },
        theirs && t.plan.play === play ? "Souhlasím, " + word(play) : label);
      joker = el("div", { class: "joker" }, el("p", {}, text), pick(true, "Zahrát žolíka"), pick(false, "Nechat si ho"));
    }
    const place = scored && QUIZ.ranked(state.teams).find((x) => x.team === state.me.team).place;
    return screen("calm", top(), el("p", { class: "next" }, "Okruh " + n + " z " + state.topics), el("h1", {}, state.names[n - 1]),
      n > 1 && el("p", {}, scored ? el("b", {}, "Po " + (n - 1) + ". okruhu jste na " + place + ". místě.") : n < 4 ? "Skóre je tajné, uvidíte ho po 3. okruhu." : "Skóre je zase tajné, uvidíte ho až na konci."), joker,
      n < state.topics && !played && el("p", { class: "small" }, "Ještě přijde: " + state.names.slice(n).join(", ")));
  }

  const rules = () => ({
    trial: "Zkouška bez bodů. Vyzkoušejte si hlasování.", solo: "Sólo, teď se neradí. Každý odpovídá sám za sebe.",
    playoff: "Rozstřel. Vyhrává první správně zamčená odpověď.",
  }[state.kind] || "");

  function soon() {
    count = el("p", { class: "place", "aria-hidden": "true" });
    const doubled = state.topicNo && team().joker === state.topicNo;
    return screen("calm", top(), el("p", {}, state.number ? "Otázka " + state.number + " z " + state.total : state.topic), el("h1", {}, state.number ? state.topic : "Připravte se"), count,
      rules() && el("p", {}, el("b", {}, rules())), doubled && el("p", {}, "Hrajete s žolíkem, body platí dvakrát."));
  }

  function question() {
    const picked = choice(), over = QUIZ.now() >= state.end, solo = state.kind === "solo", locked = team().locked;
    const watching = state.kind === "playoff" && state.tied.indexOf(state.me.team) < 0;
    const answered = picked !== null && picked !== undefined, saving = mine() && !mine().saved;
    const closed = over || locked || state.out || (solo && answered);
    const mates = state.mates ? Object.assign({}, state.mates, mine() ? { [state.me.no]: picked } : {}) : null;
    const who = (i) => (mates ? Object.keys(mates).filter((no) => mates[no] === i).map((no) => nameOf(Number(no))) : []);
    lamps = QUIZ.bulbs();
    let note = "", warn = null;
    if (watching) note = "Rozstřel hrají jen týmy v remíze.";
    else if (state.out) note = "Tuhle otázku dohraje parťák bez tebe.";
    else if (locked && !solo) note = "Zamčeno" + (state.lead !== null ? ": " + LETTERS[state.lead] : "") + ". Čekáme na ostatní týmy.";
    else if (over) note = "Čas vypršel.";
    else if (sent && sent.lost && sent.step === state.step) note = "Hlas se už nezapočítal.";
    else if (saving) note = "Odesílám…";
    else if (solo) note = answered ? "Uloženo, čekáme na ostatní." : rules();
    else if (state.lockAt) { locking = el("b", {}); }
    else if (split()) warn = el("p", { class: hurry() ? "clash now" : "clash", role: "status" }, el("b", {}, hurry() ? "Rychle se shodněte!" : "Neshodujete se."), " Když jeden neustoupí, máte 0 bodů.");
    else if (answered) note = "Raďte se potichu. Hlas můžeš změnit.";
    else note = "Hlas parťáka uvidíš, až odpovíš.";
    return el("main", { class: "screen asking" }, top(), lamps, el("h1", {}, state.text),
      el("div", { class: "answers" }, ...state.options.map((text, i) =>
        el("button", { class: "answer a" + i + (picked === i ? " picked" : ""), type: "button", disabled: closed, "aria-pressed": String(picked === i), onclick: () => vote(i) },
          el("b", {}, LETTERS[i]), el("span", {}, text), who(i).length > 0 && el("small", {}, who(i).join(", "))))),
      !solo && !closed && !answered && el("button", { class: "choice", type: "button", onclick: () => vote(-1) }, "Nevím, ukaž hlas parťáka"),
      warn,
      who(-1).length > 0 && el("p", { class: "note" }, "Neví: " + who(-1).join(", ")),
      el("p", { class: "note", role: "status" }, locking ? el("span", {}, "Shodli jste se, zamkne se za ", locking) : note), hostPanel());
  }

  function reveal() {
    const r = state.results[state.me.team], solo = state.kind === "solo", own = state.picks[state.me.no];
    const good = solo ? own === state.correct : r.choice === state.correct;
    const out = state.kind === "playoff" && state.tied.indexOf(state.me.team) < 0;
    const won = state.kind === "playoff" && state.winners.indexOf(state.me.team) >= 0;
    const big = state.kind === "trial" || state.kind === "playoff" || state.voided ? (good && !out ? "✓" : "–") : r.points ? "+" + r.points : "0";
    const title = state.voided ? "Otázka se nepočítá" : out ? "Rozstřel hráli ostatní" : won ? "Rozstřel je váš!" : solo ? (good ? "Tvoje odpověď je správná!" : own === undefined ? "Bez odpovědi" : "Tentokrát vedle") : r.split ? "Neshodli jste se" : r.choice === null ? "Tým neodpověděl" : good ? "Správně!" : "Tentokrát vedle";
    const said = r.split ? team().members.filter((no) => state.picks[no] >= 0).map((no) => nameOf(no) + " " + LETTERS[state.picks[no]]).join(", ") : "";
    return screen("calm", top(), el("p", { class: "place" + (good && !state.voided ? " good" : "") }, big), el("h1", {}, title),
      el("p", {}, "Správně bylo: ", el("b", {}, state.options[state.correct])),
      said && el("p", {}, said),
      !solo && !out && r.choice !== null && !good && el("p", {}, "Tým zvolil: " + state.options[r.choice]),
      solo && el("p", {}, "Tým získal " + points(r.points) + "."));
  }

  function final() {
    const won = state.winners.indexOf(state.me.team) >= 0, rank = QUIZ.ranked(state.teams).find((x) => x.team === state.me.team);
    const best = state.awards.best[state.me.team].indexOf(state.me.no) >= 0, over = state.awards.swayed && state.awards.swayed.players.indexOf(state.me.no) >= 0;
    return screen("calm mine", el("p", { class: "place" }, (won ? 1 : Math.max(2, rank.place)) + "."), el("h1", {}, won ? (state.winners.length > 1 ? "Dělené vítězství!" : "Vyhráli jste!") : "Konec hry"),
      el("p", {}, team().name + ", " + points(team().score)), best && el("p", {}, el("b", {}, "Nejlepší z vaší dvojice jsi ty.")), over && el("p", {}, el("b", {}, "Nejčastěji ze všech ti parťák rozmluvil správnou odpověď.")));
  }

  function view() {
    if (picking || !state.me) return entry();
    if (state.phase === "signup") return screen("calm", el("h1", {}, "Jsi ve hře, " + state.me.name), el("p", {}, "Až budou všichni, týmy se rozlosují na televizi."),
      el("button", { class: "link", type: "button", onclick: () => { picking = true; draw(true); } }, "Změnit jméno"));
    if (state.me.paused && state.phase !== "final") return screen("calm", top(), el("h1", {}, "Máš pauzu"), el("p", {}, "Parťák zatím hraje bez tebe. Vrátit tě může ten, kdo hru vede."));
    if (state.phase === "question") return QUIZ.now() < state.start ? soon() : question();
    return { teams, rules: guide, break: pause, reveal, final }[state.phase]();
  }

  function draw(force) {
    if (!state || (held && !force)) return;
    const stage = state.phase === "teams" ? drawing() : state.phase !== "question" ? "" : QUIZ.now() < state.start ? "soon" : QUIZ.now() < state.end ? "open" : "over";
    // Kdo teprve píše jméno a nevede hru, tomu se obrazovka nemění.
    const { now, rev, voted, ...rest } = state;
    const key = !state.me && !password ? "jmeno" + state.game : JSON.stringify([stage, state.phase === "question" && hurry(), rest]);
    if (force || key !== drawn) {
      drawn = key; lamps = count = locking = null;
      const typed = Array.from(app.querySelectorAll("input"), (n) => [n.id, n.value, n.defaultValue]), focus = document.activeElement.id;
      app.replaceChildren(view());
      const side = state.me && state.me.team !== null && !drawing() ? String(state.me.team) : "";
      if (document.body.dataset.team !== side) document.body.dataset.team = side;
      // Rozepsaný text zůstane, uložený se smí nahradit novým.
      typed.forEach(([field, value, first]) => { const n = document.getElementById(field); if (n && value !== first) n.value = value; });
      if (focus && document.getElementById(focus)) document.getElementById(focus).focus();
      // Každá nová obrazovka začíná nahoře, i když byl telefon odrolovaný.
      const now = state.step + stage;
      if (now !== shown) { shown = now; window.scrollTo(0, 0); }
    }
    if (lamps) lamps.update(Math.max(0, Math.min(1, (state.end - QUIZ.now()) / (state.end - state.start))));
    if (count) count.textContent = Math.max(1, Math.ceil((state.start - QUIZ.now()) / 1000));
    if (locking) locking.textContent = Math.max(1, Math.ceil((state.lockAt - QUIZ.now()) / 1000));
  }

  // Během klepnutí se nepřekresluje, jinak by tlačítko zmizelo pod prstem.
  document.addEventListener("pointerdown", () => { clearTimeout(held); held = setTimeout(() => { held = 0; }, 1500); });
  ["pointerup", "pointercancel"].forEach((name) => document.addEventListener(name, () => { clearTimeout(held); held = setTimeout(() => { held = 0; }, 60); }));

  app.append(el("main", { class: "screen calm" }, el("p", {}, "Načítám kvíz…")));
  QUIZ.start(() => ({ id }), (next) => { state = next; draw(); });
  setInterval(draw, 100);
})();
