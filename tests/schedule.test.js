const test = require("node:test"), assert = require("node:assert");
const S = require("../schedule.js"), { FILMS } = require("../films.js");
const times = (blocks) => Object.fromEntries(blocks.map((b) => [b.key, S.clock(b.start)]));
const ok = (blocks) => {
  for (const d of [0, 1]) {
    const list = S.sorted(blocks).filter((b) => S.day(b.start) === d);
    list.forEach((b, i) => {
      assert.ok(b.start >= S.DAYS[d].from && S.end(b) <= S.DAYS[d].to, b.key + " je mimo osu");
      assert.equal(b.start % S.STEP, 0);
      if (i) assert.ok(b.start - S.end(list[i - 1]) >= S.PAUSE, `${list[i - 1].key} a ${b.key} nemají pauzu`);
    });
  }
};
const by = (key) => S.PROPOSAL.find((b) => b.key === key);

test("návrh má všude pauzu, skutečné délky a nic nepustitelného", () => {
  ok(S.PROPOSAL);
  for (const b of S.PROPOSAL) { if (b.film) assert.equal(b.min, FILMS[b.film - 1].min); assert.ok(!S.note(b)?.warn, b.key); }
  assert.equal(S.end(by("f30")) <= S.DAYS[1].free, true);
  assert.equal(S.note(by("f1")).text, "Živě ČT1 20:40");
});
test("položení do mezery nic nehne, těsné položení odsune zbytek", () => {
  const a = [S.film(1, 600), S.film(2, 800)];
  assert.deepEqual(times(S.drop(a, S.film(13, 0), 1000)), { f1: "10:00", f2: "13:20", f13: "16:40" });
  const r = S.drop(a, S.film(13, 0), 700); ok(r);
  assert.deepEqual(times(r), { f1: "10:00", f13: "11:40", f2: "13:20" });
  const t = S.drop(a, S.film(13, 0), 745); ok(t);
  assert.deepEqual(times(t), { f1: "10:00", f13: "12:25", f2: "13:45" });
});
test("přetažení za sousední film změní pořadí", () => {
  const r = S.drop([S.film(1, 600), S.film(2, 700)], S.film(1, 600), 800); ok(r);
  assert.deepEqual(r.map((b) => b.key), ["f2", "f1"]);
});
test("prohození i mezi dny a výměna ze zásobníku", () => {
  const r = S.swap(S.PROPOSAL, "f28", "f18"); ok(r);
  assert.equal(S.clock(r.find((b) => b.key === "f28").start), "18:55");
  const x = S.swap([S.film(13, 600), S.film(30, 2125)], "f13", "f30"); ok(x);
  assert.equal(S.day(x.find((b) => b.key === "f30").start), 0);
  const v = S.replace(S.PROPOSAL, "f13", S.film(2, 0)); ok(v);
  assert.ok(!v.some((b) => b.key === "f13"));
});
test("přeplněný den změnu odmítne a nic nezmění", () => {
  const before = JSON.stringify(S.PROPOSAL);
  assert.equal(S.drop(S.PROPOSAL, S.film(32, 0), 600), null);
  assert.equal(S.replace(S.PROPOSAL, "f30", S.film(32, 0))?.length, 12);
  assert.equal(JSON.stringify(S.PROPOSAL), before);
});
test("náhodné tahy nikdy neporuší pauzy", () => {
  let blocks = S.PROPOSAL, seed = 7;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 3000; i++) {
    const a = blocks[rnd(blocks.length)], b = blocks[rnd(blocks.length)];
    const next = i % 3 ? S.drop(blocks, a, rnd(2) ? 400 + rnd(1300) : 1900 + rnd(500)) : a === b ? null : S.swap(blocks, a.key, b.key);
    if (next) { ok(next); assert.equal(next.length, blocks.length); blocks = next; }
  }
});
test("první mezera a upozornění na film, který ještě nikde neběžel", () => {
  assert.equal(S.firstGap([], 100), 540);
  assert.equal(S.firstGap([S.film(1, 545)], 100), 640);
  assert.equal(S.firstGap(S.PROPOSAL, 159), null);
  assert.deepEqual(S.note(S.film(24, 600)), { warn: true, text: "Do 20:15 není kde pustit" });
  assert.equal(S.note(S.film(24, 1300)), null);
  assert.equal(S.note(S.film(14, 600)), null);
  assert.equal(S.note({ ...by("potter"), start: 1930 }).warn, true);
  const only = FILMS.filter((f) => S.airing(f.id).only).map((f) => f.id);
  assert.deepEqual(only, [6, 7, 8, 9, 10, 22, 24, 27]);
});
