"use strict";
/* Animace losování: jména se zamíchají a po jednom padají do týmů.
   Všechno plyne z času losování, takže po obnovení stránky pokračuje tam, kde má. */
const LOSOVANI = (() => {
  const { el } = QUIZ, MIX = 2600;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Stejné zadání dá vždycky stejné pořadí.
  function mixed(list, seed) {
    const all = list.slice();
    let x = (seed % 2147483646) + 1;
    for (let i = all.length - 1; i > 0; i--) { x = (x * 48271) % 2147483647; const j = x % (i + 1); [all[i], all[j]] = [all[j], all[i]]; }
    return all;
  }

  /** Vrací prvek s metodou update(ms od losování). */
  function create(players, teams, seed) {
    const order = mixed(players.filter((p) => p.team !== null), seed), gap = (QUIZ.DRAW_MS - MIX - 600) / order.length;
    const pool = el("ul", { class: "pool" }), lists = teams.map(() => el("ul", {}));
    const title = el("h1", {}, "Losujeme týmy");
    const box = el("main", { class: "stage draw" }, title, pool, el("div", { class: "columns" }, ...teams.map((t, i) => el("section", { class: "team t" + i }, el("h2", {}, t.name), lists[i]))));
    let shown = -1, mix = -1;
    box.update = (ms) => {
      const time = calm.matches ? QUIZ.DRAW_MS : ms;
      const out = Math.max(0, Math.min(order.length, Math.floor((time - MIX) / gap) + 1)), turn = Math.floor(time / 140);
      while (shown < out) { shown++; if (shown > 0) { const p = order[shown - 1]; lists[p.team].append(el("li", {}, p.name)); mix = -1; } }
      if (turn === mix || (out === order.length && !pool.children.length)) return;
      mix = turn;
      const rest = mixed(order.slice(out), seed + turn);
      pool.replaceChildren ? pool.replaceChildren(...rest.map((p) => el("li", {}, p.name))) : (pool.textContent = "", rest.forEach((p) => pool.append(el("li", {}, p.name))));
      if (!rest.length) title.textContent = "Týmy jsou rozlosované";
    };
    return box;
  }
  return { create };
})();
