// Jednoduché počty na vyzkoušení kvízu na vlastním počítači. Okruhů i otázek je stejně jako naostro, aby seděly fotky a hudba.
const names = ["České pohádky", "Vánoce ve světě", "Postavy a hlášky", "Zákulisí filmů", "Harry Potter"];
module.exports = names.map((name, t) => ({
  name,
  questions: Array.from({ length: 5 }, (_, i) => {
    const a = t + 2, b = i + 1, correct = (t + i) % 4;
    return { text: `Zkouška: kolik je ${a} + ${b}?`, options: [0, 1, 2, 3].map((n) => String(a + b + n - correct)), correct, fact: "Tohle je jen zkušební otázka." };
  }),
}));
