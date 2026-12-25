/**
 * Stav hry: rychlá kopie v mezipaměti, trvale ve vlastnostech skriptu.
 * Jedna vlastnost smí mít nejvýš 9 kB, proto jsou hlasy rozdělené po okruzích.
 */

const CACHE_KEY = "hra";
const CACHE_SECONDS = 21600;
const PARTS = ["zaklad", "okruh1", "okruh2", "okruh3", "okruh4", "okruh5", "ostatni"];
let LOADED_ = {};

function part_(step) { return step[0] === "q" ? "okruh" + (Math.floor(Number(step.slice(1)) / PER_TOPIC) + 1) : "ostatni"; }

/** Mezipaměť doplňuje jen ten, kdo drží zámek, aby starý stav nepřepsal novější. */
function readGame_(locked) {
  const cache = CacheService.getScriptCache();
  const text = cache.get(CACHE_KEY);
  if (text) return assemble_(JSON.parse(text));
  if (!locked) {
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try { return readGame_(true); } finally { lock.releaseLock(); }
  }
  const saved = PropertiesService.getScriptProperties().getProperties();
  const parts = {};
  PARTS.forEach((name) => { if (saved[name]) parts[name] = saved[name]; });
  keep_(parts);
  return assemble_(parts);
}

function assemble_(parts) {
  LOADED_ = parts;
  if (!parts.zaklad) return newGame_(0);
  const game = JSON.parse(parts.zaklad);
  game.votes = {};
  PARTS.slice(1).forEach((name) => { if (parts[name]) Object.assign(game.votes, JSON.parse(parts[name])); });
  return game;
}

function writeGame_(game) {
  const groups = {};
  PARTS.slice(1).forEach((name) => { groups[name] = {}; });
  Object.keys(game.votes).forEach((step) => { groups[part_(step)][step] = game.votes[step]; });
  const parts = { zaklad: JSON.stringify(Object.assign({}, game, { votes: undefined })) };
  PARTS.slice(1).forEach((name) => { parts[name] = JSON.stringify(groups[name]); });
  const changed = {};
  PARTS.forEach((name) => { if (parts[name] !== LOADED_[name]) changed[name] = parts[name]; });
  PropertiesService.getScriptProperties().setProperties(changed);
  LOADED_ = parts;
  keep_(parts);
}

function keep_(parts) {
  const cache = CacheService.getScriptCache();
  try { cache.put(CACHE_KEY, JSON.stringify(parts), CACHE_SECONDS); } catch (err) { cache.remove(CACHE_KEY); }
}
