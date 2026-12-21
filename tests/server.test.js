const test = require("node:test"), assert = require("node:assert");
const load = require("./fake-google.js");
const { VOTE_FILMS: FILMS } = require("../films.js"), { CONFIG } = require("../config.js");
const now = new Date("2026-12-20T12:00:00+01:00");
const plain = (x) => JSON.parse(JSON.stringify(x));

test("stránka a skript mají stejné filmy, jména i uzávěrku", () => {
  const g = load();
  assert.deepEqual(plain(g.FILMS), FILMS.map((f) => f.title));
  assert.deepEqual(plain(g.PEOPLE), CONFIG.PEOPLE);
  assert.equal(g.DEADLINE, CONFIG.DEADLINE);
  assert.deepEqual(FILMS.map((f) => f.id), FILMS.map((_, i) => i + 1));
  assert.equal(FILMS.length, 34);
  assert.equal(new Set(FILMS.map((f) => f.poster)).size, 34);
});
test("hlas se uloží a pozdější částečný hlas nesmaže starší", () => {
  const g = load();
  assert.equal(g.save_({ name: "Káťa", votes: { 1: 2, 21: -1 } }, now).ok, true);
  g.save_({ name: "Káťa", votes: { 1: 1 } }, now);
  assert.equal(g.sheets["Hlasy"].cells[1][2], "Klidně");
  assert.equal(g.sheets["Hlasy"].cells[21][2], "Radši ne");
  assert.equal(g.sheets["Kdo hlasoval"].cells[2][1], 2);
});
test("pořadí sčítá body 2, 1, -1", () => {
  const g = load();
  g.save_({ name: "Chris", votes: { 21: 2, 24: 2, 1: -1 } }, now);
  g.save_({ name: "Barča", votes: { 21: 2, 24: 1 } }, now);
  const r = g.sheets["Pořadí"].cells;
  assert.deepEqual(r[1], ["Pelíšky", 4, "Chris, Barča", "", "", ""]);
  assert.deepEqual(r[2], ["Sám doma", 3, "Chris", "Barča", "", ""]);
  assert.deepEqual(r[34], ["Tři oříšky pro Popelku", -1, "", "", "", "Chris"]);
});
test("je mi to jedno je hlas za 0 bodů a liší se od chybějícího hlasu", () => {
  const g = load();
  g.save_({ name: "Matouš", votes: { 31: 0 } }, now);
  assert.equal(g.sheets["Hlasy"].cells[31][5], "Je mi to jedno");
  assert.equal(g.sheets["Hlasy"].cells[30][5], "");
  assert.deepEqual(g.sheets["Pořadí"].cells.find((r) => r[0] === "Klaus"), ["Klaus", 0, "", "", "Matouš", ""]);
  assert.equal(g.sheets["Kdo hlasoval"].cells[5][1], 1);
});
test("odmítne cizí jméno, neznámý film, jiný hlas a vzorec", () => {
  const g = load();
  for (const bad of [null, {}, { name: "Pepa", votes: { 1: 2 } }, { name: "Chris", votes: { 35: 2 } }, { name: "Chris", votes: { 1: 5 } }, { name: "Chris", votes: { 1: "=A1" } }, { name: "Chris", votes: { __proto__x: 2 } }])
    assert.equal(g.save_(bad, now).ok, false);
  assert.equal(g.sheets["Hlasy"], undefined);
  assert.equal(JSON.parse(g.doPost({ postData: { contents: "{" } }).text).ok, false);
});
test("po uzávěrce nic neuloží", () => {
  assert.deepEqual(plain(load().save_({ name: "Chris", votes: { 1: 2 } }, new Date("2026-12-23T12:00:00+01:00"))), { ok: false, error: "closed" });
  assert.equal(load().save_({ name: "Chris", votes: { 1: 2 } }, new Date("2026-12-23T11:59:59+01:00")).ok, true);
});
test("načtení podle jména vrátí jen hlasy toho jména, i po uzávěrce", () => {
  const g = load();
  const ask = (m) => JSON.parse(g.doPost({ postData: { contents: JSON.stringify(m) } }).text);
  g.save_({ name: "Chris", votes: { 1: 2, 2: 0, 3: -1, 4: 1 } }, now);
  g.save_({ name: "Káťa", votes: { 1: -1 } }, now);
  assert.deepEqual(ask({ name: "Chris", load: true }), { ok: true, votes: { 1: 2, 2: 0, 3: -1, 4: 1 } });
  assert.deepEqual(ask({ name: "Barča", load: true }), { ok: true, votes: {} });
  assert.equal(ask({ name: "Pepa", load: true }).ok, false);
  assert.equal(ask({ load: true }).ok, false);
});
test("čtení přes web bez jména neprozradí žádné hlasy", () => {
  const g = load();
  g.save_({ name: "Chris", votes: { 1: 2 } }, now);
  assert.equal(g.doGet({}).text, '{"ok":true}');
  assert.equal(g.doPost({ postData: { contents: JSON.stringify({ name: "Chris", votes: {} }) } }).text, '{"ok":true}');
});
const asker = (g) => (m) => JSON.parse(g.doPost({ postData: { contents: JSON.stringify(m) } }).text);
const blocks = [{ key: "f21", film: 21, min: 116, start: 1435 }, { key: "x1", title: "Večeře", min: 60, start: 1060 }];
const password = "tajneheslo";
test("program uloží jen správné heslo a číst ho může každý", () => {
  const g = load(), ask = asker(g);
  assert.deepEqual(ask({ program: true }), { ok: true, program: null });
  assert.equal(ask({ saveProgram: { blocks }, rev: 0 }).error, "password");
  assert.equal(ask({ saveProgram: { blocks }, rev: 0, password: "jineheslo" }).error, "password");
  assert.deepEqual(ask({ program: true }).program, null);
  assert.deepEqual(ask({ saveProgram: { blocks }, rev: 0, password }), { ok: true, rev: 1 });
  assert.deepEqual(ask({ program: true }), { ok: true, program: { rev: 1, blocks: [blocks[1], blocks[0]] } });
  assert.deepEqual(g.sheets["Program"].cells[1], ["24. prosince", "17:40", "18:40", "Večeře"]);
  assert.deepEqual(g.sheets["Program"].cells[2], ["24. prosince", "23:55", "1:51", "Pelíšky"]);
});
test("bez hesla ve skriptu je úprava vypnutá", () => {
  for (const weak of ["", "abc"]) {
    const ask = asker(load(weak));
    assert.equal(ask({ editor: true, password: weak }).error, "locked");
    assert.equal(ask({ saveProgram: { blocks }, rev: 0, password: weak }).error, "locked");
  }
  assert.match(require("fs").readFileSync(__dirname + "/../apps-script/Code.gs", "utf8"), /^const PASSWORD = "";$/m);
});
test("hlasy všech vidí jen editor s heslem", () => {
  const g = load(), ask = asker(g);
  g.save_({ name: "Chris", votes: { 1: 2, 2: 0 } }, now);
  assert.equal(ask({ editor: true }).votes, undefined);
  const r = ask({ editor: true, password });
  assert.deepEqual(r.votes["Chris"], { 1: 2, 2: 0 });
  assert.deepEqual(r.votes["Barča"], {});
  assert.ok(!JSON.stringify(ask({ program: true })).includes("Chris"));
});
test("starší verze nepřepíše novější", () => {
  const ask = asker(load());
  ask({ saveProgram: { blocks }, rev: 0, password });
  const r = ask({ saveProgram: { blocks: [] }, rev: 0, password });
  assert.equal(r.error, "conflict");
  assert.equal(r.program.blocks.length, 2);
  assert.equal(ask({ saveProgram: { blocks: [blocks[0]] }, rev: 1, password }).rev, 2);
  assert.equal(ask({ program: true }).program.blocks.length, 1);
});
test("program odmítne nesmysly a vzorec změní na text", () => {
  const g = load(), ask = asker(g);
  for (const bad of [null, "x", [{ key: "a", film: 99, min: 10, start: 5 }], [{ key: "a", title: " ", min: 10, start: 5 }], [{ key: "a", title: "x", min: 1e9, start: 5 }], [{ key: "<b>", title: "x", min: 10, start: 5 }], Array(61).fill(blocks[0])])
    assert.equal(ask({ saveProgram: { blocks: bad }, rev: 0, password }).error, "bad request");
  ask({ saveProgram: { blocks: [{ key: "a", title: "=HYPERLINK(1)", min: 10, start: 600 }] }, rev: 0, password });
  assert.equal(g.sheets["Program"].cells[1][3], "HYPERLINK(1)");
});
