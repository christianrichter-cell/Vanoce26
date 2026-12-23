/**
 * Filmový kvíz: stav hry si drží skript sám, tabulky s hlasy a programem se nedotkne.
 * Otázky jsou zvlášť v souboru Otazky.gs, který není ve veřejném repozitáři.
 * Fáze hry se počítá z času, takže nikde nemusí běžet žádný časovač.
 */

const QUIZ_LEAD = 6000; // odpočet před otázkou, musí přežít i pomalejší odezvu
const QUIZ_TOPIC_LEAD = 10000; // delší odpočet, když začíná nový okruh
const QUIZ_LIMIT = 20000;
const QUIZ_GRACE = 4000; // jak dlouho po konci ještě čekáme na odpovědi z telefonů
const QUIZ_MAX = 11; // hráčů
const QUIZ_NAME = 12; // znaků ve jméně

function quiz_(data) {
  const now = Date.now();
  // Hráče poznáme podle náhodného čísla telefonu, jméno si píše sám. Číslo nikomu dalšímu neposíláme.
  const id = /^[0-9a-f]{16}$/.test(data.id) ? data.id : null;
  if (data.quiz === "state") return { ok: true, state: quizView_(quizRead_(), id, now) };
  if (data.quiz === "host") {
    const no = denied_(data);
    if (no) return no;
  } else if (!id || (data.quiz !== "join" && data.quiz !== "answer")) return { ok: false, error: "bad request" };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    let game = quizRead_();
    let error = null;
    if (data.quiz === "join") {
      error = quizJoin_(game, id, data.name, now);
    } else if (data.quiz === "answer") {
      error = quizAnswer_(game, id, data, now);
    } else if (data.action === "reset") {
      game = quizNew_(now);
    } else if (data.action === "next") {
      quizNext_(game, data, now);
    }
    if (!error) PropertiesService.getScriptProperties().setProperty("kviz", JSON.stringify(game));
    const view = quizView_(game, id, now);
    return error ? { ok: false, error: error, state: view } : { ok: true, state: view };
  } finally {
    lock.releaseLock();
  }
}

/** Stejný telefon se může přejmenovat i vrátit do hry, body mu zůstanou. */
function quizJoin_(game, id, wanted, now) {
  const name = String(wanted === undefined || wanted === null ? "" : wanted).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, " ").replace(/\s+/g, " ").trim();
  if (!name || Array.from(name).length > QUIZ_NAME) return "name";
  const ids = Object.keys(game.players);
  if (ids.some((other) => other !== id && game.players[other].name.toLowerCase() === name.toLowerCase())) return "taken";
  if (!game.players[id] && ids.length >= QUIZ_MAX) return "full";
  game.players[id] = { name: name, at: game.players[id] ? game.players[id].at : now };
  return null;
}

function quizNew_(now) {
  return { id: now, q: -1, start: 0, players: {}, answers: {} };
}

function quizRead_() {
  const text = PropertiesService.getScriptProperties().getProperty("kviz");
  return text ? JSON.parse(text) : quizNew_(0);
}

function quizQuestions_() {
  const topics = JSON.parse(Utilities.newBlob(Utilities.base64Decode(QUIZ_DATA)).getDataAsString("UTF-8"));
  const all = [];
  topics.forEach((topic, t) => topic.questions.forEach((item, i) => all.push({
    topic: topic.name, topicNo: t + 1, topics: topics.length, inTopic: i + 1,
    text: item.text, options: item.options, correct: item.correct, fact: item.fact,
  })));
  return all;
}

function quizPhase_(game, total, now) {
  if (game.q < 0) return "lobby";
  if (game.q >= total) return "final";
  if (now > game.start + QUIZ_LIMIT + QUIZ_GRACE) return "reveal";
  // Kdo se připojil až během otázky, na toho se nečeká.
  const awaited = Object.keys(game.players).filter((id) => game.players[id].at < game.start);
  const done = (id) => game.answers[id] && game.answers[id][game.q];
  return awaited.length && awaited.every(done) ? "reveal" : "question";
}

/** Dvojí klepnutí na Další nepřeskočí otázku: posune se jen z té, kterou vedoucí viděl. */
function quizNext_(game, data, now) {
  const all = quizQuestions_();
  if (data.game !== game.id || data.q !== game.q || quizPhase_(game, all.length, now) === "question" || game.q >= all.length) return;
  game.q++;
  if (game.q < all.length) game.start = now + (all[game.q].inTopic === 1 ? QUIZ_TOPIC_LEAD : QUIZ_LEAD);
}

function quizAnswer_(game, id, data, now) {
  if (!Number.isInteger(data.choice) || data.choice < 0 || data.choice > 3 || !Number.isFinite(data.ms)) return "bad request";
  if (data.game !== game.id || !game.players[id]) return "late";
  const mine = game.answers[id] || (game.answers[id] = {});
  // Telefon může stejnou odpověď poslat znovu, platí ta první.
  if (mine[data.q]) return null;
  if (data.q !== game.q || quizPhase_(game, quizQuestions_().length, now) !== "question") return "late";
  mine[data.q] = [data.choice, Math.round(Math.max(0, Math.min(QUIZ_LIMIT, data.ms)))];
  return null;
}

function quizPoints_(answer, correct) {
  if (!answer || answer[0] !== correct) return 0;
  return Math.round((1000 - 500 * answer[1] / QUIZ_LIMIT) / 10) * 10;
}

/** Co smí vidět telefony a televize. Správná odpověď a body za otázku až po odhalení. */
function quizView_(game, id, now) {
  const all = quizQuestions_();
  const phase = quizPhase_(game, all.length, now);
  const counted = phase === "question" ? game.q : Math.min(game.q + 1, all.length);
  const given = (who, q) => (game.answers[who] || {})[q];
  const ids = Object.keys(game.players).sort((a, b) => game.players[a].at - game.players[b].at);
  const view = {
    now: now, game: game.id, phase: phase, q: game.q, total: all.length,
    max: QUIZ_MAX, me: id && game.players[id] ? game.players[id].name : null,
    players: ids.map((who) => {
      let score = 0;
      for (let q = 0; q < counted; q++) score += quizPoints_(given(who, q), all[q].correct);
      return {
        name: game.players[who].name, score: score, answered: Boolean(given(who, game.q)),
        gain: phase === "reveal" ? quizPoints_(given(who, game.q), all[game.q].correct) : 0,
      };
    }),
  };
  if (phase !== "question" && phase !== "reveal") return view;
  const item = all[game.q];
  ["topic", "topicNo", "topics", "inTopic", "text", "options"].forEach((key) => { view[key] = item[key]; });
  view.start = game.start;
  view.end = game.start + QUIZ_LIMIT;
  const mine = id && given(id, game.q);
  view.mine = mine ? mine[0] : null;
  if (phase === "reveal") {
    view.correct = item.correct;
    view.fact = item.fact;
    view.counts = item.options.map((_, i) => ids.filter((who) => (given(who, game.q) || [])[0] === i).length);
  }
  return view;
}
