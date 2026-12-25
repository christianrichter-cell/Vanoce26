// Spustí dvojice/skript/*.gs mimo Google.
const fs = require("fs"), path = require("path"), vm = require("vm");
const long = (n, correct) => ({ text: `Zkušební otázka číslo ${n}, schválně delší, aby zabrala na televizi aspoň dva plné řádky textu?`, options: ["První možnost", "Druhá, trochu delší", "Třetí možnost je tu nejdelší", "Čtvrtá možnost"], correct, fact: "Zajímavost k otázce, která se ukáže až po odhalení správné odpovědi a má víc slov." });
// Správně je u otázky q vždycky q % 4, u zkušební 0, u záložních 1 a 2.
const sample = {
  trial: long("nula", 0),
  topics: require("./zkusebni-otazky.js").topics.map((t) => t.name).map((name, t) => ({ name, questions: Array.from({ length: 10 }, (_, i) => long(t * 10 + i + 1, (t * 10 + i) % 4)) })),
  spare: [long("R1", 1), long("R2", 2)],
};
const dir = path.join(__dirname, "../skript"), read = (name) => fs.readFileSync(path.join(dir, name), "utf8");
module.exports = function load(password = "tajneheslo", { quick, real, questions } = {}) {
  const properties = {}, cache = {}, used = { read: 0, write: 0, biggest: 0, cached: 0 };
  let game = read("Hra.gs");
  for (const [key, ms] of Object.entries(quick || {})) {
    if (!game.includes(`const ${key} = `)) throw new Error(key);
    game = game.replace(new RegExp(`const ${key} = \\d+`), `const ${key} = ${ms}`);
  }
  const data = real ? read("Otazky.gs") : `const QUIZ_DATA = "${Buffer.from(JSON.stringify(questions || sample)).toString("base64")}";`;
  const store = {
    getProperties: () => { used.read += Math.max(1, Object.keys(properties).length); return { ...properties }; },
    setProperties(values) { for (const [k, v] of Object.entries(values)) { const size = Buffer.byteLength(v); used.write++; used.biggest = Math.max(used.biggest, size); if (size > 9000) throw new Error("moc velké: " + k + " " + size); properties[k] = v; } },
  };
  const context = vm.createContext({
    console, Date, JSON,
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] ?? null, remove: (k) => { delete cache[k]; }, put(k, v) { const size = Buffer.byteLength(v); used.cached = Math.max(used.cached, size); if (size > 100000) throw new Error("moc velké do mezipaměti"); cache[k] = v; } }) },
    Utilities: { sleep() {}, base64Decode: (t) => Buffer.from(t, "base64"), newBlob: (b) => ({ getDataAsString: () => b.toString("utf8") }) },
    PropertiesService: { getScriptProperties: () => store },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t) => ({ text: t, setMimeType() { return this; } }) },
  });
  const files = [read("Kod.gs").replace('const PASSWORD = "";', `const PASSWORD = ${JSON.stringify(password)};`), game, read("Tymy.gs"), read("Body.gs"), read("Ulozeni.gs"), data];
  vm.runInContext(files.join("\n") + "\nthis.api={doGet,doPost,scores:()=>{const g=readGame_();return scores_(g,phase_(g,Date.now())==='reveal'&&!g.results[g.step]?results_(g):null)}};", context);
  return Object.assign(context.api, { properties, cache, used });
};
module.exports.sample = sample;
