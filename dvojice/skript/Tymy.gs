/** Hráči, losování, hlasy a zámky. */

const TEAM_NAMES = ["Modří", "Oranžoví", "Fialoví", "Zelení"];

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
    groups = TEAM_NAMES.map(() => []);
    // Když je lichý počet, sám zbyde pokaždé jiný tým.
    const seats = shuffled_(TEAM_NAMES.map((_, t) => t));
    shuffled_(all).forEach((no, i) => groups[seats[i % seats.length]].push(no));
  } while (key(groups) === before);
  groups.forEach((group, team) => group.forEach((no) => { game.players[no].team = team; }));
  game.teams = TEAM_NAMES.map((name) => ({ name: name, joker: 0, decided: 0, plan: null }));
  game.draws++;
  game.start = now;
  game.step = "teams";
  return null;
}

function myTeam_(game, no) { return game.teams[game.players[no].team] || null; }

/** Jméno týmu napíše kdokoli z dvojice, platí poslední uložené. */
function teamName_(game, no, data) {
  const team = myTeam_(game, no);
  if (!team) return "late";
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

function teamVotes_(game, team) {
  const votes = game.votes[game.step] || {};
  return members_(game, team).filter((no) => votes[no] && game.awaited.indexOf(no) >= 0).map((no) => ({ no: no, choice: votes[no][1], ms: votes[no][2], at: votes[no][3] }));
}

/** Odpověď týmu platí, jen když se neliší. Kdo dal Nevím nebo neodpověděl, nechává to na druhém. */
function teamChoice_(game, team) {
  const real = teamVotes_(game, team).filter((v) => v.choice >= 0);
  return real.length && real.every((v) => v.choice === real[0].choice) ? real[0].choice : null;
}

function split_(game, team) {
  return teamChoice_(game, team) === null && teamVotes_(game, team).some((v) => v.choice >= 0);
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
  const awaited = game.awaited.filter((no) => game.players[no].team === team);
  if (!awaited.length) return { choice: null, ms: 0 };
  const votes = teamVotes_(game, team);
  if (item_(game.step).kind === "solo") return votes.length === awaited.length ? { choice: null, ms: 0 } : null;
  const agreed = agreedAt_(game, team);
  if (agreed === null || now < game.start + agreed + LOCK) return null;
  return { choice: votes.find((v) => v.choice >= 0).choice, ms: Math.min(limit_(game.step), Math.max.apply(null, votes.map((v) => v.ms)) + LOCK) };
}
