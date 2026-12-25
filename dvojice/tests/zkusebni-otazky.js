// Jednoduché počty na vyzkoušení na vlastním počítači. Skutečné otázky v repozitáři nejsou.
const names = ["Jídlo a pití", "Cestování a svět", "Hudba", "Knihy, pohádky a mytologie", "Vesmír a kosmonautika"];
const sum = (a, b, correct, label) => ({ text: `${label}: kolik je ${a} + ${b}?`, options: [0, 1, 2, 3].map((n) => String(a + b + n - correct)), correct, fact: "Tohle je jen zkušební otázka." });
module.exports = {
  trial: sum(1, 1, 1, "Na zkoušku"),
  topics: names.map((name, t) => ({ name, questions: Array.from({ length: 10 }, (_, i) => sum(t + 3, i + 1, (t + i) % 4, "Zkouška")) })),
  spare: [sum(20, 20, 2, "Rozstřel"), sum(30, 30, 0, "Rozstřel")],
};
