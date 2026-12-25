/** Hráči, losování, kapitáni, hlasy a zámky. */

const TEAM_NAMES = ["Modří", "Oranžoví", "Fialoví"];

function clean_(text, max) {
  const name = String(text === undefined || text === null ? "" : text).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, " ").replace(/\s+/g, " ").trim();
  return name && Array.from(name).length <= max ? name : null;
}

function same_(a, b) { return a.toLowerCase() === b.toLowerCase(); }

function playerNo_(game, id) {
  return (id && Object.keys(game.players).map(Number).find((no) => game.players[no].id === id)) || null;
}

function members_(game, team) { return Object.keys(game.players).map(Number).filter((no) => game.players[no].team === team); }

/** S kým se teď v týmu počítá: ne s pozastavenými a uvolněnými. */
function active_(game, team) { return members_(game, team).filter((no) => game.players[no].id && !game.players[no].paused); }

/** Stejný telefon se přejmenuje, uvolněné jméno se vrátí na své místo, jinak přibude nový hráč. */
function join_(game, id, wanted, now) {
  const name = clean_(wanted, NAME_MAX);
  if (!name) return "name";
  const all = Object.keys(game.players).map(Number);
  const mine = playerNo_(game, id);
  const holder = all.find((no) => no !== mine && same_(game.players[no].name, name));
  if (holder && (mine || game.players[holder].id)) return "taken";
  if (mine) { game.players[mine].name = name; return null; }
  if (holder) {
    game.players[holder].id = id;
    await_(game, holder, now);
    return null;
  }
  if (all.length >= MAX_PLAYERS) return "full";
  const no = game.nextNo++;
  game.players[no] = { id: id, name: name, team: null, paused: false };
  if (game.teams.length) {
    const sizes = game.teams.map((_, team) => members_(game, team).length);
    const team = sizes.indexOf(Math.min.apply(null, sizes));
    game.players[no].team = team;
    game.teams[team].order.push(no);
    await_(game, no, now);
  }
  return null;
}

/** Kdo přijde nebo se vrátí během otázky, hraje ji taky, pokud už jeho tým nemá zamčeno. */
function await_(game, no, now) {
  const player = game.players[no];
  const item = item_(game.step);
  if (!item || player.team === null || player.paused || !player.id || game.awaited.indexOf(no) >= 0 || phase_(game, now) !== "question") return;
  if (item.kind === "playoff" && game.tied.indexOf(player.team) < 0) return;
  if (game.awaited.some((n) => game.players[n].team === player.team) && teamLock_(game, player.team, now)) return;
  game.awaited.push(no);
}

