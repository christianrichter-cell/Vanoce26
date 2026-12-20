"use strict";
/* Pravidla časové osy. Čas je v minutách od půlnoci na 24. prosince, takže 25. 12. v 9:00 je 1980. */
const SCHEDULE = (() => {
  const films = typeof FILMS !== "undefined" ? FILMS : require("./films.js").FILMS;
  const STEP = 5;
  const PAUSE = 10;
  const DAYS = [
    { name: "Štědrý den", date: "čtvrtek 24. prosince", from: 480, to: 1620 },
    { name: "Boží hod", date: "pátek 25. prosince", from: 1920, to: 2340, free: 2280 },
  ];
  const film = (id, start) => ({ key: "f" + id, film: id, min: films[id - 1].min, start });
  const PROPOSAL = [
    film(7, 555), film(31, 665), film(13, 775), film(19, 855), film(5, 965),
    { key: "vecere", title: "Večeře a dárky", min: 65, start: 1060 },
    film(18, 1135), film(1, 1240), film(28, 1335), film(21, 1435),
    { key: "potter", title: "Harry Potter, nový seriál: díly 1 a 2", min: 130, start: 1980 },
    film(30, 2125),
  ];

  const end = (b) => b.start + b.min;
  const day = (start) => (start < 1800 ? 0 : 1);
  const up = (m) => Math.ceil(m / STEP) * STEP;
  const snap = (m) => Math.round(m / STEP) * STEP;
  const clock = (m) => `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, "0")}`;
  const sorted = (blocks) => [...blocks].sort((a, b) => a.start - b.start);

  /* Odsune dolů, co nemá před sebou pauzu. Když den přeteče, vrátí null. */
  function settle(blocks) {
    const result = [];
    for (const d of [0, 1]) {
      let free = DAYS[d].from;
      for (const b of blocks.filter((x) => day(x.start) === d)) {
        const start = Math.max(b.start, free);
        if (start + b.min > DAYS[d].to) return null;
        result.push(start === b.start ? b : { ...b, start });
        free = up(start + b.min + PAUSE);
      }
    }
    return result;
  }

  /* Položí blok na čas: co má střed nad ním, zůstane, zbytek se odsune. */
  function drop(blocks, block, start) {
    const others = sorted(blocks.filter((b) => b.key !== block.key));
    const { from, to } = DAYS[day(start)];
    const moved = { ...block, start: snap(Math.min(Math.max(start, from), to - block.min)) };
    if (moved.start < from) return null;
    const middle = (b) => b.start + b.min / 2;
    const at = others.filter((b) => middle(b) <= middle(moved)).length;
    return settle([...others.slice(0, at), moved, ...others.slice(at)]);
  }

  function swap(blocks, keyA, keyB) {
    const a = blocks.find((b) => b.key === keyA), b = blocks.find((x) => x.key === keyB);
    return settle(sorted(blocks.map((x) => (x === a ? { ...a, start: b.start } : x === b ? { ...b, start: a.start } : x))));
  }

  function replace(blocks, key, block) {
    return settle(sorted(blocks.map((b) => (b.key === key ? { ...block, start: b.start } : b))));
  }

  /* První volné místo od devíti ráno, kam se blok vejde i s pauzami. */
  function firstGap(blocks, min) {
    for (const d of [0, 1]) {
      let free = DAYS[d].from + 60;
      for (const b of [...sorted(blocks).filter((x) => day(x.start) === d), null]) {
        const until = b ? b.start - PAUSE : DAYS[d].free || DAYS[d].to;
        if (free + min <= until) return free;
        if (b) free = Math.max(free, up(end(b) + PAUSE));
      }
    }
    return null;
  }

  /* Vysílání na Štědrý den a jestli film jde pustit i jinak, obojí podle pole where ve films.js. */
  function airing(id) {
    const { where } = films[id - 1];
    const live = [...where.matchAll(/(ČT1|Nova Cinema|Nova|Prima|CS Film|Televize Seznam) ve? (\d+):(\d\d)/g)]
      .map(([, channel, h, m]) => ({ channel, start: h * 60 + Number(m) }));
    return { live, only: live.length > 0 && !/Netflix|HBO|Oneplay|stažený|zpětně/i.test(where) };
  }

  function note(block) {
    if (block.key === "potter" && block.start < 1980) return { warn: true, text: "Díly vyjdou až 25. 12. v 9:00" };
    if (!block.film) return null;
    const { live, only } = airing(block.film);
    const now = live.find((a) => Math.abs(a.start - block.start) <= STEP);
    if (now) return { warn: false, text: `Živě ${now.channel} ${clock(now.start)}` };
    if (only && block.start < live[0].start) return { warn: true, text: `Do ${clock(live[0].start)} není kde pustit` };
    return null;
  }

  return { STEP, PAUSE, DAYS, PROPOSAL, film, end, day, snap, clock, sorted, drop, swap, replace, firstGap, airing, note };
})();
if (typeof module !== "undefined") module.exports = SCHEDULE;
