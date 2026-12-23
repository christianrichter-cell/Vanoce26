// Jednoduché otázky na vyzkoušení kvízu na vlastním počítači. S opravdovým kvízem nemají nic společného.
const q = (text, options, correct, fact) => ({ text, options, correct, fact });
module.exports = [
  { name: "Počítání", questions: [q("Kolik je 2 + 2?", ["3", "4", "5", "22"], 1, "Na prstech to vyjde taky."), q("Kolik má týden dní?", ["5", "6", "7", "8"], 2, "A pátek je jen jeden.")] },
  { name: "Barvy", questions: [q("Jakou barvu má tráva?", ["Zelenou", "Modrou", "Růžovou", "Černou"], 0, "Aspoň v létě."), q("Jakou barvu má banán?", ["Fialovou", "Modrou", "Šedou", "Žlutou"], 3, "Nezralý bývá zelený.")] },
  { name: "Zvířata", questions: [q("Které zvíře štěká?", ["Kočka", "Kapr", "Pes", "Slepice"], 2, "Kapr mlčí i ve vaně."), q("Kolik nohou má kočka?", ["2", "4", "6", "8"], 1, "A devět životů.")] },
  { name: "Vánoce", questions: [q("Kdo u nás nosí dárky?", ["Ježíšek", "Zajíček", "Pošťák", "Krteček"], 0, "Pošťák jen ty z internetu."), q("Kolikátého je Štědrý den?", ["6. prosince", "31. prosince", "1. ledna", "24. prosince"], 3, "To je zítra!")] },
];
