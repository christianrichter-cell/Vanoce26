// node tymy/tests/body.test.js
const assert = require("assert"), start = require("./hra-pomocnik.js");
const at = (step, n) => { const s = start(n); s.goto(step); return s; };
// Odpovědi po hráčích: pole pro každý tým.
const each = (s, rows) => { s.open(); rows.forEach((row, team) => row.forEach((c, i) => { s.wait(10); if (c !== null) s.vote(s.members(team)[i], c); })); s.wait(s.state().end + 4100 - s.now()); return s.state(); };
start.run({
  "správně 100 bodů bez ohledu na rychlost"() {
    const s = at("q0"); s.open(); s.members(0).forEach((n) => s.vote(n, 0)); s.wait(59000); s.members(1).forEach((n) => s.vote(n, 0)); s.members(2).forEach((n) => s.vote(n, 1)); s.wait(10000);
    assert.deepEqual(s.scores(), [100, 100, 0]); assert.deepEqual(s.state().results.map((r) => r.points), [100, 100, 0]); assert.equal(s.state().correct, 0);
    s.next(); assert.deepEqual(s.scores(), [100, 100, 0]); s.play([null, 1, null]); assert.deepEqual(s.scores(), [100, 200, 0]);
  },
  "zkušební otázka je bez bodů"() { const s = start(); s.host("trial"); assert.equal(s.state().kind, "trial"); s.play([0, 0, 0]); assert.deepEqual(s.scores(), [0, 0, 0]); s.next(); assert.equal(s.state().step, "break1"); assert.deepEqual(s.scores(), [0, 0, 0]); },
  "sólo podle podílu"() {
    let s = at("q4"); each(s, [[0, 0, 0], [0, 0, 1], [0, 1, null]]); assert.deepEqual(s.scores(), [100, 67, 33]);
    s = at("q4", 6); each(s, [[0, 0], [0, 1], [1, 1]]); assert.deepEqual(s.scores(), [100, 50, 0]);
    s = at("q4"); s.host("pause", { no: s.members(0)[2] }); each(s, [[0, 0, null], [0, 0, null], [null, null, null]]); assert.deepEqual(s.scores(), [100, 67, 0]);
  },
  "žolík zdvojnásobí jen svůj okruh"() {
    const s = at("break1"); assert.ok(s.send(s.captain(0), "joker", { topic: 1, play: true }).ok); s.goto("q0"); s.play([0, 0, null]); assert.deepEqual(s.scores(), [200, 100, 0]);
    s.goto("q4"); each(s, [[0, 0, 1], [0, 0, 1], []]); assert.deepEqual(s.scores(), [334, 167, 0]); s.goto("q10"); s.play([2, 2, null]); assert.deepEqual(s.scores(), [434, 267, 0]);
  },
  "žolík jednou, v pauze, od kapitána a tajně"() {
    const s = at("break1"), cap = s.captain(0), other = s.members(0).find((n) => n !== cap), foreign = s.members(1)[0];
    assert.equal(s.send(other, "joker", { topic: 1, play: true }).error, "not captain"); assert.equal(s.send(cap, "joker", { topic: 2, play: true }).error, "late");
    s.send(cap, "joker", { topic: 1, play: true }); for (const who of [undefined, foreign]) { const t = s.state(who).teams[0]; assert.equal(t.decided, true); assert.ok(!("joker" in t)); } assert.equal(s.state(other).teams[0].joker, 1);
    s.send(cap, "joker", { topic: 1, play: false }); assert.equal(s.state(cap).teams[0].joker, 0); assert.ok(!("joker" in s.state(foreign).teams[0])); s.send(cap, "joker", { topic: 1, play: true });
    s.next(); assert.equal(s.state(foreign).teams[0].joker, 1); assert.ok(!("joker" in s.state().teams[1])); assert.equal(s.send(cap, "joker", { topic: 1, play: false }).error, "late");
    s.goto("break2"); assert.equal(s.state().teams[0].decided, true); assert.equal(s.send(s.captain(0), "joker", { topic: 2, play: true }).error, "used");
  },
  "nepoužitý žolík platí v pátém okruhu, při dřívějším konci propadne"() {
    let s = at("break5"); assert.ok(s.state().teams.every((t) => t.decided)); s.next(); assert.ok(s.state().teams.every((t) => t.joker === 5)); s.play([0, null, null]); assert.deepEqual(s.scores(), [200, 0, 0]);
    s = at("q0"); s.play([0, null, null]); s.goto("break3"); s.host("end"); assert.equal(s.state().phase, "final"); assert.deepEqual(s.scores(), [100, 0, 0]); assert.deepEqual(s.state().winners, [0]);
  },
  "hotové body nezmění pauza ani nový kapitán"() {
    const s = at("q0"), cap = s.captain(0), m = [cap, ...s.members(0).filter((n) => n !== cap)]; s.open(); s.vote(m[0], 0); s.vote(m[1], 1); s.wait(70000); assert.deepEqual(s.scores(), [100, 0, 0]);
    s.send(m[1], "takeover"); assert.deepEqual(s.scores(), [100, 0, 0]); s.host("pause", { no: m[0] }); assert.deepEqual(s.scores(), [100, 0, 0]); s.next(); assert.deepEqual(s.scores(), [100, 0, 0]);
  },
  "neuznaná otázka"() {
    const s = at("q0"); s.open(); s.host("void"); s.play([0, 0, 1]); assert.deepEqual(s.scores(), [100, 100, 0], "během otázky ne"); s.host("void"); assert.deepEqual(s.scores(), [0, 0, 0]); assert.equal(s.state().voided, true); s.host("void"); assert.deepEqual(s.scores(), [0, 0, 0]);
    s.next(); s.host("void", { step: "q0" }); s.play([1, 1, 1]); s.host("void", { step: "q0" }); assert.deepEqual(s.scores(), [100, 100, 100]);
  },
  "pořadí kroků a dvojí klepnutí"() {
    const s = start(), seen = [s.state().step]; for (let i = 0; i < 80 && s.state().phase !== "final"; i++) { const step = s.state().step; s.host("next", { step }); s.host("next", { step }); seen.push(s.state().step); if (s.state().phase === "question") { s.next(); assert.equal(s.state().step, seen.at(-1)); s.play([Number(/\d+/.exec(seen.at(-1))?.[0]) % 4, null, null]); } }
    const wanted = ["teams"]; for (let t = 0; t < 5; t++) { wanted.push("break" + (t + 1)); for (let i = 0; i < 10; i++) wanted.push("q" + (t * 10 + i)); } wanted.push("final"); assert.deepEqual(seen, wanted);
    assert.deepEqual(s.scores(), [6000, 0, 0]);
  },
  "ukončit jde jen v pauze po odehraném okruhu"() { const s = at("break1"); s.host("end"); assert.equal(s.state().step, "break1"); s.next(); s.host("end"); assert.equal(s.state().step, "q0"); },
  "rozstřel: hrají jen remizující, rozhodne dřívější správný zámek"() {
    const s = at("q0"); s.play([0, 0, null]); s.goto("break2"); s.host("end"); assert.equal(s.state().step, "r0"); assert.equal(s.state().kind, "playoff"); assert.deepEqual(s.state().tied, [0, 1]); s.open();
    assert.equal(s.vote(s.members(2)[0], 1).error, "late"); s.members(1).forEach((n) => s.vote(n, 1)); s.wait(1000); s.members(0).forEach((n) => s.vote(n, 1)); s.wait(3000);
    assert.equal(s.state().phase, "reveal"); assert.deepEqual(s.state().winners, [1]); s.next(); assert.equal(s.state().step, "final"); assert.deepEqual(s.state().winners, [1]); assert.deepEqual(s.scores(), [100, 100, 0]);
  },
  "rozstřel: špatně i neuznaně vede dál, pak se vítězství dělí"() {
    const s = at("q0"); s.play([0, 0, null]); s.goto("break2"); s.host("end"); s.play([1, 0, null]); assert.deepEqual(s.state().winners, [0]); s.host("void"); assert.deepEqual(s.state().winners, []);
    s.next(); assert.equal(s.state().step, "r1"); s.play([0, 0, null]); s.next(); assert.equal(s.state().step, "final"); assert.deepEqual(s.state().winners, [0, 1]);
  },
  "vyznamenání podle prvního hlasu"() {
    const s = start(); s.host("trial"); s.play([0, 0, 0]); s.goto("q0"); const [a, b, c] = s.members(0); s.open(); s.vote(a, 0); s.vote(b, 1); s.vote(c, 1); s.wait(70000);
    s.goto("q1"); s.open(); s.vote(b, 1); s.vote(c, 1); s.vote(a, 0); s.wait(500); s.vote(a, 1); s.wait(70000); s.goto("q2"); s.play([2, null, null]); s.host("void"); s.goto("break2"); s.host("end");
    const { awards } = s.state(); assert.deepEqual([...awards.best[0]].sort(), [a, b, c].sort(), "každý jednou"); assert.deepEqual(awards.best[1], []); assert.deepEqual(awards.overruled, { players: [a], count: 1 });
  },
});
