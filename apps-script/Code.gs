/**
 * Vánoční hlasování: ukládá hlasy do téhle tabulky.
 * Přes web jde načíst jen hlasy jednoho jména, aby mohl člověk pokračovat na jiném zařízení.
 * Pořadí a souhrn všech se ven neposílají, jsou vidět jen tady.
 */
const PEOPLE = ["Chris", "Káťa", "Markét", "Slávek", "Matouš", "Barča"];
const DEADLINE = "2026-12-23T20:00:00+01:00";
const WORDS = { "2": "Chci", "1": "Klidně", "0": "Je mi to jedno", "-1": "Radši ne" };
const POINTS = { "Chci": 2, "Klidně": 1, "Je mi to jedno": 0, "Radši ne": -1 };
const FILMS = [
  "Tři oříšky pro Popelku", "Pyšná princezna", "Princezna se zlatou hvězdou", "Byl jednou jeden král…",
  "Šíleně smutná princezna", "Princ a Večernice", "Nesmrtelná teta", "Lotrando a Zubejda", "Princ Bajaja",
  "Honza málem králem", "Tři bratři", "Zlatovláska", "Obušku, z pytle ven!", "Anděl Páně",
  "Dařbuján a Pandrhola", "Největší zázrak", "Princezna stokrát jinak", "S čerty nejsou žerty",
  "Anděl Páně 2", "Princezna zakletá v čase", "Pelíšky", "S tebou mě baví svět", "Ať žijí duchové!",
  "Sám doma", "Grinch", "Láska nebeská", "Vánoční skřítek", "Shrek", "Polární expres", "Prázdniny",
  "Klaus", "Harry Potter a Kámen mudrců", "Sám doma 2: Ztracen v New Yorku", "Smrtonosná past",
];

/** Spusť jednou ručně: připraví listy a vyžádá si povolení. */
function setup() {
  const sheet = votesSheet_();
  writeRanking_(sheet.getRange(2, 2, FILMS.length, PEOPLE.length).getValues());
  peopleSheet_();
}

function doGet() {
  return reply_({ ok: true });
}

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply_({ ok: false, error: "bad request" });
  }
  return reply_(data && data.load === true ? load_(data.name) : save_(data, new Date()));
}

function load_(name) {
  const person = PEOPLE.indexOf(name);
  if (person < 0) return { ok: false, error: "bad request" };
  const column = votesSheet_().getRange(2, person + 2, FILMS.length, 1).getValues();
  const votes = {};
  column.forEach(([word], i) => { if (word in POINTS) votes[i + 1] = POINTS[word]; });
  return { ok: true, votes: votes };
}

function save_(data, now) {
  if (now.getTime() >= new Date(DEADLINE).getTime()) return { ok: false, error: "closed" };
  const person = data ? PEOPLE.indexOf(data.name) : -1;
  if (person < 0 || !data.votes || typeof data.votes !== "object") return { ok: false, error: "bad request" };
  const clean = [];
  for (const id of Object.keys(data.votes)) {
    const film = Number(id);
    const word = WORDS[String(data.votes[id])];
    if (!Number.isInteger(film) || film < 1 || film > FILMS.length || !word) return { ok: false, error: "bad request" };
    clean.push([film, word]);
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = votesSheet_();
    const range = sheet.getRange(2, 2, FILMS.length, PEOPLE.length);
    const table = range.getValues();
    clean.forEach(([film, word]) => { table[film - 1][person] = word; });
    range.setValues(table);
    writeRanking_(table);
    const count = table.filter((row) => row[person]).length;
    peopleSheet_().getRange(person + 2, 1, 1, 3).setValues([[PEOPLE[person], count, now]]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { ok: true };
}

function votesSheet_() {
  return sheet_("Hlasy", [["Film"].concat(PEOPLE)].concat(FILMS.map((film) => [film].concat(PEOPLE.map(() => "")))));
}

function peopleSheet_() {
  return sheet_("Kdo hlasoval", [["Jméno", "Hlasů z " + FILMS.length, "Naposledy"]].concat(PEOPLE.map((name) => [name, 0, ""])));
}

function writeRanking_(table) {
  const rows = table.map((row, i) => {
    const who = (word) => PEOPLE.filter((_, p) => row[p] === word);
    const points = row.reduce((sum, word) => sum + (POINTS[word] || 0), 0);
    return [FILMS[i], points, who("Chci").join(", "), who("Klidně").join(", "), who("Je mi to jedno").join(", "), who("Radši ne").join(", ")];
  });
  const size = (text) => (text ? text.split(", ").length : 0);
  rows.sort((a, b) => b[1] - a[1] || size(b[2]) - size(a[2]) || size(a[5]) - size(b[5]));
  const head = [["Film", "Body", "Chci", "Klidně", "Je mi to jedno", "Radši ne"]];
  sheet_("Pořadí", head.concat(rows)).getRange(1, 1, rows.length + 1, 6).setValues(head.concat(rows));
}

function sheet_(name, initial) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(name);
  if (!sheet) {
    sheet = book.insertSheet(name);
    sheet.getRange(1, 1, initial.length, initial[0].length).setValues(initial);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function reply_(result) {
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
