// node tymy/tests/tymy.test.js
const assert = require("assert"), start = require("./hra-pomocnik.js");
const split = (s) => s.state().teams.map((t) => [...t.members].sort().join()).sort().join("|");
start.run({
  "velikosti týmů a hranice počtu hráčů"() {
    for (const [n, sizes] of [[6, "2,2,2"], [7, "3,2,2"], [8, "3,3,2"], [9, "3,3,3"]]) assert.equal(start(n).state().teams.map((t) => t.members.length).sort().reverse().join(), sizes);
    assert.equal(start(5).host("draw").error, "few");
    const s = start(9, { draw: false }); assert.equal(s.join(10).error, "full"); assert.equal(s.state().phase, "signup");
  },
  "nové losování je vždy jiné, jména i kapitáni od začátku"() {
    const s = start(6); s.send(s.captain(0), "teamName", { name: "Sršni" }); assert.equal(s.state().teams[0].name, "Sršni");
    for (let i = 0; i < 50; i++) { const old = split(s); s.host("draw"); assert.notEqual(split(s), old); }
    const v = s.state(); assert.equal(v.draws, 51); assert.deepEqual(v.teams.map((t) => t.name), ["Modří", "Oranžoví", "Fialoví"]);
    v.teams.forEach((t) => assert.ok(t.members.includes(t.captain)));
  },
  "dvojí klepnutí na losování losuje jednou"() {
    const s = start(); s.host("draw", { draws: 1 }); const v = split(s); s.host("draw", { draws: 1 }); assert.equal(s.state().draws, 2); assert.equal(split(s), v);
  },
  "losovat jde do začátku prvního okruhu"() {
    const s = start(); s.host("trial"); s.host("draw"); assert.equal(s.state().draws, 1, "ne během otázky");
    s.play([0, 0, 0]); s.host("draw"); assert.equal(s.state().draws, 2); assert.equal(s.state().phase, "teams");
    s.next(); assert.equal(s.state().step, "break1"); s.send(s.captain(0), "joker", { topic: 1, play: true }); s.host("draw"); assert.equal(s.state().phase, "teams");
    s.next(); assert.ok(s.state().teams.every((t) => !t.decided)); s.next(); assert.equal(s.state().step, "q0"); s.host("draw"); assert.equal(s.state().draws, 3);
  },
  "pravidla jdou ukázat jen před prvním okruhem a nic nezmění"() {
    const early = start(9, { draw: false }); assert.equal(early.host("rules").error, "late"); assert.equal(early.state().phase, "signup");
    const s = start(), before = split(s); s.host("rules"); assert.equal(s.state().phase, "rules"); assert.equal(split(s), before);
    s.host("trial"); assert.equal(s.state().kind, "trial"); s.play([0, 0, 0]); s.next(); assert.equal(s.state().step, "break1");
    s.send(s.captain(0), "joker", { topic: 1, play: true }); s.host("rules"); s.next(); assert.equal(s.state().step, "break1"); assert.ok(s.state().teams[0].decided);
    s.host("rules"); s.host("draw"); assert.equal(s.state().phase, "teams"); s.goto("q0"); s.host("rules"); assert.equal(s.state().step, "q0");
  },
  "kapitán, jméno týmu a převzetí"() {
    const s = start(), [a, b, c] = s.members(0), cap = s.captain(0), other = [a, b, c].find((n) => n !== cap), foreign = s.members(1)[0];
    assert.equal(s.send(other, "teamName", { name: "Vosy" }).error, "not captain"); assert.equal(s.send(cap, "teamName", { name: "x".repeat(17) }).error, "name");
    assert.equal(s.send(cap, "teamName", { name: "modří" }).ok, true); assert.equal(s.send(cap, "teamName", { name: "FIALOVÍ" }).error, "taken");
    s.send(foreign, "takeover"); assert.equal(s.captain(0), cap); s.send(other, "takeover"); assert.equal(s.captain(0), other); assert.ok(s.state(other).me.captain); assert.ok(!s.state(cap).me.captain);
  },
  "kapitán se střídá po okruhu a přeskočí pozastaveného"() {
    const s = start(); s.goto("break1"); const seen = [s.captain(0)]; s.goto("break2"); seen.push(s.captain(0));
    const third = s.members(0).find((n) => !seen.includes(n)); s.host("pause", { no: third }); s.goto("break3"); assert.equal(s.captain(0), seen[0]);
    s.host("resume", { no: third }); s.goto("break4"); assert.equal(s.captain(0), seen[1]); s.goto("break5"); assert.equal(s.captain(0), third);
  },
  "opozdilec jde do nejmenšího týmu"() {
    const s = start(7), v = s.state(); assert.ok(s.join(8).ok); const team = s.state(8).me.team; assert.equal(v.teams[team].members.length, 2); assert.equal(team, v.teams.findIndex((t) => t.members.length === 2));
  },
  "uvolněný hráč se vrátí z jiného telefonu"() {
    const s = start(); const cap = s.captain(1); assert.equal(s.join(20, "Hráč " + cap).error, "taken"); s.host("release", { no: cap }); assert.equal(s.state(cap).me, null);
    const r = s.ask({ quiz: "join", id: s.uid(20), name: "hráč " + cap }); assert.ok(r.ok); assert.equal(r.state.me.no, cap); assert.equal(r.state.me.team, 1); assert.ok(r.state.me.captain); assert.equal(s.state(cap).me, null); assert.equal(s.state().players.length, 9);
    s.goto("q0"); s.open(); assert.equal(s.vote(cap, 0).error, "late");
  },
  "před losováním vedoucí hráče odebere, jméno jde změnit"() {
    const s = start(9, { draw: false }); s.host("release", { no: 3 }); assert.equal(s.state().players.length, 8); s.join(2, "Nový"); assert.equal(s.state(2).me.name, "Nový"); assert.equal(s.state().players.length, 8);
    for (const bad of ["", "   ", "x".repeat(13), null]) assert.equal(s.join(5, bad === null ? undefined : bad || " ").error, bad === null ? undefined : "name");
  },
  "číslo telefonu ani heslo neuniknou"() {
    const s = start(), text = JSON.stringify([s.state(1), s.state()]); for (let n = 1; n <= 9; n++) assert.ok(!text.includes(s.uid(n)));
    assert.equal(s.ask({ quiz: "host", password: "spatne", action: "draw" }).error, "password"); assert.equal(s.ask({ quiz: "vote", id: "x" }).error, "bad request");
  },
});
