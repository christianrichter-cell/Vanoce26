// id, název, rok, délka v minutách, jedna věta, plakát (číslo na images.justwatch.com, nebo celá adresa). Kde film pustit je v kde.js.
// Délky bez reklam, ověřeno 20. 12. 2026: verze na Oneplay a HBO Max (z více verzí ta delší), jinak ČSFD.
const FILMS = [
  { id: 1, title: "Tři oříšky pro Popelku", year: 1973, min: 85, text: "Popelka, kouzelné oříšky a princ, který ji musí nejdřív dohonit v zasněženém lese.", poster: "161221069" },
  { id: 2, title: "Pyšná princezna", year: 1952, min: 88, text: "Král Miroslav se převlékne za zahradníka, aby pyšnou Krasomilu naučil pokoře.", poster: "328607820" },
  { id: 3, title: "Princezna se zlatou hvězdou", year: 1959, min: 78, text: "Princezna uteče před krutým Kazisvětem v myším kožíšku a schová se v cizí kuchyni.", poster: "311481136" },
  { id: 4, title: "Byl jednou jeden král…", year: 1954, min: 98, text: "Jan Werich jako král, který až bez soli pochopí, jak ho má nejmladší dcera ráda.", poster: "161230163" },
  { id: 5, title: "Šíleně smutná princezna", year: 1968, min: 84, text: "Zpívaná pohádka o princi a princezně, kteří se odmítají vzít na povel.", poster: "161576003" },
  { id: 6, title: "Princ a Večernice", year: 1978, min: 79, text: "Princ Velen hledá svoji Večernici a pomáhají mu Slunečník, Měsíčník a Větrník.", poster: "305338099" },
  { id: 7, title: "Nesmrtelná teta", year: 1993, min: 98, text: "Jiřina Bohdalová jako Závist, která zamíchá sporem mezi Rozumem a Štěstím.", poster: "163769636" },
  { id: 8, title: "Lotrando a Zubejda", year: 1996, min: 100, text: "Až moc slušný syn loupežníka se vydá léčit princeznu do daleké Solimánie.", poster: "324020004" },
  { id: 9, title: "Princ Bajaja", year: 1971, min: 79, text: "Princ se vydává za němého zahradníka a tajně bojuje s drakem o princeznu.", poster: "161757855" },
  { id: 10, title: "Honza málem králem", year: 1977, min: 86, text: "Líný Honza vyrazí do světa a se štěstím proplouvá z jednoho průšvihu do druhého.", poster: "196717260" },
  { id: 11, title: "Tři bratři", year: 2014, min: 87, text: "Tři bratři hledají nevěsty a propadnou se rovnou do známých pohádek. Hudba Uhlíř a Svěrák.", poster: "178475948" },
  { id: 12, title: "Zlatovláska", year: 2025, min: 117, text: "Nové zpracování pohádky o Jiříkovi, který rozumí řeči zvířat.", poster: "333379075" },
  { id: 13, title: "Obušku, z pytle ven!", year: 1955, min: 70, text: "Ubrousek, beránek a obušek, který umí srovnat každého nepoctivého hostinského.", poster: "310571970" },
  { id: 14, title: "Anděl Páně", year: 2005, min: 92, text: "Nešikovný anděl Petronel musí na Zemi napravit hříšníka a čert Uriáš mu to nijak neulehčuje.", poster: "112333393" },
  { id: 15, title: "Dařbuján a Pandrhola", year: 1959, min: 80, text: "Chudý Dařbuján má za kmotra Smrťáka a bohatý Pandrhola ho zavře do sudu.", poster: "240319618" },
  { id: 16, title: "Největší zázrak", year: 2025, min: 101, text: "Nepovedený čaroděj, krásná princezna a pekař, který se svým životem není spokojený.", poster: "https://ctfs.ceskatelevize.cz/img/khN2DpfuXFF254hh6go9edypDiCkli9zJvid6N5HSzM/rs:fit:640:544/sh:0.5/plain/s3/porady-s3/684acff60c744e39b30ac104/heroMobile/nejvetsi-zazrak.8628c.jpg" },
  { id: 17, title: "Princezna stokrát jinak", year: 2026, min: 116, text: "Úplně nová česká pohádka, letos poprvé.", poster: "346738726" },
  { id: 18, title: "S čerty nejsou žerty", year: 1984, min: 91, text: "Mlynářův syn Petr přijde o mlýn a skončí v pekle, odkud si čerti chodí pro zlou Dorotu.", poster: "346461904" },
  { id: 19, title: "Anděl Páně 2", year: 2016, min: 99, text: "Petronel s Uriášem spadnou na Zemi zrovna v předvečer svatého Mikuláše.", poster: "252892821" },
  { id: 20, title: "Princezna zakletá v čase", year: 2020, min: 115, text: "Princezna Ellena prožívá svoje dvacáté narozeniny pořád dokola, dokud nezlomí kletbu.", poster: "243650256" },
  { id: 21, title: "Pelíšky", year: 1999, min: 116, text: "Dvě rodiny, jedna vila, umělohmotné lžičky a Vánoce na konci šedesátých let.", poster: "240089967" },
  { id: 22, title: "S tebou mě baví svět", year: 1982, min: 83, text: "Tři tátové vyrazí na chalupu a místo klidu jim na krk spadnou všechny děti.", poster: "124631058" },
  { id: 23, title: "Ať žijí duchové!", year: 1977, min: 82, text: "Děti opravují zříceninu hradu a pomáhá jim rytíř Brtník s parádními písničkami.", poster: "303967590" },
  { id: 24, title: "Sám doma", year: 1990, min: 103, text: "Kevina zapomenou doma a dva zloději zjistí, že si vybrali špatný barák.", poster: "112887319" },
  { id: 25, title: "Grinch", year: 2000, min: 104, text: "Jim Carrey jako zelený morous, který chce celému městečku ukrást Vánoce.", poster: "159678002" },
  { id: 26, title: "Láska nebeská", year: 2003, min: 130, text: "Několik londýnských příběhů o lásce, které se propletou těsně před Vánoci.", poster: "240377808" },
  { id: 27, title: "Vánoční skřítek", year: 2003, min: 97, text: "Will Ferrell vyrostl mezi skřítky a v New Yorku hledá svého skutečného tátu.", poster: "301531135" },
  { id: 28, title: "Shrek", year: 2001, min: 90, text: "Zlobr, ukecaný oslík a princezna, která má k pohádkové princezně dost daleko.", poster: "125457870" },
  { id: 29, title: "Polární expres", year: 2004, min: 100, text: "Noční vlak veze děti na severní pól přímo za Santou.", poster: "110324730" },
  { id: 30, title: "Prázdniny", year: 2006, min: 138, text: "Dvě ženy si na Vánoce vymění domy a obě tam najdou víc, než čekaly.", poster: "359274199" },
  { id: 31, title: "Klaus", year: 2019, min: 96, text: "Rozmazlený pošťák a samotářský truhlář omylem odstartují tradici vánočních dárků.", poster: "157065274" },
  { id: 32, title: "Harry Potter a Kámen mudrců", year: 2001, min: 153, text: "První rok v Bradavicích, včetně Vánoc ve Velké síni.", poster: "177293033" },
  { id: 33, title: "Sám doma 2: Ztracen v New Yorku", year: 1992, min: 120, text: "Kevin nastoupí do špatného letadla a v New Yorku potká staré známé zloděje.", poster: "112887259" },
  { id: 34, title: "Smrtonosná past", year: 1988, min: 132, text: "Bruce Willis, vánoční večírek a mrakodrap plný teroristů.", poster: "178728147" },
  // Přidáno 21. 12. až po hlasování: hlasuje se jen o filmech bez extra, tenhle jde jen do programu.
  { id: 35, title: "Pretty Woman", year: 1990, min: 119, text: "Julia Roberts, Richard Gere a nákupy na Rodeo Drive, na které se nezapomíná.", poster: "297630449", extra: true },
];

// Plakáty k blokům, které nejsou film. Seriál: oficiální plakát HBO „New series Dec 25“ z TMDB.
const BLOCK_POSTERS = { potter: "https://image.tmdb.org/t/p/w342/AcVckVxfN169mGOgQGYe983KT1C.jpg" };
const VOTE_FILMS = FILMS.filter((f) => !f.extra);

if (typeof module !== "undefined") module.exports = { FILMS, VOTE_FILMS, BLOCK_POSTERS };
