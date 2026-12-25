"use strict";
/* Společné pro telefon i televizi: dotazy na stav hry, srovnané hodiny a řetěz žárovek jako časomíra.
   Prohlížeč v televizi bývá starší, proto je tu jednodušší zápis. */
const QUIZ = (() => {
  let offset = 0, bestTrip = Infinity, last = null, listener = null, params = () => ({}), timer = 0, fails = 0, running = false;
  const statusEl = document.getElementById("status");

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    Object.keys(props || {}).forEach((key) => {
      const value = props[key];
      if (key === "onclick" || key === "onsubmit") node[key] = value;
      else if (value !== null && value !== undefined && value !== false) node.setAttribute(key, value === true ? "" : value);
    });
    children.forEach((child) => { if (child !== null && child !== undefined && child !== false) node.append(child); });
    return node;
  }

  async function ask(message) {
    const abort = new AbortController();
    const stop = setTimeout(() => abort.abort(), 10000);
    const sent = Date.now();
    try {
      const response = await fetch(CONFIG.ENDPOINT, { method: "POST", signal: abort.signal, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(message) });
      const result = await response.json();
      const trip = Date.now() - sent;
      if (result.state) {
        // Nejpřesnější je nejrychlejší odpověď: čas serveru patří zhruba doprostřed cesty.
        if (trip < bestTrip) { bestTrip = trip; offset = result.state.now - (sent + trip / 2); }
        accept(result.state);
      }
      return result;
    } finally { clearTimeout(stop); }
  }

  // Odpovědi se můžou předběhnout, starší stav nesmí přepsat novější.
  function accept(state) {
    if (last && (state.rev < last.rev || (state.rev === last.rev && state.now < last.now))) return;
    last = state;
    if (listener) listener(state);
  }

  async function poll() {
    clearTimeout(timer);
    if (running || document.hidden) return;
    running = true;
    try {
      const result = await ask(Object.assign({ quiz: "state" }, params()));
      if (!result.state) throw new Error(result.error);
      fails = 0;
      statusEl.textContent = "";
    } catch (error) {
      fails++;
      if (fails > 1) statusEl.textContent = "Spojení vypadlo, zkouším to znovu.";
    }
    running = false;
    timer = setTimeout(poll, fails ? 2000 : 1200);
  }

  async function stayAwake() {
    try { await navigator.wakeLock.request("screen"); } catch (error) { /* starší prohlížeč to neumí */ }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { poll(); stayAwake(); } });

  function bulbs() {
    const NS = "http://www.w3.org/2000/svg", box = el("div", { class: "timer", role: "timer" }), svg = document.createElementNS(NS, "svg");
    const add = (tag, attrs) => { const n = document.createElementNS(NS, tag); Object.keys(attrs).forEach((k) => n.setAttribute(k, attrs[k])); svg.append(n); return n; };
    svg.setAttribute("viewBox", "0 0 400 26");
    svg.setAttribute("aria-hidden", "true");
    const sag = (x) => 5 + 7 * Math.sin(((x % 100) / 100) * Math.PI);
    let line = "";
    for (let x = 0; x <= 400; x += 5) line += (x ? "L" : "M") + x + " " + sag(x).toFixed(1);
    add("path", { d: line, class: "wire" });
    const lamps = Array.from({ length: 20 }, (_, i) => { const x = 10 + i * 20; return add("circle", { cx: x, cy: sag(x) + 6, r: 5, class: "lamp" }); });
    box.append(svg);
    box.update = (part) => {
      const lit = Math.ceil(part * lamps.length);
      lamps.forEach((lamp, i) => lamp.setAttribute("class", "lamp" + (i < lit ? " on k" + (i % 3) : "") + (lit <= 5 ? " hurry" : "")));
    };
    return box;
  }

  /** Pravidla před hrou, stejná na televizi i v telefonu. */
  function rules() {
    return el("ul", { class: "rulebook" }, ...[
      ["5 okruhů po 10 otázkách", "Na odpověď máte 60 sekund. Správná má 100 bodů, za rychlost nic navíc není."],
      ["Hlasuje každý na svém telefonu", "Hlas parťáka uvidíš, až odpovíš nebo dáš Nevím. Pak se potichu poraďte."],
      ["Musíte se shodnout", "Shoda se za 3 sekundy zamkne. Když má na konci každý jinou odpověď, je to 0 bodů."],
      ["Pátá otázka okruhu je sólo", "Máte 30 sekund a neradíte se. Za každého, kdo odpoví správně, je 50 bodů."],
      ["Žolík je jeden za hru", "Zdvojnásobí body z celého okruhu. Jeden ho předem navrhne, druhý potvrdí. Nepoužitý platí v posledním."],
      ["Skóre je tajné", "Kdo vede, uvidíte jen po 3. okruhu a pak až při vyhlášení vítězů."],
    ].map(([title, text]) => el("li", {}, el("b", {}, title), text)));
  }

  return {
    el, ask, poll, bulbs, stayAwake, rules,
    now: () => Date.now() + offset,
    start(getParams, onState) { params = getParams; listener = onState; poll(); stayAwake(); },
    say(text) { statusEl.textContent = text; },
    /** Pořadí týmů, team je číslo týmu 0–3. Bez skóre zůstanou, jak jsou. */
    scored: (teams) => teams.length > 0 && teams[0].score !== undefined,
    ranked(teams) {
      const sorted = teams.map((t, team) => Object.assign({ team }, t)).sort((a, b) => (b.score || 0) - (a.score || 0));
      return sorted.map((t) => Object.assign({ place: 1 + sorted.filter((other) => other.score > t.score).length }, t));
    },
    list(names) { return names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " a " + names[names.length - 1]; },
    points: (n) => n.toLocaleString("cs-CZ") + (n === 1 ? " bod" : n >= 2 && n <= 4 ? " body" : " bodů"),
    LETTERS: ["A", "B", "C", "D"],
    DRAW_MS: 8000, // jak dlouho trvá losování na televizi, telefony do té doby tým neprozradí
  };
})();
