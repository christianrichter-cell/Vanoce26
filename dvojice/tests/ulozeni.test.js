// node dvojice/tests/ulozeni.test.js
const assert = require("assert"), start = require("./hra-pomocnik.js");
start.run({
  "celá nejdelší hra se vejde do limitů Googlu"() {
    const s = start(8, { draw: false }); for (let n = 1; n <= 8; n++) assert.ok(s.join(n, "ěščřžýáíéů" + String(n).padStart(2, "0")).ok); s.host("draw"); for (const t of [0, 1, 2, 3]) s.send(s.members(t)[0], "teamName", { name: "Žluťoučcí koníč" + t });
    s.host("trial"); let guard = 0;
    while (s.state().phase !== "final" && guard++ < 90) {
      if (s.state().phase === "question") { s.open(); const c = s.state().kind === "playoff" ? 0 : Number(/\d+/.exec(s.state().step)?.[0] || 0) % 4;
        for (let round = 0; round < 3; round++) { s.wait(20000 / 3 | 0); for (let n = 1; n <= 8; n++) s.vote(n, round < 2 && s.state().kind !== "solo" ? (c + round + 1) % 4 : c); }
        s.wait(3000); assert.equal(s.state().phase, "reveal"); }
      s.next();
    }
    assert.equal(s.state().phase, "final"); assert.deepEqual(s.state().winners, [0, 1, 2, 3]); const { read, write, biggest, cached } = s.g.used; console.log("     čtení", read, "zápisy", write, "největší", biggest, "mezipaměť", cached);
    assert.ok(biggest < 9000); assert.ok(cached < 100000); assert.ok(read + write < 10000);
  },
  "vyprázdněná mezipaměť nic neztratí"() {
    const s = start(); s.goto("q12", [1, 2, null, null]); s.open(); s.vote(1, 2); const before = s.state(1); for (const k of Object.keys(s.g.cache)) delete s.g.cache[k]; assert.deepEqual(s.state(1), before);
    for (const k of Object.keys(s.g.cache)) delete s.g.cache[k]; s.vote(2, 2); assert.equal(s.state(1).mine, 2); assert.ok(s.state().voted.length === 2);
  },
  "dotazy na stav vlastnosti nečtou"() { const s = start(), before = s.g.used.read; for (let i = 0; i < 1000; i++) s.state(1); assert.equal(s.g.used.read, before); },
  "nová hra smaže všechno"() { const s = start(); s.goto("q11", [1, 1, 1, 1]); s.host("reset"); const v = s.state(); assert.equal(v.phase, "signup"); assert.equal(v.players.length, 0); for (const k of Object.keys(s.g.cache)) delete s.g.cache[k]; assert.equal(s.state().players.length, 0); assert.ok(!JSON.stringify(s.g.properties).includes("Hráč")); for (const [k, x] of Object.entries(s.g.properties)) if (k !== "zaklad") assert.equal(x, "{}", k); },
});
