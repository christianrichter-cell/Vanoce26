const CONFIG = {
  // Sem patří adresa webové aplikace z Apps Scriptu (končí na /exec).
  ENDPOINT: "",
  DEADLINE: "2026-12-23T20:00:00+01:00",
  PEOPLE: ["Chris", "Káťa", "Markét", "Slávek", "Matouš", "Barča"],
};
// Při vývoji na vlastním počítači se hlasy posílají jen místnímu testovacímu serveru.
if (typeof location !== "undefined" && location.hostname === "localhost") CONFIG.ENDPOINT = "/exec";
if (typeof module !== "undefined") module.exports = { CONFIG };
