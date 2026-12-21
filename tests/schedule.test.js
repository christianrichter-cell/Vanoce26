const test = require("node:test"), assert = require("node:assert");
const S = require("../schedule.js"), { FILMS } = require("../films.js"), { PLACES } = require("../kde.js");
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
  for (const b of S.PROPOSAL) { if (b.film) assert.equal(b.min, { f7: 100, f1: 85 }[b.key] || FILMS[b.film - 1].min); assert.ok(!S.note(b)?.warn, b.key); }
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
test("jen živě v televizi trvá film i s reklamami", () => {
  const honza = S.film(10, 600);
  assert.equal(honza.min, 86);
  const live = S.drop([honza, S.film(13, 1000)], honza, 1105);
  assert.deepEqual(live.map((b) => [b.key, b.start, b.min]), [["f13", 1000, 70], ["f10", 1105, 105]]);
  assert.equal(S.note(live[1]).text, "Živě Nova 18:25");
  // O pět minut později už to není živě a délka je zase skutečná.
  assert.equal(S.drop(live, live[1], 1110)[1].min, 86);
  assert.equal(S.note(S.film(10, 1110)), null);
  // Co je za živým filmem, se odsune až za konec vysílání.
  const next = S.drop([S.film(13, 1200)], honza, 1105); ok(next);
  assert.equal(S.clock(next[1].start), "20:20");
});
test("uložený program se starými délkami se srovná i s pauzami", () => {
  const old = [{ key: "f19", film: 19, min: 60, start: 600 }, { key: "x1", title: "Oběd", min: 45, start: 670 }, { key: "f23", film: 23, min: 125, start: 900 }];
  const r = S.fit(old); ok(r);
  assert.deepEqual(r.map((b) => [b.min, S.clock(b.start)]), [[99, "10:00"], [45, "11:50"], [82, "15:00"]]);
  assert.deepEqual(S.fit(r), r);
});
test("film přidaný po hlasování jde skriptu jako blok s názvem a vrátí se zpátky", () => {
  const blocks = [S.film(35, 600), S.film(1, 800), { key: "x1", title: "Oběd", min: 60, start: 1000 }];
  const sent = S.toServer(blocks);
  assert.deepEqual(sent[0], { key: "f35", title: "Pretty Woman", min: 119, start: 600 });
  assert.deepEqual(sent.slice(1), blocks.slice(1));
  assert.deepEqual(S.fromServer(sent), blocks);
  // Vlastní blok, který se jen jmenuje stejně, filmem nestane.
  assert.deepEqual(S.fromServer([{ key: "x2", title: "Pretty Woman", min: 60, start: 600 }])[0].film, undefined);
  assert.equal(S.note(S.film(35, 600)), null);
  assert.equal(S.find(S.film(35, 600)).back[0][2], "Prima");
});
test("první mezera", () => {
  assert.equal(S.firstGap([], 100), 540);
  assert.equal(S.firstGap([S.film(1, 545)], 100), 640);
  assert.equal(S.firstGap(S.PROPOSAL, 159), null);
});
test("upozorní na film, který v tu chvíli není kde pustit", () => {
  assert.deepEqual(S.note(S.film(24, 600)), { warn: true, text: "Do 20:15 není kde pustit" });
  assert.equal(S.note(S.film(24, 1300)), null);
  assert.equal(S.note(S.film(14, 600)), null);
  assert.equal(S.note({ ...by("potter"), start: 1930 }).text, "Do 9:00 není kde pustit");
  // Bez předplatného jsou jen tyhle.
  assert.deepEqual(FILMS.filter((f) => !PLACES[f.id].online.length).map((f) => f.id), [8, 16, 24, 27, 33, 34, 35]);
});
test("kde film najít: živě, zpětně nejvýš sedm dní, až potom", () => {
  const f = S.find(S.film(21, 1435));
  assert.equal(f.online.length, 3);
  assert.deepEqual(f.back.map((a) => `${a[2]} ${S.when(a[0])}`), ["ČT1 čt 24. 12. ve 22:05", "CS Film čt 24. 12. ve 12:00", "FilmBox+ One st 23. 12. ve 20:00", "CS Film út 22. 12. ve 20:00"]);
  assert.deepEqual(f.later.map((a) => a[2]), ["FilmBox+ One"]);
  assert.equal(S.find(S.film(21, 1325)).live[2], "ČT1");
  // Princezna stokrát jinak: 18. 12. ve 20:20 je 25. 12. po 20:20 už pryč, 24. 12. ještě ne.
  assert.equal(S.find(S.film(17, 600)).back.length, 2);
  assert.equal(S.find(S.film(17, 1440 + 1300)).back.length, 1);
  assert.equal(S.when(-8640 + 555), "pá 18. 12. v 9:15");
  assert.equal(S.when(2125), "pá 25. 12. v 11:25");
});
test("každý film má záznam, odkazy vedou na správné služby a časy dávají smysl", () => {
  const hosts = { Netflix: "www.netflix.com", "HBO Max": "play.hbomax.com", Oneplay: "www.oneplay.cz" };
  for (const f of FILMS) {
    const p = PLACES[f.id];
    assert.ok(p.online.length || p.tv.length || p.file, f.title);
    for (const [name, url] of p.online) { assert.equal(new URL(url).host, hosts[name]); assert.equal(new URL(url).search, ""); }
    for (const [from, to] of p.tv) assert.ok(to - from >= f.min - 8 && to - from < f.min + 70 && from >= -7 * 1440 && to < 3000, `${f.title} ${from} ${to}`);
  }
});
