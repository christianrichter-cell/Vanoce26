/** Body, žolík, rozstřel a vyznamenání. */

const POINTS = 100;

/** Výsledek běžící otázky pro každý tým: [volba, body, ms zámku]. */
function results_(game) {
  const item = item_(game.step);
  return game.teams.map((team, t) => {
    const choice = item.kind === "solo" ? null : teamChoice_(game, t);
    let points = 0;
    if (item.kind === "team") points = choice === item.correct ? POINTS : 0;
    if (item.kind === "solo") {
      const awaited = game.awaited.filter((no) => game.players[no].team === t).length;
      const right = teamVotes_(game, t).filter((v) => v.choice === item.correct).length;
      points = awaited ? Math.round(POINTS * right / awaited) : 0;
    }
    if (item.topicNo && team.joker === item.topicNo) points *= 2;
    const lock = teamLock_(game, t, game.start + limit_(game.step));
    return [choice, points, lock ? lock.ms : limit_(game.step)];
  });
}

/** Odhalená otázka se zapíše natrvalo, aby ji už nezměnila pauza hráče ani nový kapitán. */
function settle_(game, now) {
  if (!item_(game.step) || game.results[game.step] || phase_(game, now) !== "reveal") return;
  const results = results_(game);
  if (item_(game.step).kind === "playoff") game.winners = playoffWinner_(game, results);
  game.results[game.step] = results;
}

function scores_(game, current) {
  return game.teams.map((_, t) => {
    let sum = 0;
    Object.keys(game.results).forEach((step) => { if (step[0] === "q" && game.voided.indexOf(step) < 0) sum += game.results[step][t][1]; });
    if (current && game.step[0] === "q" && !game.results[game.step]) sum += current[t][1];
    return sum;
  });
}

/** Tajná volba kapitána v pauze. Do začátku okruhu si ji může rozmyslet. */
function joker_(game, no, data) {
  const team = myTeam_(game, no);
  if (!team || !Number.isInteger(data.topic) || game.step !== "break" + data.topic || data.topic === topics_()) return "late";
  if (team.captain !== no) return "not captain";
  if (team.joker && team.joker !== data.topic) return "used";
  team.joker = data.play === true ? data.topic : 0;
  team.decided = data.topic;
  return null;
}

/** Konec hry. Když je na prvním místě remíza, rozhodne rozstřel. */
function finish_(game, now) {
  const scores = scores_(game);
  const best = Math.max.apply(null, scores);
  const first = scores.map((_, t) => t).filter((t) => scores[t] === best);
  if (first.length === 1) { game.winners = first; game.step = "final"; return; }
  game.tied = first;
  game.winners = [];
  ask_(game, "r0", now);
}

function playoffWinner_(game, results) {
  const correct = item_(game.step).correct;
  const right = game.tied.filter((t) => results[t][0] === correct);
  const fastest = Math.min.apply(null, right.map((t) => results[t][2]));
  return right.filter((t) => results[t][2] === fastest);
}

/** Počítá se první hlas každého hráče, tedy to, co si myslel před poradou. */
function awards_(game) {
  const right = {}, overruled = {};
  Object.keys(game.results).forEach((step) => {
    if (step[0] !== "q" || game.voided.indexOf(step) >= 0) return;
    const item = item_(step);
    const votes = game.votes[step] || {};
    Object.keys(votes).map(Number).forEach((no) => {
      if (votes[no][0] !== item.correct || !game.players[no]) return;
      right[no] = (right[no] || 0) + 1;
      if (item.kind === "team" && game.results[step][game.players[no].team][0] !== item.correct) overruled[no] = (overruled[no] || 0) + 1;
    });
  });
  const top = (list, counts) => {
    const best = Math.max.apply(null, [0].concat(list.map((no) => counts[no] || 0)));
    return { players: best ? list.filter((no) => counts[no] === best) : [], count: best };
  };
  const all = Object.keys(game.players).map(Number);
  const most = top(all, overruled);
  const best = game.teams.map((_, t) => top(members_(game, t), right));
  return { best: best.map((b) => b.players), counts: best.map((b) => b.count), overruled: most.count ? most : null };
}
