// Kontrola skutečných otázek. Vypisuje jen čísla otázek, nikdy jejich text ani odpovědi.
const fs = require("fs"), path = require("path"), assert = require("assert");
const load = (file) => JSON.parse(Buffer.from(new Function(fs.readFileSync(file, "utf8") + ";return QUIZ_DATA")(), "base64").toString("utf8"));
const file = path.join(__dirname, "../skript/Otazky.gs");
if (!fs.existsSync(file)) { console.log("Otazky.gs tu není, test se přeskočil"); process.exit(0); }
const data = load(file), wrong = [], all = [];
const check = (label, q) => {
  const say = (what) => wrong.push(label + ": " + what);
  all.push(q.text.toLowerCase().trim());
  if (!q.text || q.text.length > 120) say("délka otázky");
  if (q.options.length !== 4 || new Set(q.options.map((o) => o.toLowerCase())).size !== 4) say("čtyři různé možnosti");
  if (q.options.some((o) => !o || o.length > 32)) say("délka možnosti");
  if (![0, 1, 2, 3].includes(q.correct)) say("správná odpověď");
  if (!q.fact || q.fact.length > 160) say("délka zajímavosti");
  if (JSON.stringify(q) !== JSON.stringify(q).normalize("NFC") || /undefined|  /.test(JSON.stringify(q))) say("znaky");
};
assert.deepEqual(data.topics.map((t) => t.name), ["Jídlo a pití", "Cestování a svět", "Hudba", "Knihy, pohádky a mytologie", "Vesmír a kosmonautika"], "okruhy");
data.topics.forEach((t, i) => { assert.equal(t.questions.length, 10, "okruh " + (i + 1)); t.questions.forEach((q, j) => check(i + 1 + "." + (j + 1), q)); });
check("zkušební", data.trial);
assert.equal(data.spare.length, 2, "záložní");
data.spare.forEach((q, i) => check("záložní " + (i + 1), q));
if (new Set(all).size !== 53) wrong.push("některá otázka je tu dvakrát");
const letters = [0, 0, 0, 0];
data.topics.forEach((t) => t.questions.forEach((q) => letters[q.correct]++));
if (letters.some((n) => n < 10 || n > 15)) wrong.push("rozložení písmen " + letters);
// Opakování z předchozích kvízů, když jsou jejich otázky na tomhle počítači.
for (const old of ["../../apps-script/Otazky.gs", "../../../Kviz2/apps-script/Otazky.gs", "../../tymy/skript/Otazky.gs"].map((p) => path.join(__dirname, p)).filter(fs.existsSync))
  for (const t of load(old).topics || load(old)) for (const q of t.questions) if (all.includes(q.text.toLowerCase().trim())) wrong.push("otázka z minulého kvízu");
assert.deepEqual(wrong, []);
console.log("otázky: 50 + 1 + 2 v pořádku, písmena " + letters.join(" / "));