function shuffled_(list) {
  const all = list.slice();
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

/** Losuje jen z rozdělení, které vedoucí viděl, takže dvojí klepnutí losuje jednou. */
function draw_(game, data, now) {
  if (data.draws !== game.draws) return "late";
  if (["signup", "teams", "rules", "break1", "trial"].indexOf(game.step) < 0 || phase_(game, now) === "question") return "late";
  const all = Object.keys(game.players).map(Number);
  if (all.length < MIN_PLAYERS) return "few";
  const key = (groups) => groups.map((g) => g.slice().sort((a, b) => a - b).join()).sort().join("|");
  const before = game.teams.length ? key(game.teams.map((_, team) => members_(game, team))) : null;
  let groups;
  do {
    groups = [[], [], []];
    // Tým s hráčem navíc je pokaždé jiný.
    const seats = shuffled_([0, 1, 2]);
    shuffled_(all).forEach((no, i) => groups[seats[i % 3]].push(no));
  } while (key(groups) === before);
  groups.forEach((group, team) => group.forEach((no) => { game.players[no].team = team; }));
  game.teams = groups.map((group, team) => ({ name: TEAM_NAMES[team], captain: group[0], order: group, joker: 0, decided: 0 }));
  game.draws++;
  game.start = now;
  game.step = "teams";
  return null;
}

/** Po okruhu je kapitánem další v pořadí, pozastavení a uvolnění se přeskočí. */
function rotate_(game) {
  game.teams.forEach((team, t) => {
    const able = active_(game, t);
    const from = team.order.indexOf(team.captain);
    for (let i = 1; i <= team.order.length; i++) {
      const no = team.order[(from + i) % team.order.length];
      if (able.indexOf(no) >= 0) { team.captain = no; return; }
    }
  });
}

function myTeam_(game, no) { return game.teams[game.players[no].team] || null; }

function takeover_(game, no) {
  const team = myTeam_(game, no);
  if (!team) return "late";
  team.captain = no;
  return null;
}

function teamName_(game, no, data) {
  const team = myTeam_(game, no);
  if (!team) return "late";
  if (team.captain !== no) return "not captain";
  const name = clean_(data.name, TEAM_NAME_MAX);
  if (!name) return "name";
  if (game.teams.some((other) => other !== team && same_(other.name, name))) return "taken";
  team.name = name;
  return null;
}

/** Hlas: [první skutečná volba, současná volba, ms podle telefonu, ms podle serveru]. Nevím je -1. */
function vote_(game, no, data, now) {
  const c = data.choice;
  if (!Number.isInteger(c) || c < -1 || c > 3 || !Number.isFinite(data.ms)) return "bad request";
  if (data.step !== game.step || phase_(game, now) !== "question" || game.awaited.indexOf(no) < 0) return "late";
  const solo = item_(game.step).kind === "solo";
  if (solo && c < 0) return "bad request";
  const votes = game.votes[game.step] || (game.votes[game.step] = {});
  const old = votes[no];
  const ms = Math.round(Math.max(0, Math.min(limit_(game.step), data.ms)));
  // Opakovaně poslaný nebo předběhnutý hlas nic nemění.
  if (old && (solo || ms < old[2] || (ms === old[2] && c === old[1]))) return null;
  if (teamLock_(game, game.players[no].team, now)) return "late";
  votes[no] = [old && old[0] >= 0 ? old[0] : c, c, ms, Math.max(0, now - game.start)];
  return null;
}

/** Kapitán potvrzuje tu většinu, kterou viděl. Když se mezitím změnila, musí se podívat znovu. */
function confirm_(game, no, data, now) {
  if (data.step !== game.step || phase_(game, now) !== "question" || game.awaited.indexOf(no) < 0) return "late";
  if (item_(game.step).kind === "solo" || !Number.isFinite(data.ms)) return "bad request";
  const team = game.players[no].team;
  if (game.teams[team].captain !== no) return "not captain";
  if (teamLock_(game, team, now)) return null;
  const lead = teamChoice_(game, team);
  if (lead === null || lead !== data.choice) return "changed";
  game.confirmed[team] = [lead, Math.round(Math.max(0, Math.min(limit_(game.step), data.ms)))];
  return null;
}

function teamVotes_(game, team) {
  const votes = game.votes[game.step] || {};
  return members_(game, team).filter((no) => votes[no] && game.awaited.indexOf(no) >= 0).map((no) => ({ no: no, choice: votes[no][1], ms: votes[no][2], at: votes[no][3] }));
}

/** Nejvíc hlasů, při rovnosti hlas kapitána, bez něj dřívější hlas. */
function teamChoice_(game, team) {
  if (game.confirmed[team]) return game.confirmed[team][0];
  const real = teamVotes_(game, team).filter((v) => v.choice >= 0);
  if (!real.length) return null;
  const count = [0, 0, 0, 0];
  real.forEach((v) => count[v.choice]++);
  const best = Math.max.apply(null, count);
  const leading = real.filter((v) => count[v.choice] === best);
  const captain = leading.find((v) => v.no === game.teams[team].captain);
  return (captain || leading.reduce((a, b) => (b.ms < a.ms ? b : a))).choice;
}

/** Kdy se celý tým shodl (ms od začátku otázky podle serveru), jinak null. */
function agreedAt_(game, team) {
  const votes = teamVotes_(game, team);
  const real = votes.filter((v) => v.choice >= 0);
  if (!real.length || votes.length < game.awaited.filter((no) => game.players[no].team === team).length) return null;
  return real.every((v) => v.choice === real[0].choice) ? Math.max.apply(null, votes.map((v) => v.at)) : null;
}

/** Zámek po shodě se nikam nezapisuje, plyne z času. Tým, na který se nečeká, je zamčený bez odpovědi. */
function teamLock_(game, team, now) {
  if (game.confirmed[team]) return { choice: game.confirmed[team][0], ms: game.confirmed[team][1] };
  const awaited = game.awaited.filter((no) => game.players[no].team === team);
  if (!awaited.length) return { choice: null, ms: 0 };
  const votes = teamVotes_(game, team);
  if (item_(game.step).kind === "solo") return votes.length === awaited.length ? { choice: null, ms: 0 } : null;
  const agreed = agreedAt_(game, team);
  if (agreed === null || now < game.start + agreed + LOCK) return null;
  return { choice: votes.find((v) => v.choice >= 0).choice, ms: Math.min(limit_(game.step), Math.max.apply(null, votes.map((v) => v.ms)) + LOCK) };
}
