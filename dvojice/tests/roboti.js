// Roboti pro místní zkoušku: sami se přihlásí, hlasují, radí se s parťákem a domlouvají se na žolíkovi.
const NAMES = ["Robot Ája", "Robot Bob", "Robot Cyril", "Robot Dana", "Robot Emil", "Robot Fany", "Robot Gusta"];
module.exports = function robots(google) {
  const ask = (m) => JSON.parse(google.doPost({ postData: { contents: JSON.stringify(m) } }).text);
  const bots = NAMES.map((name, i) => ({ name, id: "b0b0" + String(i).padStart(12, "0"), plan: {} }));
  const human = (v, no) => !NAMES.includes((v.players.find((p) => p.no === no) || {}).name);
  return setInterval(() => bots.forEach((bot) => {
    const v = ask({ quiz: "state", id: bot.id }).state, now = Date.now(), send = (quiz, more) => ask({ quiz, id: bot.id, game: v.game, step: v.step, ms: now - v.start, ...more });
    // Uvolněný nebo odebraný robot se do stejné hry nevrací.
    if (!v.me) { if (v.phase === "signup" && bot.game !== v.game) { bot.game = v.game; ask({ quiz: "join", id: bot.id, name: bot.name }); } return; }
    if (v.phase === "break" && !v.teams[v.me.team].decided && Math.random() < 0.2) {
      const { plan, members } = v.teams[v.me.team];
      // Návrh parťáka robot potvrdí. Sám navrhuje, jen když je ve dvojici s robotem.
      if (plan && plan.no !== v.me.no) send("joker", { topic: v.topicNo, play: plan.play });
      else if (!plan && !members.some((no) => human(v, no))) send("joker", { topic: v.topicNo, play: Math.random() < 0.3 });
    }
    if (v.phase !== "question" || v.out || now < v.start) return;
    if (bot.plan.step !== v.step + v.start) bot.plan = { step: v.step + v.start, at: v.start + 2000 + Math.random() * 9000 };
    if (v.mine === null) { if (now > bot.plan.at) send("vote", { choice: v.kind !== "solo" && Math.random() < 0.15 ? -1 : Math.floor(Math.random() * 4) }); return; }
    if (v.kind === "solo" || now < bot.plan.at + 4000) return;
    // Po chvíli se přidá k člověku. Ve dvojici robotů ustoupí ten s vyšším číslem, občas nikdo.
    const people = v.teams[v.me.team].members.filter((no) => human(v, no));
    const said = people.map((no) => (v.mates || {})[no]).filter((c) => c >= 0);
    const wanted = said.length ? said[0] : people.length || v.me.no % 5 === 0 ? null : Object.keys(v.mates || {}).filter((no) => Number(no) < v.me.no && v.mates[no] >= 0).map((no) => v.mates[no])[0];
    if (wanted !== null && wanted !== undefined && wanted !== v.mine && Math.random() < 0.3) send("vote", { choice: wanted });
  }), 1000);
};
