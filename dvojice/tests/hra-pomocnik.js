// Společné pro testy serveru: vlastní hodiny a zkratky pro hráče i vedoucího.
const load = require("./fake-google.js");
let t = 1e12; Date.now = () => t;
const uid = (n) => String(n).padStart(16, "0");
module.exports = function start(count = 8, { draw = true, questions } = {}) {
  const g = load("tajneheslo", { questions }), s = { g, uid };
  s.ask = (m) => JSON.parse(g.doPost({ postData: { contents: JSON.stringify(m) } }).text);
  s.state = (n) => s.ask({ quiz: "state", id: n && uid(n) }).state;
  s.host = (action, more) => { const v = s.state(); return s.ask({ quiz: "host", password: "tajneheslo", action, game: v.game, step: v.step, draws: v.draws, ...more }); };
  s.join = (n, name) => s.ask({ quiz: "join", id: uid(n), name: name || "Hráč " + n });
  s.send = (n, quiz, more) => { const v = s.state(); return s.ask({ quiz, id: uid(n), game: v.game, step: v.step, ms: Math.max(0, t - v.start), ...more }); };
  s.vote = (n, choice, more) => s.send(n, "vote", { choice, ...more });
  s.wait = (ms) => { t += ms; };
  s.now = () => t;
  s.open = () => { t = s.state().start + 100; };
  s.next = () => s.host("next");
  s.members = (team) => s.state().teams[team].members;
  s.scores = () => [...g.scores()];
  // Celý tým odpoví stejně, null nechá tým bez odpovědi.
  s.play = (choices) => {
    s.open();
    choices.forEach((c, team) => { if (c !== null) s.members(team).forEach((n) => { t += 10; s.vote(n, c); }); });
    t += 3100; if (s.state().phase === "question") t = s.state().end + 4100;
    return s.state();
  };
  // Celá dvojice zahraje žolíka, nebo si ho nechá.
  s.joker = (team, play = true) => { const topic = s.state().topicNo; s.members(team).forEach((n) => s.send(n, "joker", { topic, play })); };
  s.goto = (step, choices = [null, null, null, null]) => { let guard = 0; while (s.state().step !== step) { if (guard++ > 130) throw new Error("nedošlo na " + step + ", je " + s.state().step); if (s.state().phase === "question") s.play(choices); s.next(); } };
  t += 1000; s.host("reset");
  for (let n = 1; n <= count; n++) s.join(n);
  if (draw && count >= 7) s.host("draw");
  return s;
};
module.exports.run = (tests) => {
  let bad = 0;
  for (const [name, f] of Object.entries(tests)) try { f(); console.log("ok  ", name); } catch (e) { bad++; console.log("CHYBA", name, "\n", e.stack.split("\n").slice(0, 7).join("\n ")); }
  console.log(bad ? `${bad} neprošlo` : `Všech ${Object.keys(tests).length} prošlo`); process.exit(bad ? 1 : 0);
};
