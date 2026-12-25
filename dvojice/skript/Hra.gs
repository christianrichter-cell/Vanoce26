/**
 * Kvíz dvojic: příkazy, fáze hry a pohled pro telefony a televizi.
 * Fáze se počítá z času, takže nikde nemusí běžet žádný časovač.
 * Krok hry (step): signup, teams, rules, trial, break1–5, q0–q49, r0, r1, final.
 */

const LEAD = 6000; // odpočet před otázkou
const TOPIC_LEAD = 10000; // delší odpočet před okruhem a rozstřelem
const LIMIT = 60000;
const SOLO_LIMIT = 30000;
const LOCK = 3000; // jak dlouho po shodě jde hlas ještě změnit
const GRACE = 4000; // jak dlouho po konci čekáme na opožděné hlasy
const MIN_PLAYERS = 7;
const MAX_PLAYERS = 8;
const NAME_MAX = 12;
const TEAM_NAME_MAX = 16;
const PER_TOPIC = 10;
const SOLO_PLACE = 5; // kolikátá otázka okruhu je sólo
const SCORE_AFTER = 3; // po kolikátém okruhu se v pauze ukáže skóre, jinak je tajné až do konce

function quiz_(data) {
  // Hráče poznáme podle náhodného čísla telefonu. Nikomu ho neposíláme, ostatní vidí jen pořadové číslo.
  const id = /^[0-9a-f]{16}$/.test(data.id) ? data.id : null;
  if (data.quiz === "state") return { ok: true, state: view_(readGame_(), id, Date.now()) };
  const players = { vote: vote_, teamName: teamName_, joker: joker_ };
  const known = Object.prototype.hasOwnProperty.call(players, data.quiz);
  if (data.quiz === "host") {
    const no = denied_(data);
    if (no) return no;
  } else if (!id || (data.quiz !== "join" && !known)) return { ok: false, error: "bad request" };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const now = Date.now(); // až po získání zámku, čekání se nesmí počítat
    let game = readGame_(true);
    settle_(game, now);
    let error = null;
    if (data.quiz === "host") {
      if (data.action === "reset") game = newGame_(now, game.rev);
      else if (data.action !== "check") error = host_(game, data, now);
    } else if (data.quiz === "join") {
      error = join_(game, id, data.name, now);
    } else {
      const no = playerNo_(game, id);
      error = !no || data.game !== game.id ? "late" : players[data.quiz](game, no, data, now);
    }
    if (!error) {
      game.rev++;
      writeGame_(game);
    }
    const view = view_(game, id, now);
    return error ? { ok: false, error: error, state: view } : { ok: true, state: view };
  } finally {
    lock.releaseLock();
  }
}

function newGame_(now, rev) {
  return {
    id: now, rev: rev || 0, step: "signup", start: 0, draws: 0, nextNo: 1,
    players: {}, teams: [], awaited: [], votes: {}, results: {}, voided: [], tied: [], winners: [],
  };
}

function host_(game, data, now) {
  if (data.game !== game.id) return "late";
  const player = game.players[data.no];
  if (data.action === "draw") return draw_(game, data, now);
  if (data.action === "pause" || data.action === "resume" || data.action === "release") {
    if (!player) return "bad request";
    if (data.action === "resume") { player.paused = false; await_(game, data.no, now); return null; }
    if (data.action === "pause") player.paused = true;
    else if (game.step === "signup") delete game.players[data.no];
    else player.id = null;
    game.awaited = game.awaited.filter((no) => no !== data.no);
    return null;
  }
  if (data.step !== game.step) return "late";
  if (data.action === "rules") {
    if (game.step !== "teams" && game.step !== "break1") return "late";
    game.step = "rules";
    return null;
  }
  if (data.action === "trial") {
    if (["teams", "rules", "break1"].indexOf(game.step) < 0) return "late";
    delete game.votes.trial;
    delete game.results.trial;
    ask_(game, "trial", now);
    return null;
  }
  if (data.action === "void") {
    if (phase_(game, now) !== "reveal") return "late";
    if (game.voided.indexOf(game.step) < 0) game.voided.push(game.step);
    if (item_(game.step).kind === "playoff") game.winners = [];
    return null;
  }
  if (data.action === "end") {
    if (!/^break[2-5]$/.test(game.step)) return "late";
    finish_(game, now);
    return null;
  }
  return data.action === "next" ? next_(game, now) : "bad request";
}

function next_(game, now) {
  const step = game.step;
  if (step === "teams" || step === "rules") { game.step = "break1"; return null; }
  if (/^break/.test(step)) {
    const topic = Number(step.slice(5));
    // Kdo žolíka nepoužil, tomu platí v posledním okruhu.
    if (topic === topics_()) game.teams.forEach((team) => { team.joker = team.joker || topic; });
    ask_(game, "q" + (topic - 1) * PER_TOPIC, now);
    return null;
  }
  if (phase_(game, now) !== "reveal") return "late";
  if (step === "trial") { game.step = "break1"; return null; }
  if (step[0] === "r") {
    if (game.winners.length) game.step = "final";
    else if (step === "r0") ask_(game, "r1", now);
    else { game.winners = game.tied.slice(); game.step = "final"; }
    return null;
  }
  const done = Number(step.slice(1)) + 1;
  if (done % PER_TOPIC) ask_(game, "q" + done, now);
  else if (done / PER_TOPIC === topics_()) finish_(game, now);
  else game.step = "break" + (done / PER_TOPIC + 1);
  return null;
}

function ask_(game, step, now) {
  const item = item_(step);
  game.step = step;
  game.start = now + (item.inTopic === 1 || item.kind === "playoff" ? TOPIC_LEAD : LEAD);
  game.awaited = [];
  game.teams.forEach((_, team) => {
    if (item.kind !== "playoff" || game.tied.indexOf(team) >= 0) game.awaited = game.awaited.concat(active_(game, team));
  });
}

