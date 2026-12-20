// Spustí apps-script/Code.gs mimo Google nad tabulkou v paměti.
const fs = require("fs"), path = require("path"), vm = require("vm");
module.exports = function load(password = "tajneheslo") {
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
    Utilities: { sleep() {} },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t) => ({ text: t, setMimeType() { return this; } }) },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../apps-script/Code.gs"), "utf8").replace('const PASSWORD = "";', `const PASSWORD = ${JSON.stringify(password)};`) + "\nthis.api={save_,setup,doGet,doPost,FILMS,PEOPLE,DEADLINE};", context);
  return { ...context.api, sheets };
};
