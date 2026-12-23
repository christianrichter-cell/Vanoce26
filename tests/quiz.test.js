// node tests/quiz.test.js
const assert = require("assert"), load = require("./fake-google.js");
const real = Date.now; let t = 1e12; Date.now = () => t;
const uid = (name) => Buffer.from(name).toString("hex").padEnd(16, "0").slice(0, 16);
const start = () => {
  const g = load();
  const ask = (m) => JSON.parse(g.doPost({ postData: { contents: JSON.stringify(m) } }).text);
  const s = { ask, state: (name) => ask({ quiz: "state", id: name && uid(name) }).state, join: (name, id) => ask({ quiz: "join", name, id: id || uid(name) }),
    host: (action, q, game) => { const v = s.state(); return ask({ quiz: "host", password: "tajneheslo", action, q: q ?? v.q, game: game ?? v.game }); },
    answer: (name, choice, ms, q) => { const v = s.state(); return ask({ quiz: "answer", id: uid(name), choice, ms, q: q ?? v.q, game: v.game }); } };
  t += 1000; s.host("reset"); return s;
};
const tests = {
  "body podle rychlosti a odhalení, když odpoví všichni"() {
    const s = start(); s.join("Chris"); s.join("Káťa"); s.host("next");
    let v = s.state(); assert.equal(v.phase, "question"); assert.equal(v.start - t, 10000); assert.equal(v.end - v.start, 20000);
    t = v.start + 5000; assert.ok(s.answer("Chris", 0, 0).ok); assert.equal(s.state().phase, "question");
    s.answer("Káťa", 0, 10000); v = s.state("Káťa");
    assert.equal(v.phase, "reveal"); assert.equal(v.correct, 0); assert.equal(v.mine, 0);
    assert.deepEqual(v.players.map((p) => [p.name, p.score, p.gain]), [["Chris", 1000, 1000], ["Káťa", 750, 750]]);
    assert.deepEqual(v.counts, [2, 0, 0, 0]);
    s.host("next"); assert.equal(s.state().start - t, 6000); assert.equal(s.state().players[0].score, 1000);
  },
  "správnou odpověď neprozradí předem"() {
    const s = start(); s.join("Chris"); s.join("Káťa"); s.host("next"); t = s.state().start + 100; s.answer("Chris", 0, 100);
    const v = s.state("Chris"); for (const k of ["correct", "fact", "counts"]) assert.ok(!(k in v), k);
    assert.deepEqual(v.players[0], { name: "Chris", score: 0, answered: true, gain: 0 });
  },
  "první odpověď platí, pozdní ne, nesmysly ne"() {
    const s = start(); s.join("Chris"); s.join("Káťa"); s.host("next"); const { start: b, end } = s.state(); t = b + 100;
    s.answer("Chris", 1, 100); assert.ok(s.answer("Chris", 0, 50).ok); assert.equal(s.state("Chris").mine, 1);
    for (const [c, ms] of [[4, 1], ["0", 1], [0, null], [0, "x"]]) assert.equal(s.answer("Káťa", c, ms).error, "bad request");
    t = end + 3900; assert.equal(s.state().phase, "question"); assert.ok(s.answer("Káťa", 0, 99999).ok);
    assert.equal(s.state().players[1].score, 500);
    s.host("next"); t = s.state().end + 4001; assert.equal(s.state().phase, "reveal"); assert.equal(s.answer("Chris", 1, 5).error, "late");
  },
  "dvojí klepnutí na Další nepřeskočí"() {
    const s = start(); s.join("Chris"); const g = s.state().game; s.host("next", -1, g); s.host("next", -1, g); assert.equal(s.state().q, 0);
    s.host("next", 0, g); assert.equal(s.state().q, 0, "během otázky se neposouvá");
    s.host("next", 0, g - 1); t = s.state().end + 5000; s.host("next", 0, g); s.host("next", 0, g); assert.equal(s.state().q, 1);
  },
  "kdo přijde během otázky, nezdrží ji ani nevrátí odhalení"() {
    const s = start(); s.join("Chris"); s.host("next"); t = s.state().start + 100; s.join("Barča"); s.answer("Chris", 0, 100);
    assert.equal(s.state().phase, "reveal"); s.join("Matouš"); assert.equal(s.state().phase, "reveal");
  },
  "heslo, jména a limit 11 hráčů"() {
    const s = start(); assert.equal(s.ask({ quiz: "host", password: "x", action: "next" }).error, "password");
    assert.equal(s.ask({ quiz: "blb", id: uid("a") }).error, "bad request"); assert.equal(s.ask({ quiz: "join", name: "Ona", id: "constructor" }).error, "bad request");
    for (const bad of ["", "   ", "\u200b", "třináct znaků", null]) assert.equal(s.join(bad, uid("a")).error, "name", String(bad));
    assert.ok(s.join("  Strýc   Karel ", uid("a")).ok); assert.equal(s.join("strýc karel", uid("b")).error, "taken");
    s.join("Karel", uid("a")); assert.deepEqual(s.state().players.map((p) => p.name), ["Karel"]);
    assert.equal(s.ask({ quiz: "state", id: uid("a") }).state.me, "Karel"); assert.equal(s.state().me, null);
    for (let i = 2; i <= 11; i++) { t++; assert.ok(s.join("H " + i).ok); }
    assert.equal(s.join("Navíc").error, "full"); assert.ok(s.join("Karlík", uid("a")).ok); assert.equal(s.state().players.length, 11);
    assert.ok(!JSON.stringify(s.state("H 2")).includes(uid("a")), "čísla telefonů se neposílají");
  },
  "přejmenování uprostřed hry nechá body"() {
    const s = start(); s.join("Chris"); s.host("next"); t = s.state().start + 10; s.answer("Chris", 0, 0); s.join("Kryštof", uid("Chris"));
    assert.deepEqual(s.state().players.map((p) => [p.name, p.score]), [["Kryštof", 1000]]);
  },
  "celá hra do konce, pak nová"() {
    const s = start(); const all = Array.from({ length: 11 }, (_, i) => "Hráč číslo " + "ABCDEFGHIJK"[i]); all.forEach((n, i) => { t++; s.join(n, i.toString(16).padStart(16, "0")); });
    for (let q = 0; q < 20; q++) { s.host("next"); assert.equal(s.state().q, q); t = s.state().start + 9000; { const v = s.state(); all.forEach((n, i) => s.ask({ quiz: "answer", id: i.toString(16).padStart(16, "0"), game: v.game, q, choice: i % 2 ? q % 4 : 3 - q % 4, ms: 9000 + i })); } assert.equal(s.state().phase, "reveal"); }
    s.host("next"); const v = s.state(); assert.equal(v.phase, "final"); assert.equal(v.players[1].score, 20 * 770); s.host("next"); assert.equal(s.state().q, 20);
    s.host("reset"); assert.equal(s.state().phase, "lobby"); assert.equal(s.state().players.length, 0); assert.notEqual(s.state().game, v.game);
  },
  "skutečné otázky jdou rozbalit"() {
    const g = load("tajneheslo", { real: true }); g.doPost({ postData: { contents: '{"quiz":"join","name":"Chris","id":"0000000000000001"}' } });
    const v = JSON.parse(g.doPost({ postData: { contents: '{"quiz":"state"}' } }).text).state; assert.ok(v.total === 25 || v.total === 20);
  },
};
let bad = 0;
for (const [name, run] of Object.entries(tests)) try { run(); console.log("ok", name); } catch (e) { bad++; console.log("CHYBA", name, e.stack.split("\n").slice(0, 9).join("\n")); }
Date.now = real; process.exit(bad ? 1 : 0);
