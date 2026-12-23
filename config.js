const CONFIG = {
  // Sem patří adresa webové aplikace z Apps Scriptu (končí na /exec).
  ENDPOINT: "https://script.google.com/macros/s/AKfycby-eMsumSQzubr1RDUXVCI-asy2G48D-49_YFcNrKUiCTuZdr6CdmP2v_o9b7tVHIrH/exec",
  DEADLINE: "2026-12-23T12:00:00+01:00",
  PEOPLE: ["Chris", "Káťa", "Markét", "Slávek", "Matouš", "Barča"],
};
// Při vývoji na vlastním počítači a v domácí síti se hlasy posílají jen místnímu testovacímu serveru.
if (typeof location !== "undefined" && /^(localhost|10\.[\d.]+|192\.168\.[\d.]+|172\.(1[6-9]|2\d|3[01])\.[\d.]+)$/.test(location.hostname)) CONFIG.ENDPOINT = "/exec";
if (typeof module !== "undefined") module.exports = { CONFIG };
