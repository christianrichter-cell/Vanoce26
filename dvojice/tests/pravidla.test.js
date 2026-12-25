// node dvojice/tests/pravidla.test.js
const assert = require("assert"), start = require("./hra-pomocnik.js");
const at = (step = "q0", n) => { const s = start(n); s.goto(step); if (s.state().phase === "question") s.open(); return s; };
const split = (s) => s.state().teams.map((t) => [...t.members].sort().join()).sort().join("|");
const finish = (s) => { if (s.state().phase === "question") s.wait(s.state().end + 4100 - s.now()); const v = s.state(); assert.equal(v.phase, "reveal"); return v; };
const no = [null, null, null, null];
start.run({
  "čtyři dvojice, v sedmi hraje jeden sám"() {
    assert.equal(start(8).state().teams.map((t) => t.members.length).join(), "2,2,2,2"); assert.equal(start(7).state().teams.map((t) => t.members.length).sort().join(), "1,2,2,2");
    assert.equal(start(6).host("draw").error, "few"); assert.equal(start(8, { draw: false }).join(9).error, "full");
    const s = start(7), single = s.state().teams.findIndex((t) => t.members.length === 1); s.join(8); assert.equal(s.state(8).me.team, single);
  },
  "nové losování je vždy jiné a jména začnou znovu"() {
    const s = start(); s.send(s.members(0)[0], "teamName", { name: "Sršni" }); for (let i = 0; i < 50; i++) { const old = split(s); s.host("draw"); assert.notEqual(split(s), old); }
    assert.deepEqual(s.state().teams.map((t) => t.name), ["Modří", "Oranžoví", "Fialoví", "Zelení"]); s.host("draw", { draws: 1 }); assert.equal(s.state().draws, 51);
  },
  "jméno týmu napíše kdokoli z dvojice, platí poslední"() {
    const s = start(), [a, b] = s.members(0), c = s.members(1)[0]; s.send(a, "teamName", { name: "Vosy" }); s.send(b, "teamName", { name: "Sovy" }); assert.equal(s.state().teams[0].name, "Sovy");
    assert.equal(s.send(c, "teamName", { name: "sovy" }).error, "taken"); assert.equal(s.send(a, "teamName", { name: "x".repeat(17) }).error, "name"); s.goto("q0"); s.send(a, "teamName", { name: "Lvi" }); assert.equal(s.state().teams[0].name, "Lvi");
  },
  "kapitánské příkazy už nejsou"() { const s = at(), [a] = s.members(0); for (const q of ["confirm", "takeover"]) assert.equal(s.send(a, q, { choice: 0 }).error, "bad request"); assert.ok(!JSON.stringify(s.state(a)).includes("captain")); },
  "shoda se zamkne po 3 sekundách, dřív ji jde zrušit"() {
    const s = at(), [a, b] = s.members(0); s.vote(a, 1); s.vote(b, 1); assert.equal(s.state(a).lockAt, s.now() + 3000); s.wait(2999); assert.equal(s.state().teams[0].locked, false);
    s.vote(b, 2); s.wait(9000); assert.equal(s.state().teams[0].locked, false, "neshoda nezamkne"); s.vote(b, 1); s.wait(3000); assert.equal(s.state().teams[0].locked, true); assert.equal(s.vote(a, 0).error, "late");
  },
  "neshoda je nula, i když měl jeden pravdu"() {
    const s = at(), [a, b] = s.members(0); s.vote(a, 0); s.vote(b, 1); const v = finish(s); assert.deepEqual(v.results[0], { choice: null, points: 0, split: true }); assert.deepEqual(s.scores(), [0, 0, 0, 0]);
    assert.deepEqual(v.results[1], { choice: null, points: 0, split: false }); assert.equal(v.picks[a], 0); assert.equal(v.picks[b], 1);
  },
  "Nevím nechá rozhodnout druhého, mlčení taky"() {
    let s = at(), [a, b] = s.members(0); s.vote(a, 0); s.vote(b, -1); s.wait(3000); assert.equal(s.state().teams[0].locked, true); assert.equal(finish(s).results[0].points, 100);
    s = at(); [a, b] = s.members(0); s.vote(b, 0); s.wait(9000); assert.equal(s.state().teams[0].locked, false, "na druhého se čeká"); assert.deepEqual(finish(s).results[0], { choice: 0, points: 100, split: false });
    s = at(); s.members(0).forEach((n) => s.vote(n, -1)); s.wait(9000); assert.equal(s.state().teams[0].locked, false); assert.deepEqual(finish(s).results[0], { choice: null, points: 0, split: false });
  },
  "kdo je sám, rozhoduje sám"() {
    let s = at("q0", 7); const single = s.state().teams.findIndex((t) => t.members.length === 1); s.vote(s.members(single)[0], 0); s.wait(3000); assert.equal(s.state().teams[single].locked, true); assert.equal(finish(s).results[single].points, 100);
    s = at(); const [a, b] = s.members(0); s.vote(a, 0); s.vote(b, 1); s.host("pause", { no: b }); s.wait(3000); assert.equal(s.state().teams[0].locked, true); assert.equal(finish(s).results[0].points, 100);
  },
  "hlas parťáka až po vlastní odpovědi, cizí nikdy"() {
    const s = at(), [a, b] = s.members(0), c = s.members(1)[0]; s.vote(a, 1); s.vote(c, 3); assert.equal(s.state(b).mates, null); s.vote(b, -1); assert.deepEqual(s.state(b).mates, { [a]: 1, [b]: -1 });
    for (const who of [undefined, a, c]) for (const k of ["correct", "fact", "results", "picks"]) assert.ok(!(k in s.state(who)), k); assert.equal(s.state().mates, null);
  },
  "starší hlas nepřepíše novější"() { const s = at(), [a] = s.members(0); s.vote(a, 1, { ms: 500 }); s.vote(a, 2, { ms: 900 }); s.vote(a, 1, { ms: 500 }); assert.equal(s.state(a).mine, 2); for (const bad of [{ choice: 4 }, { choice: -2 }, { ms: "x" }]) assert.equal(s.vote(a, 1, bad).error, "bad request"); },
  "sólo 0, 50 a 100"() {
    const s = at("q4"), rows = [[0, 0], [0, 1], [1, 1], [0, null]]; assert.equal(s.state().end - s.state().start, 30000); assert.equal(s.vote(s.members(0)[0], -1).error, "bad request");
    rows.forEach((row, t) => row.forEach((c, i) => c !== null && s.vote(s.members(t)[i], c))); const v = finish(s); assert.deepEqual(v.results.map((r) => r.points), [100, 50, 0, 50]); assert.ok(v.results.every((r) => !r.split)); assert.deepEqual(s.scores(), [100, 50, 0, 50]);
  },
  "žolíka jeden navrhne a druhý potvrdí"() {
    const s = at("break1"), [a, b] = s.members(0), c = s.members(1)[0], j = (n, play) => s.send(n, "joker", { topic: 1, play }), t = (n) => s.state(n).teams[0];
    j(a, true); j(a, true); assert.equal(t(a).decided, false, "sám sobě nepotvrdí"); assert.deepEqual(t(b).plan, { no: a, play: true }); for (const n of [undefined, c]) { assert.ok(!("plan" in t(n))); assert.ok(!("joker" in t(n))); }
    j(b, false); assert.deepEqual(t(a).plan, { no: b, play: false }, "opačný návrh"); assert.equal(t(a).decided, false); j(b, true); j(a, true); assert.equal(t(a).decided, true); assert.equal(t(a).joker, 1); assert.equal(t(a).plan, null); assert.ok(!("joker" in t(c))); assert.equal(t(c).decided, true);
    j(a, false); assert.equal(t(b).joker, 1, "změna platí až po potvrzení"); j(a, true); assert.equal(t(b).plan, null, "návrat návrh zruší"); j(a, false); j(b, false); assert.equal(t(b).joker, 0); j(b, true); s.next(); assert.ok(!t(c).joker, "nepotvrzený se nezahraje"); s.goto("break2"); s.joker(0); s.next(); assert.equal(t(c).joker, 2);
    s.play([1, 1, 2, 2]); s.goto("break3"); assert.equal(s.send(a, "joker", { topic: 3, play: true }).error, "used");
  },
  "žolík bez parťáka platí hned, zdvojnásobí jen svůj okruh a nepoužitý platí v pátém"() {
    const s = at("break1"), [a, b] = s.members(0); s.host("pause", { no: b }); s.send(a, "joker", { topic: 1, play: true }); assert.equal(s.state(a).teams[0].joker, 1); s.next(); s.play([0, 0, null, null]); assert.deepEqual(s.scores(), [200, 100, 0, 0]);
    s.goto("break2"); s.next(); s.play([2, 2, null, null]); assert.deepEqual(s.scores(), [300, 200, 0, 0]); s.goto("break5"); assert.ok(s.state().teams.every((t) => t.decided)); s.next(); s.play([0, 0, null, null]); assert.deepEqual(s.scores(), [400, 400, 0, 0]);
  },
  "skóre se pošle jen v pauze po 3. okruhu a na konci"() {
    const s = start(), shown = []; s.host("trial"); let guard = 0;
    while (guard++ < 90) { for (const n of [undefined, 1]) { const v = s.state(n); if (v.teams.some((t) => "score" in t)) shown.push(v.step); if (/^(q|break[1235])/.test(v.step)) assert.ok(!/"(score|place|total_score)"/.test(JSON.stringify(v))); } if (s.state().phase === "final") break; if (s.state().phase === "question") { const c = Number(/\d+/.exec(s.state().step)?.[0] || 0) % 4; s.open(); assert.ok(!("score" in s.state(1).teams[0])); s.play([c, null, null, null]); const v = s.state(1); assert.ok(!("score" in v.teams[0]), v.step); } s.next(); }
    assert.deepEqual([...new Set(shown)], ["break4", "final"]); assert.deepEqual(s.state().teams.map((t) => t.score), [6000, 0, 0, 0]);
    const w = at("break4"); assert.deepEqual(w.state().teams.map((t) => t.score), [0, 0, 0, 0]); w.next(); assert.ok(!("score" in w.state().teams[0]));
  },
  "předčasný konec ukáže skóre, rozstřel ještě ne"() {
    let s = at(); s.play([0, null, null, null]); s.goto("break2"); s.host("end"); assert.equal(s.state().phase, "final"); assert.equal(s.state().teams[0].score, 100);
    s = at(); s.play([0, 0, 0, null]); s.goto("break2"); s.host("end"); assert.deepEqual(s.state().tied, [0, 1, 2]); assert.ok(!("score" in s.state().teams[0])); s.open(); const [a, b] = s.members(0); s.vote(a, 1); s.vote(b, 0); s.members(2).forEach((n) => s.vote(n, 1)); assert.equal(s.vote(s.members(3)[0], 1).error, "late");
    assert.deepEqual(finish(s).winners, [2], "neshoda v rozstřelu nevyhraje"); s.next(); assert.equal(s.state().phase, "final"); assert.deepEqual(s.state().winners, [2]);
    s = at(); s.play([0, 0, null, null]); s.goto("break2"); s.host("end"); s.play(no); s.next(); assert.equal(s.state().step, "r1"); s.play([0, 0, null, null]); s.next(); assert.deepEqual(s.state().winners, [0, 1]);
  },
  "neuznaná otázka a body po pauze hráče"() {
    const s = at(); s.play([0, 0, 1, null]); s.host("pause", { no: s.members(0)[0] }); assert.deepEqual(s.scores(), [100, 100, 0, 0]); s.host("void"); assert.deepEqual(s.scores(), [0, 0, 0, 0]); assert.equal(s.state().voided, true); s.next(); s.host("void", { step: "q0" }); s.play([1, null, null, null]); assert.deepEqual(s.scores(), [100, 0, 0, 0]);
  },
  "vyznamenání: přemluvit se nechal jen ten, kdo ustoupil"() {
    const s = at(), [a, b] = s.members(0), [c, d] = s.members(1); s.vote(a, 0); s.vote(b, 1); s.vote(c, 0); s.vote(d, 1); s.wait(500); s.vote(a, 1); finish(s); s.goto("break2"); s.host("end"); while (s.state().phase !== "final") { s.play(no); s.next(); }
    const { awards } = s.state(); assert.deepEqual(awards.swayed, { players: [a], count: 1 }); assert.deepEqual(awards.best, [[a], [c], [], []]);
  },
  "pořadí kroků, dvojí klepnutí a pravidla"() {
    const s = start(); s.host("rules"); assert.equal(s.state().phase, "rules"); s.host("trial"); s.play(no); s.host("draw"); assert.equal(s.state().phase, "teams"); const seen = ["teams"];
    for (let i = 0; i < 80 && s.state().phase !== "r0" && !/^r\d/.test(s.state().step); i++) { const step = s.state().step; s.host("next", { step }); s.host("next", { step }); seen.push(s.state().step); if (s.state().phase === "question") s.play(no); }
    const wanted = ["teams"]; for (let t = 0; t < 5; t++) { wanted.push("break" + (t + 1)); for (let i = 0; i < 10; i++) wanted.push("q" + (t * 10 + i)); } wanted.push("r0"); assert.deepEqual(seen, wanted);
  },
  "uvolněný hráč se vrátí z jiného telefonu a nic soukromého neunikne"() {
    const s = start(), a = s.members(1)[0]; s.host("release", { no: a }); const r = s.ask({ quiz: "join", id: s.uid(20), name: "hráč " + a }); assert.equal(r.state.me.no, a); assert.equal(s.state(a).me, null);
    const text = JSON.stringify([s.state(1), s.state()]); for (let n = 1; n <= 8; n++) assert.ok(!text.includes(s.uid(n))); assert.equal(s.ask({ quiz: "host", password: "spatne", action: "draw" }).error, "password");
  },
});
