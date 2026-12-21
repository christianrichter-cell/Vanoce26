"use strict";
/* Pravidla časové osy. Čas je v minutách od půlnoci na 24. prosince, takže 25. 12. v 9:00 je 1980. */
const SCHEDULE = (() => {
  const films = typeof FILMS !== "undefined" ? FILMS : require("./films.js").FILMS;
  const places = typeof PLACES !== "undefined" ? PLACES : require("./kde.js").PLACES;
  const STEP = 5;
  const PAUSE = 10;
  const DAYS = [
    { name: "Štědrý den", date: "čtvrtek 24. prosince", from: 480, to: 1620 },
    { name: "Boží hod", date: "pátek 25. prosince", from: 1920, to: 2340, free: 2280 },
  ];
  /* Vysílání, které začíná přesně v tu chvíli. */
  const liveAt = (id, start) => places[id]?.tv.find(([from]) => from === start) || null;
  /* Film má skutečnou délku. Jen když se na něj kouká živě, trvá i s reklamami do konce vysílání. */
  function sized(b, start = b.start) {
    if (!b.film) return b;
    const live = liveAt(b.film, start);
    const min = live ? live[1] - live[0] : films[b.film - 1].min;
    return min === b.min ? b : { ...b, min };
  }
  const film = (id, start) => sized({ key: "f" + id, film: id, min: 0, start });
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
        const placed = sized(start === b.start ? b : { ...b, start });
        if (end(placed) > DAYS[d].to) return null;
        result.push(placed);
        free = up(end(placed) + PAUSE);
      }
    }
    return result;
  }

  /* Srovná délky v hotovém programu. Když se pak den nevejde, nechá začátky být. */
  const fit = (blocks) => settle(sorted(blocks)) || blocks.map((b) => sized(b));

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

  /* Skript u tabulky zná jen filmy z hlasování. Film přidaný až potom se mu posílá jako blok s názvem a klíčem f35. */
  const voted = films.filter((f) => !f.extra).length;
  const toServer = (blocks) => blocks.map((b) => (b.film > voted ? { key: b.key, title: films[b.film - 1].title, min: b.min, start: b.start } : b));
  const fromServer = (blocks) => blocks.map((b) => {
    const id = !b.film && Number(/^f(\d+)$/.exec(b.key)?.[1]);
    return id > voted && films[id - 1]?.title === b.title ? { key: b.key, film: id, min: b.min, start: b.start } : b;
  });

  const WEEK = 7 * 1440;
  const DAY_NAMES = ["po", "út", "st", "čt", "pá", "so", "ne"];
  /* „st 23. 12. ve 20:10“ */
  function when(m) {
    const d = 24 + Math.floor(m / 1440);
    const time = clock(((m % 1440) + 1440) % 1440);
    return `${DAY_NAMES[d % 7]} ${d}. 12. ${/^(2\d|1[234]|[234]):/.test(time) ? "ve" : "v"} ${time}`;
  }

  /* Kde blok pustit, když začne ve start: živě, zpětně ze sedmi dnů, online, a co se vysílá až potom. */
  function find(block, start = block.start) {
    const place = places[block.film || block.key];
    if (!place) return null;
    const live = liveAt(block.film || block.key, start);
    const back = place.tv.filter((a) => a !== live && a[0] < start && a[0] >= start - WEEK).reverse();
    const later = place.tv.filter((a) => a !== live && a[0] > start);
    const online = place.from && start < place.from ? [] : place.online;
    return { live, back, later, online, file: Boolean(place.file) };
  }

  function note(block) {
    const f = find(block);
    if (!f) return null;
    if (f.live) return { warn: false, text: `Živě ${f.live[2]} ${clock(((f.live[0] % 1440) + 1440) % 1440)}` };
    if (f.online.length || f.back.length || f.file) return null;
    const first = f.later[0]?.[0] ?? places[block.key]?.from;
    return { warn: true, text: first ? `Do ${day(first) === day(block.start) ? clock(first % 1440) : when(first).replace(/ ve? /, " ")} není kde pustit` : "Není kde pustit" };
  }

  return { STEP, PAUSE, DAYS, PROPOSAL, film, sized, fit, toServer, fromServer, end, day, snap, clock, sorted, drop, swap, replace, firstGap, when, find, note };
})();
if (typeof module !== "undefined") module.exports = SCHEDULE;
