// node tymy/tests/hlasy.test.js
const assert = require("assert"), start = require("./hra-pomocnik.js");
// Otázka q0, tým 0 seřazený tak, že první je kapitán.
const at = (step = "q0") => { const s = start(); s.goto(step); s.open(); const cap = s.captain(0); return { s, cap, m: [cap, ...s.members(0).filter((n) => n !== cap)] }; };
const result = (s) => { s.wait(s.state().end + 4100 - s.now()); const v = s.state(); assert.equal(v.phase, "reveal"); return v.results[0].choice; };
start.run({
  "většina, kapitán a dřívější hlas"() {
    let { s, m } = at(); s.vote(m[0], 1); s.vote(m[1], 2); s.vote(m[2], 2); assert.equal(result(s), 2);
    ({ s, m } = at()); s.vote(m[1], 1); s.vote(m[2], 2); s.vote(m[0], 3); assert.equal(result(s), 3);
    ({ s, m } = at()); s.vote(m[0], 3); s.vote(m[1], 1); assert.equal(result(s), 3);
    ({ s, m } = at()); s.vote(m[2], 2); s.wait(50); s.vote(m[1], 1); assert.equal(result(s), 2);
    ({ s, m } = at()); assert.equal(result(s), null);
  },
  "shoda se zamkne po třech sekundách a dřív ji jde zrušit"() {
    const { s, m } = at(); m.forEach((n) => s.vote(n, 1)); assert.equal(s.state(m[0]).lockAt, s.now() + 3000);
    s.wait(2999); assert.equal(s.state().teams[0].locked, false); s.vote(m[0], 2); s.wait(3000); assert.equal(s.state().teams[0].locked, false);
    s.vote(m[0], 1); s.wait(3000); assert.equal(s.state().teams[0].locked, true); assert.equal(s.vote(m[1], 0).error, "late");
  },
  "Nevím se nepočítá a samotné nezamkne"() {
    let { s, m } = at(); s.vote(m[0], 1); s.vote(m[1], 1); s.vote(m[2], -1); s.wait(3000); assert.equal(s.state().teams[0].locked, true);
    ({ s, m } = at()); m.forEach((n) => s.vote(n, -1)); s.wait(9000); assert.equal(s.state().teams[0].locked, false); s.vote(m[1], 2); assert.equal(result(s), 2);
  },
  "většinu potvrdí jen kapitán a jen tu, kterou vidí"() {
    const { s, m } = at(); assert.equal(s.send(m[0], "confirm", { choice: 1 }).error, "changed"); s.vote(m[0], 1); s.vote(m[1], 2); s.vote(m[2], 2);
    assert.equal(s.state(m[0]).lead, 2); assert.equal(s.send(m[1], "confirm", { choice: 2 }).error, "not captain"); assert.equal(s.send(m[0], "confirm", { choice: 1 }).error, "changed");
    assert.ok(s.send(m[0], "confirm", { choice: 2 }).ok); assert.equal(s.state().teams[0].locked, true); assert.equal(s.vote(m[2], 1).error, "late");
  },
  "hlasy spoluhráčů až po vlastní odpovědi, cizí nikdy"() {
    const { s, m } = at(), foreign = s.members(1)[0]; s.vote(m[0], 1); s.vote(foreign, 3);
    assert.equal(s.state(m[1]).mates, null); assert.equal(s.state(m[1]).lead, null); s.vote(m[1], -1); assert.deepEqual(s.state(m[1]).mates, { [m[0]]: 1, [m[1]]: -1 });
    const v = s.state(); assert.equal(v.mates, null); assert.deepEqual([...v.voted].sort(), [m[0], m[1], foreign].sort());
    for (const who of [undefined, m[0], foreign]) for (const k of ["correct", "fact", "results", "picks"]) assert.ok(!(k in s.state(who)), k);
  },
  "starší hlas nepřepíše novější, první zůstane zapsaný"() {
    const { s, m } = at(); s.vote(m[0], 1, { ms: 500 }); s.vote(m[0], 2, { ms: 900 }); assert.ok(s.vote(m[0], 1, { ms: 500 }).ok); assert.equal(s.state(m[0]).mine, 2);
    for (const bad of [{ choice: 4 }, { choice: "1" }, { choice: -2 }, { ms: null }, { ms: "x" }]) assert.equal(s.vote(m[1], 1, bad).error, "bad request");
    assert.equal(s.vote(m[1], 1, { step: "q1" }).error, "late"); assert.equal(s.vote(m[1], 1, { game: 5 }).error, "late");
  },
  "sólo: bez rady, první odpověď platí"() {
    const { s, m } = at("q4"); assert.equal(s.state().kind, "solo"); assert.equal(s.state().end - s.state().start, 30000);
    assert.equal(s.vote(m[0], -1).error, "bad request"); s.vote(m[0], 0); s.wait(10); s.vote(m[0], 1); assert.equal(s.state(m[0]).mine, 0); assert.equal(s.state(m[0]).mates, null); assert.equal(s.state(m[0]).lead, null);
    assert.equal(s.send(m[0], "confirm", { choice: 0 }).error, "bad request"); for (let n = 1; n <= 9; n++) s.vote(n, 0); assert.equal(s.state().phase, "reveal", "sólo nečeká 3 sekundy");
  },
  "odhalení hned po zamčení všech, jinak po limitu"() {
    let { s } = at(); for (let n = 1; n <= 9; n++) s.vote(n, 0); s.wait(2999); assert.equal(s.state().phase, "question"); s.wait(1); assert.equal(s.state().phase, "reveal");
    ({ s } = at()); s.wait(s.state().end + 4000 - s.now()); assert.equal(s.state().phase, "question"); s.wait(1); assert.equal(s.state().phase, "reveal");
  },
  "pozastavený ani uvolněný hráč tým nezdrží"() {
    const { s, m } = at(); s.vote(m[0], 1); s.vote(m[1], 1); s.host("pause", { no: m[2] }); s.wait(3000); assert.equal(s.state().teams[0].locked, true); assert.equal(s.vote(m[2], 0).error, "late");
    s.host("resume", { no: m[2] }); assert.equal(s.state().teams[0].locked, true, "zámek drží i po návratu"); assert.equal(s.state(m[2]).out, true);
    const o = s.members(1); s.vote(o[0], 0); s.vote(o[1], 0); s.host("release", { no: o[2] }); s.wait(3000); assert.equal(s.state().teams[1].locked, true);
  },
});
