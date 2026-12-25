"use strict";
/* Televize jen zobrazuje, hru vede telefon s heslem. */
(() => {
  const { el, LETTERS, list } = QUIZ;
  const app = document.getElementById("app");
  let state = null, drawn = "", lamps = null, count = null, lottery = null;

  // Všechno je v násobcích --u, takže se obraz vejde i s lištou prohlížeče v televizi.
  const fit = () => document.documentElement.style.setProperty("--u", Math.min(window.innerWidth / 160, window.innerHeight / (document.body.classList.contains("music") ? 90 : 82)) + "px");
  window.addEventListener("resize", fit);
  fit();

  const number = (n) => n.toLocaleString("cs-CZ");
  const nameOf = (no) => (state.players.find((p) => p.no === no) || {}).name || "";
  const where = () => (state.number ? state.topic + ", otázka " + state.number + " z " + state.total : state.topic);
  const rule = () => ({ trial: "Zkouška bez bodů", solo: "Sólo: teď se neradí, každý odpovídá sám", playoff: "Vyhrává první správně zamčená odpověď" }[state.kind] || "");
  const jokers = () => state.teams.filter((t) => state.topicNo && t.joker === state.topicNo).map((t) => t.name);

  function signup() {
    return el("main", { class: "stage lobby" },
      el("div", { class: "invite" }, el("h1", {}, "Kvíz dvojic"), el("p", {}, "Namiř telefon na kód a napiš svoje jméno."),
        el("img", { src: "dvojice/qr.svg", alt: "QR kód na " + location.host + "/kviz4" }), el("p", { class: "url" }, location.host + "/kviz4")),
      el("div", { class: "joined" }, el("p", {}, state.players.length ? "Ve hře " + state.players.length + " z " + state.max : "Čekáme na první hráče"),
        el("ul", { class: "crew" }, ...state.players.map((p) => el("li", { class: "in" }, p.name)))));
  }

  function lots() {
    lottery = LOSOVANI.create(state.players, state.teams, state.drawnAt % 1000000 + state.draws);
    return lottery;
  }

  function teams() {
    return el("main", { class: "stage draw" }, el("h1", {}, "Sedněte si k sobě"), el("p", {}, "Domluvte se a napište na telefonu jméno týmu."),
      el("div", { class: "columns" }, ...state.teams.map((t, i) => el("section", { class: "team t" + i }, el("h2", {}, t.name), el("ul", {}, ...t.members.map((no) => el("li", {}, nameOf(no))))))));
  }

  function rules() {
    return el("main", { class: "stage rules" }, el("h1", {}, "Jak se hraje"), QUIZ.rules());
  }

  function pause() {
    const n = state.topicNo, scored = QUIZ.scored(state.teams);
    return el("main", { class: "stage pause" + (scored ? " scored" : "") },
      el("p", {}, n === 1 ? "Začínáme" : scored ? "Delší přestávka, pořadí po " + (n - 1) + ". okruhu" : "Přestávka. Skóre je tajné, uvidíte ho " + (n < 4 ? "po 3. okruhu" : "až na konci")), el("h1", {}, "Okruh " + n + ": " + state.names[n - 1]),
      el("ol", { class: "table" }, ...QUIZ.ranked(state.teams).map((t) => el("li", { class: "t" + t.team }, el("span", {}, scored ? t.place + "." : ""), el("b", {}, t.name, el("small", {}, t.members.map(nameOf).join(", "))),
        el("em", {}, n === state.topics ? "" : t.decided ? "Rozhodnuto" : "Radí se o žolíkovi"), scored && el("strong", {}, number(t.score))))),
      el("p", { class: "path" }, ...state.names.map((name, i) => el("span", { class: i + 1 === n ? "now" : i + 1 < n ? "done" : "" }, name))));
  }

  function soon() {
    count = el("p", { class: "count" });
    const doubled = state.inTopic === 1 ? jokers() : [];
    return el("main", { class: "stage soon" },
      el("p", {}, state.inTopic === 1 ? "Okruh " + state.topicNo + " z " + state.topics : state.number ? "Otázka " + state.number + " z " + state.total : rule()),
      el("h1", {}, state.topic), count,
      doubled.length > 0 && el("p", { class: "flag" }, "Žolíka hraje: " + list(doubled)), state.kind === "solo" && el("p", { class: "flag" }, rule()),
      state.kind === "playoff" && el("p", { class: "flag" }, list(state.tied.map((t) => state.teams[t].name))));
  }

  function options() {
    const open = state.phase !== "reveal";
    return el("div", { class: "answers" }, ...state.options.map((text, i) =>
      el("div", { class: "answer a" + i + (open ? "" : i === state.correct ? " right" : " wrong") }, el("b", {}, LETTERS[i]), el("span", {}, text))));
  }

  function question() {
    lamps = QUIZ.bulbs();
    const over = QUIZ.now() >= state.end;
    return el("main", { class: "stage ask" }, el("p", { class: "where" }, where() + (rule() ? ". " + rule() : "")), el("h1", {}, state.text), lamps, options(),
      over ? el("p", { class: "over" }, "Čas vypršel, sčítám body…") : el("div", { class: "status-row" }, ...state.teams.map((t, i) =>
        el("section", { class: "team t" + i + (t.locked ? " locked" : "") + (state.tied && state.tied.indexOf(i) < 0 ? " off" : "") }, el("h2", {}, t.name, el("i", {}, t.locked ? (state.kind === "solo" ? "Hotovo" : "Zamčeno") : "")),
          el("ul", {}, ...t.members.map((no) => el("li", { class: state.voted.indexOf(no) >= 0 ? "in" : "" }, nameOf(no))))))));
  }

  function reveal() {
    const plain = state.kind === "trial" || state.kind === "playoff";
    return el("main", { class: "stage reveal" }, el("p", { class: "where" }, where() + (state.voided ? ". Otázka se nepočítá" : "")), el("h1", {}, state.text),
      el("div", { class: "split" }, el("div", {}, options(), el("p", { class: "fact" }, state.fact)),
        el("ol", { class: "table" }, ...QUIZ.ranked(state.teams).map((t) => {
          const r = state.results[t.team], solo = state.kind === "solo", right = solo ? t.members.filter((no) => state.picks[no] === state.correct).map(nameOf) : null;
          const off = state.tied && state.tied.indexOf(t.team) < 0;
          const said = off ? "Nehraje rozstřel" : solo ? (right.length ? "Správně: " + right.join(", ") : "Nikdo správně") : r.split ? "Neshodli se: " + t.members.filter((no) => state.picks[no] >= 0).map((no) => nameOf(no) + " " + LETTERS[state.picks[no]]).join(", ") : r.choice === null ? "Bez odpovědi" : "Zvolili " + LETTERS[r.choice];
          const gain = plain ? (state.winners && state.winners.indexOf(t.team) >= 0 ? "Vítěz" : !off && r.choice === state.correct ? "✓" : "") : r.points ? "+" + r.points : "";
          return el("li", { class: "t" + t.team }, el("b", {}, t.name, state.topicNo && t.joker === state.topicNo ? el("i", {}, "×2") : null, el("small", {}, said)), el("strong", { class: gain ? "gain" : "" }, gain || (plain ? "" : "0")));
        }))));
  }

  function final() {
    const won = state.winners, names = won.map((t) => state.teams[t].name);
    // Kdo prohrál rozstřel, je druhý, i když má stejně bodů.
    const table = QUIZ.ranked(state.teams).map((t) => Object.assign(t, { place: won.indexOf(t.team) >= 0 ? 1 : Math.max(t.place, won.length + 1) })).sort((a, b) => a.place - b.place);
    const order = [table[1], table[0], table[2], table[3]];
    const best = state.awards.best.map((all, i) => all.length > 0 && el("li", { class: "t" + i }, el("small", {}, "Nejlepší z týmu " + state.teams[i].name), el("b", {}, list(all.map(nameOf))), el("small", {}, "správně napoprvé: " + state.awards.counts[i])));
    const over = state.awards.swayed;
    return el("main", { class: "stage final" }, el("h1", {}, won.length > 1 ? "Dělené vítězství: " + list(names) : "Vyhrává " + names[0] + "!"),
      el("div", { class: "podium" }, ...order.map((t) => el("div", { class: "step p" + t.place + " t" + t.team }, el("b", {}, t.name), el("span", {}, number(t.score)), el("i", {}, t.place + ".")))),
      el("ul", { class: "awards" }, ...best, over && el("li", {}, el("small", {}, "Měli pravdu, ale nechali se přemluvit"), el("b", {}, list(over.players.map(nameOf))), el("small", {}, over.count + "×"))),
      el("a", { class: "credits", href: "dvojice/fotky.html" }, "Autoři fotek"));
  }

  function photo(stage) {
    if (!state.topicNo || (state.phase !== "question" && state.phase !== "reveal" && state.phase !== "break")) { FOTKY.show(null); FOTKY.warm(1, 0); return; }
    if (state.phase === "break") { FOTKY.show(state.topicNo, 0, true); FOTKY.warm(state.topicNo, 1); return; }
    const opening = stage === "soon" && state.inTopic === 1;
    FOTKY.show(state.topicNo, opening ? 0 : state.inTopic, stage !== "soon");
    if (opening) FOTKY.warm(state.topicNo, 1);
    else if (state.inTopic < 10) FOTKY.warm(state.topicNo, state.inTopic + 1);
    else FOTKY.warm(state.topicNo + 1, 0);
  }

  function draw() {
    if (!state) return;
    const now = QUIZ.now();
    const stage = state.phase === "teams" ? (now < state.drawnAt + QUIZ.DRAW_MS ? "lots" : "teams") : state.phase !== "question" ? state.phase : now < state.start ? "soon" : now < state.end ? "open" : "over";
    const key = JSON.stringify([state.game, state.draws, stage, state.step, stage === "lots" ? 0 : [state.players, state.teams, state.voted, state.voided]]);
    if (key !== drawn) {
      if (state.topicNo) HUDBA.topic(state.topicNo, state.inTopic || 1);
      drawn = key; lamps = count = lottery = null;
      photo(stage);
      const next = { signup, lots, teams, rules, break: pause, soon, open: question, over: question, reveal, final }[stage]();
      while (app.firstChild) app.removeChild(app.firstChild);
      app.append(next);
    }
    if (lamps) lamps.update(Math.max(0, Math.min(1, (state.end - now) / (state.end - state.start))));
    if (count) count.textContent = Math.max(1, Math.ceil((state.start - now) / 1000));
    if (lottery) lottery.update(now - state.drawnAt);
  }

  app.append(el("main", { class: "stage soon" }, el("p", {}, "Načítám kvíz…")));
  QUIZ.start(() => ({}), (next) => { state = next; draw(); });
  setInterval(draw, 100);
})();
