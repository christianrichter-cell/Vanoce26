"use strict";
/* Televize jen zobrazuje, hru vede telefon s heslem. */
(() => {
  const { el, LETTERS } = QUIZ;
  const app = document.getElementById("app");
  let state = null, drawn = "", lamps = null, count = null;

  // Všechno je v násobcích --u, takže se obraz vejde i s lištou prohlížeče v televizi.
  const fit = () => document.documentElement.style.setProperty("--u", Math.min(window.innerWidth / 160, window.innerHeight / (document.body.classList.contains("music") ? 90 : 82)) + "px");
  window.addEventListener("resize", fit);
  fit();

  const points = (n) => n.toLocaleString("cs-CZ");

  function lobby() {
    return el("main", { class: "stage lobby" },
      el("div", { class: "invite" }, el("h1", {}, "Filmový kvíz"), el("p", {}, "Namiř telefon na kód a napiš svoje jméno."),
        el("img", { src: "kviz-qr.svg", alt: "QR kód na " + location.host + "/kviz" }), el("p", { class: "url" }, location.host + "/kviz")),
      el("div", { class: "joined" }, el("p", {}, state.players.length ? "Ve hře " + state.players.length + " z " + state.max : "Čekáme na první hráče"),
        el("ul", { class: "crew" }, ...state.players.map((p) => el("li", { class: "in" }, p.name)))));
  }

  function soon() {
    count = el("p", { class: "count" });
    return el("main", { class: "stage soon" },
      el("p", {}, state.inTopic === 1 ? "Okruh " + state.topicNo + (state.topics < 5 ? " ze " : " z ") + state.topics : "Otázka " + (state.q + 1) + " z " + state.total),
      el("h1", {}, state.topic), count);
  }

  function options() {
    return el("div", { class: "answers" }, ...state.options.map((text, i) =>
      el("div", { class: "answer a" + i + (state.phase !== "reveal" ? "" : i === state.correct ? " right" : " wrong") },
        el("b", {}, LETTERS[i]), el("span", {}, text), state.phase === "reveal" && el("i", {}, state.counts[i] + "×"))));
  }

  function question() {
    lamps = QUIZ.bulbs();
    const over = QUIZ.now() >= state.end;
    return el("main", { class: "stage ask" }, el("p", { class: "where" }, state.topic + ", otázka " + (state.q + 1) + " z " + state.total), el("h1", {}, state.text), lamps, options(),
      over ? el("p", { class: "over" }, "Čas vypršel, sčítám body…") : el("ul", { class: "crew small" + (state.players.length > 6 ? " many" : "") }, ...state.players.map((p) => el("li", { class: p.answered ? "in" : "" }, p.name))));
  }

  function reveal() {
    return el("main", { class: "stage reveal" }, el("p", { class: "where" }, state.topic + ", otázka " + (state.q + 1) + " z " + state.total), el("h1", {}, state.text),
      el("div", { class: "split" }, el("div", {}, options(), el("p", { class: "fact" }, state.fact)),
        el("ol", { class: "table", style: "--row:" + Math.min(7.4, 52 / state.players.length) }, ...QUIZ.ranked(state.players).map((p) => el("li", {}, el("span", {}, p.place + "."), el("b", {}, p.name), el("em", {}, p.gain ? "+" + p.gain : ""), el("strong", {}, points(p.score)))))));
  }

  function final() {
    const table = QUIZ.ranked(state.players), first = table.slice(0, 3);
    const winners = table.filter((p) => p.place === 1).map((p) => p.name);
    const order = [first[1], first[0], first[2]].filter(Boolean);
    return el("main", { class: "stage final" }, el("h1", {}, winners.length > 2 ? "Remíza!" : winners.length > 1 ? "Remíza: " + winners.join(" a ") : "Vyhrává " + winners[0] + "!"),
      el("div", { class: "podium" }, ...order.map((p) => el("div", { class: "step p" + p.place }, el("b", {}, p.name), el("span", {}, points(p.score)), el("i", {}, p.place + ".")))),
      table.length > 3 && el("p", { class: "rest" }, table.slice(3).map((p) => (p.place + ". " + p.name + " " + points(p.score)).replace(/ /g, "\u00a0")).join("   ")));
  }

  // Před okruhem jeho fotka, před otázkou a pod ní fotka otázky. Pod textem je ztlumená.
  function photo(stage) {
    if (state.phase !== "question" && state.phase !== "reveal") { FOTKY.show(null); FOTKY.warm(1, 0); return; }
    const opening = stage === "soon" && state.inTopic === 1;
    FOTKY.show(state.topicNo, opening ? 0 : state.inTopic, stage !== "soon");
    if (opening) FOTKY.warm(state.topicNo, 1);
    else if (state.inTopic < 5) FOTKY.warm(state.topicNo, state.inTopic + 1);
    else FOTKY.warm(state.topicNo + 1, 0);
  }

  function draw() {
    if (!state) return;
    const stage = state.phase !== "question" ? state.phase : QUIZ.now() < state.start ? "soon" : QUIZ.now() < state.end ? "open" : "over";
    const key = JSON.stringify([state.game, stage, state.q, state.players]);
    if (key !== drawn) {
      if (state.phase !== "final") HUDBA.topic(state.topicNo || 1);
      drawn = key; lamps = count = null;
      photo(stage);
      const next = { lobby, soon, open: question, over: question, reveal, final }[stage]();
      while (app.firstChild) app.removeChild(app.firstChild);
      app.append(next);
    }
    if (lamps) lamps.update(Math.max(0, Math.min(1, (state.end - QUIZ.now()) / (state.end - state.start))));
    if (count) count.textContent = Math.max(1, Math.ceil((state.start - QUIZ.now()) / 1000));
  }

  app.append(el("main", { class: "stage soon" }, el("p", {}, "Načítám kvíz…")));
  QUIZ.start(() => ({}), (next) => { state = next; draw(); });
  setInterval(draw, 100);
})();
