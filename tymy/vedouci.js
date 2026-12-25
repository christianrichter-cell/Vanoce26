"use strict";
/* Ovládání hry pro vedoucího. Je pod čarou, aby se nepletlo s hlasováním. */
const VEDOUCI = (() => {
  const { el } = QUIZ;
  let playersOpen = false, loginOpen = false;

  /** ctx: { state, password, busy, send(action, more), unlock(heslo) } */
  function panel(ctx) {
    return el("section", { class: "host" }, ctx.password ? controls(ctx) : login(ctx));
  }

  function login({ unlock }) {
    const field = el("input", { type: "password", id: "heslo", autocomplete: "current-password", required: true });
    const box = el("details", { open: loginOpen }, el("summary", {}, "Vést hru"),
      el("form", { onsubmit: (e) => { e.preventDefault(); unlock(field.value); } },
        el("label", { for: "heslo" }, "Heslo"), field, el("button", { class: "go", type: "submit" }, "Odemknout")));
    box.addEventListener("toggle", () => { loginOpen = box.open; });
    return box;
  }

  function controls({ state, busy, send }) {
    const main = (label, action, off) => el("button", { class: "go", type: "button", disabled: busy || off, onclick: () => send(action) }, busy ? "Moment…" : label);
    const side = (label, action, question) => el("button", { class: "link", type: "button", disabled: busy, onclick: () => { if (!question || confirm(question)) send(action); } }, label);
    const again = () => side("Losovat znovu", "draw", "Opravdu losovat znovu? Týmy, jejich jména i kapitáni se určí od začátku.");
    const box = el("div", {}, el("h2", {}, "Vedení hry"));
    const add = (...nodes) => nodes.forEach((n) => { if (n) box.append(n); });
    const p = state.phase;
    if (p === "signup") {
      add(main("Rozlosovat týmy", "draw", state.players.length < state.min));
      if (state.players.length < state.min) add(el("p", {}, "Potřeba je aspoň " + state.min + " hráčů, zatím " + state.players.length + "."));
    } else if (p === "teams") {
      add(main("Vysvětlit pravidla", "rules"), side("Zkušební otázka", "trial"), side("Přeskočit pravidla i zkoušku", "next"), again());
    } else if (p === "rules") {
      add(main("Zkušební otázka", "trial"), side("Přeskočit zkoušku", "next"), again());
    } else if (p === "break") {
      const decided = state.teams.filter((t) => t.decided).length;
      add(main("Spustit okruh " + state.topicNo, "next"));
      add(el("p", {}, state.topicNo === state.topics ? "Žolíci se dnes už nevolí." : "O žolíkovi rozhodnuto: " + decided + " ze " + state.teams.length + " týmů."));
      if (state.topicNo === 1) add(side("Ukázat pravidla", "rules"), again());
      else add(side("Ukončit hru a vyhlásit vítěze", "end", "Opravdu hru ukončit? Zbylé okruhy se už nebudou hrát."));
    } else if (p === "reveal") {
      const trial = state.kind === "trial", last = state.number === state.total || (state.kind === "playoff" && (state.winners.length || state.step === "r1"));
      add(main(trial ? "Připravit první okruh" : last ? "Vyhlásit výsledek" : state.kind === "playoff" ? "Další rozstřel" : state.inTopic === 10 ? "Konec okruhu" : "Další otázka", "next"));
      if (trial) add(again());
      else if (state.voided) add(el("p", {}, "Tahle otázka se nepočítá."));
      else add(side("Neuznat otázku", "void", "Opravdu otázku neuznat? Žádný tým za ni nedostane body a nejde to vrátit."));
    }
    const fresh = p === "signup" ? null : side("Začít novou hru", "reset", "Smazat hráče i body a začít úplně novou hru?");
    // Během hry je schovaná v seznamu, aby na ni nikdo neklepl omylem.
    const list = crew(state, busy, send);
    if (fresh && list && p !== "final") list.append(fresh);
    add(list, p === "final" && fresh);
    return box;
  }

  function crew(state, busy, send) {
    if (!state.players.length) return null;
    const act = (label, action, no, question) => el("button", { class: "link", type: "button", disabled: busy, onclick: () => { if (!question || confirm(question)) send(action, { no }); } }, label);
    const box = el("details", { class: "manage", open: playersOpen }, el("summary", {}, state.phase === "signup" ? "Hráči" : "Hráči a nová hra"),
      el("ul", {}, ...state.players.map((p) => el("li", {},
        el("span", {}, el("b", {}, p.name), p.away ? " čeká na návrat" : p.paused ? " má pauzu" : ""),
        state.phase !== "signup" && !p.away && act(p.paused ? "Vrátit" : "Pozastavit", p.paused ? "resume" : "pause", p.no),
        !p.away && (state.phase === "signup" ? act("Odebrat", "release", p.no, "Odebrat hráče " + p.name + "?")
          : act("Uvolnit", "release", p.no, "Uvolnit místo hráče " + p.name + "? Vrátí se, když na jakémkoli telefonu napíše stejné jméno."))))));
    box.addEventListener("toggle", () => { playersOpen = box.open; });
    return box;
  }

  return { panel };
})();
