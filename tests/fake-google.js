// Spustí apps-script/Code.gs mimo Google nad tabulkou v paměti.
const fs = require("fs"), path = require("path"), vm = require("vm");
// Smyšlené otázky: skutečné nejsou v repozitáři. Správně je vždycky (pořadí otázky % 4).
const sample = Array.from({ length: 4 }, (_, t) => ({
  name: ["České pohádky", "Vánoce ve světě", "Postavy a hlášky", "Zákulisí filmů"][t],
  questions: Array.from({ length: 5 }, (_, i) => ({ text: `Zkušební otázka číslo ${t * 5 + i + 1}, schválně delší, aby zabrala na televizi aspoň dva řádky?`, options: ["První možnost", "Druhá, trochu delší", "Třetí možnost je nejdelší", "Čtvrtá možnost"], correct: (t * 5 + i) % 4, fact: "Zajímavost k otázce, která se ukáže až po odhalení správné odpovědi a má víc slov." })),
}));
const read = (name) => fs.readFileSync(path.join(__dirname, "../apps-script", name), "utf8");
// quick zkrátí čekání, real vezme skutečné otázky, když tu jsou.
module.exports = function load(password = "tajneheslo", { quick, real, questions: own } = {}) {
  const properties = {};
  let quiz = read("Kviz.gs");
  if (quick) for (const [key, ms] of Object.entries(quick)) {
    if (!quiz.includes(`const ${key} = `)) throw new Error(key);
    quiz = quiz.replace(new RegExp(`const ${key} = \\d+`), `const ${key} = ${ms}`);
  }
  const questions = real && fs.existsSync(path.join(__dirname, "../apps-script/Otazky.gs")) ? read("Otazky.gs") : `const QUIZ_DATA = "${Buffer.from(JSON.stringify(own || sample)).toString("base64")}";`;
  const sheets = {};
  const make = () => {
    const cells = [];
    return {
      cells, setFrozenRows() {},
      getRange: (r, c, nr, nc) => ({
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => cells[r - 1 + i]?.[c - 1 + j] ?? "")),
        setValues: (v) => {
          if (v.length !== nr || v.some((x) => x.length !== nc)) throw new Error("rozměr nesedí");
          v.forEach((row, i) => row.forEach((x, j) => { (cells[r - 1 + i] ??= [])[c - 1 + j] = x; }));
        },
      }),
    };
  };
  const context = vm.createContext({
    console, Date, JSON,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = make()) }), flush() {} },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { sleep() {}, base64Decode: (t) => Buffer.from(t, "base64"), newBlob: (b) => ({ getDataAsString: () => b.toString("utf8") }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => properties[k] ?? null, setProperty: (k, v) => { if (Buffer.byteLength(v) > 9000) throw new Error("moc velké"); properties[k] = v; } }) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t) => ({ text: t, setMimeType() { return this; } }) },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../apps-script/Code.gs"), "utf8").replace('const PASSWORD = "";', `const PASSWORD = ${JSON.stringify(password)};`) + "\n" + quiz + "\n" + questions + "\nthis.api={save_,setup,doGet,doPost,FILMS,PEOPLE,DEADLINE};", context);
  return { ...context.api, sheets };
};