let CONTENT_ = null;
function content_() {
  if (!CONTENT_) CONTENT_ = JSON.parse(Utilities.newBlob(Utilities.base64Decode(QUIZ_DATA)).getDataAsString("UTF-8"));
  return CONTENT_;
}

function topics_() { return content_().topics.length; }

/** Otázka ke kroku hry, mimo otázky null. */
function item_(step) {
  const all = content_();
  const wrap = (q, more) => Object.assign({ text: q.text, options: q.options, correct: q.correct, fact: q.fact }, more);
  if (step === "trial") return wrap(all.trial, { kind: "trial", topic: "Zkušební otázka" });
  if (/^r\d$/.test(step)) return wrap(all.spare[Number(step[1])], { kind: "playoff", topic: "Rozstřel" });
  if (!/^q\d+$/.test(step)) return null;
  const n = Number(step.slice(1));
  const t = Math.floor(n / PER_TOPIC);
  const inTopic = n % PER_TOPIC + 1;
  return wrap(all.topics[t].questions[inTopic - 1], {
    kind: inTopic === SOLO_PLACE ? "solo" : "team", topic: all.topics[t].name, topicNo: t + 1, inTopic: inTopic, number: n + 1,
  });
}

function limit_(step) { return item_(step).kind === "solo" ? SOLO_LIMIT : LIMIT; }

function phase_(game, now) {
  if (/^break/.test(game.step)) return "break";
  if (!item_(game.step)) return game.step;
  if (game.results[game.step] || now > game.start + limit_(game.step) + GRACE) return "reveal";
  return game.awaited.length && game.teams.every((_, team) => teamLock_(game, team, now)) ? "reveal" : "question";
}

/** Co smí vidět telefony a televize. Správná odpověď, cizí hlasy a cizí žolík až po odhalení, celkové skóre jen po 3. okruhu a na konci. */
function view_(game, id, now) {
  const phase = phase_(game, now);
  const item = item_(game.step);
  const no = playerNo_(game, id);
  const my = no ? game.players[no].team : null;
  const results = phase === "reveal" ? game.results[game.step] || results_(game) : null;
  const scores = phase === "final" || game.step === "break" + (SCORE_AFTER + 1) ? scores_(game, results) : null;
  const topicNo = item ? item.topicNo || 0 : phase === "break" ? Number(game.step.slice(5)) : 0;
  const jokerOut = (team) => phase === "final" || (team.joker && (team.joker < topicNo || (team.joker === topicNo && phase !== "break")));
  const view = {
    now: now, game: game.id, rev: game.rev, draws: game.draws, step: game.step, phase: phase,
    total: topics_() * PER_TOPIC, topics: topics_(), min: MIN_PLAYERS, max: MAX_PLAYERS,
    me: no ? { no: no, name: game.players[no].name, team: my, paused: game.players[no].paused } : null,
    players: Object.keys(game.players).map(Number).map((n) => ({
      no: n, name: game.players[n].name, team: game.players[n].team, paused: game.players[n].paused, away: !game.players[n].id,
    })),
    teams: game.teams.map((team, t) => {
      const shown = { name: team.name, members: members_(game, t) };
      if (scores) shown.score = scores[t];
      if (jokerOut(team) || t === my) shown.joker = team.joker;
      if (phase === "break") shown.decided = Boolean(topicNo === topics_() || team.decided === topicNo || (team.joker && team.joker < topicNo));
      if (phase === "break" && t === my) shown.plan = team.plan && team.plan.topic === topicNo ? { no: team.plan.no, play: team.plan.play } : null;
      if (phase === "question") shown.locked = Boolean(game.awaited.some((n) => game.players[n].team === t) && teamLock_(game, t, now));
      return shown;
    }),
  };
  if (phase === "teams") view.drawnAt = game.start;
  if (phase === "break") {
    view.topicNo = topicNo;
    view.names = content_().topics.map((topic) => topic.name);
  }
  if (phase === "final") {
    view.winners = game.winners;
    view.awards = awards_(game);
  }
  if (!item) return view;
  ["kind", "topic", "topicNo", "inTopic", "number", "text", "options"].forEach((key) => { view[key] = item[key]; });
  view.start = game.start;
  view.end = game.start + limit_(game.step);
  if (item.kind === "playoff") view.tied = game.tied;
  const votes = game.votes[game.step] || {};
  const mine = no && votes[no];
  view.mine = mine ? mine[1] : null;
  view.out = Boolean(no) && phase === "question" && game.awaited.indexOf(no) < 0;
  view.voted = Object.keys(votes).map(Number);
  view.mates = null;
  view.lead = null;
  view.lockAt = null;
  if (mine && phase === "question" && item.kind !== "solo") {
    view.mates = {};
    members_(game, my).forEach((n) => { if (votes[n]) view.mates[n] = votes[n][1]; });
    view.lead = teamChoice_(game, my);
    const agreed = agreedAt_(game, my);
    view.lockAt = agreed === null ? null : game.start + agreed + LOCK;
  }
  if (phase === "reveal") {
    view.correct = item.correct;
    view.fact = item.fact;
    view.voided = game.voided.indexOf(game.step) >= 0;
    view.results = results.map((r) => ({ choice: r[0], points: view.voided ? 0 : r[1], split: r[3] === 1 }));
    view.picks = {};
    view.voted.forEach((n) => { view.picks[n] = votes[n][1]; });
    if (item.kind === "playoff") view.winners = view.voided ? [] : playoffWinner_(game, results);
  }
  return view;
}
