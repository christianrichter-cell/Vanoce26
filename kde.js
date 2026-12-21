// Kde který film najít. Ověřeno 20. 12. 2026: program 80 stanic z tv.seznam.cz od 17. do 25. 12., online nabídka přes JustWatch
// a stránky Netflixu, HBO Max a Oneplay. Ukazuje se jen na stránce /program.
// tv: [začátek, konec, stanice], čas v minutách od půlnoci na 24. 12., takže 23. 12. ve 20:10 je -230.
// file: počítá se se staženým souborem, na Netflixu, HBO Max ani Oneplay film není.
const PLACES = {
  1: { // Tři oříšky pro Popelku
    online: [["Oneplay", "https://www.oneplay.cz/film/720-tri-orisky-pro-popelku"]],
    tv: [[1240, 1325, "ČT1"]],
  },
  2: { // Pyšná princezna
    online: [["Oneplay", "https://www.oneplay.cz/film/4029-pysna-princezna"]],
    tv: [[1015, 1110, "Prima"]],
  },
  3: { // Princezna se zlatou hvězdou
    online: [["Oneplay", "https://www.oneplay.cz/film/4102-princezna-se-zlatou-hvezdou"]],
    tv: [[1005, 1105, "Nova"]],
  },
  4: { // Byl jednou jeden král…
    online: [["Oneplay", "https://www.oneplay.cz/film/4023-byl-jednou-jeden-kral"]],
    tv: [[850, 950, "ČT1"], [1200, 1305, "CS Film"]],
  },
  5: { // Šíleně smutná princezna
    online: [["Oneplay", "https://www.oneplay.cz/film/717-silene-smutna-princezna"]],
    tv: [[955, 1043, "ČT1"]],
  },
  6: { // Princ a Večernice
    online: [["Oneplay", "https://www.oneplay.cz/film/713-princ-a-vecernice"]],
    tv: [[1110, 1215, "Prima"]],
  },
  7: { // Nesmrtelná teta
    online: [["Oneplay", "https://www.oneplay.cz/film/1211-nesmrtelna-teta"]],
    tv: [[555, 655, "ČT1"]],
  },
  8: { // Lotrando a Zubejda
    online: [],
    tv: [[655, 760, "ČT1"]],
  },
  9: { // Princ Bajaja
    online: [["Oneplay", "https://www.oneplay.cz/film/714-princ-bajaja"]],
    tv: [[545, 640, "Nova"]],
  },
  10: { // Honza málem králem
    online: [["Oneplay", "https://www.oneplay.cz/film/703-honza-malem-kralem"]],
    tv: [[1105, 1210, "Nova"]],
  },
  11: { // Tři bratři
    online: [["Netflix", "https://www.netflix.com/title/81191279"], ["HBO Max", "https://play.hbomax.com/show/cf8fd794-5621-4749-938e-09d8c4e5de26"], ["Oneplay", "https://www.oneplay.cz/film/2336-tri-bratri"]],
    tv: [[1110, 1200, "FilmBox+ One"], [1210, 1315, "Nova"]],
  },
  12: { // Zlatovláska
    online: [["Oneplay", "https://www.oneplay.cz/film/54137-zlatovlaska"]],
    tv: [[740, 880, "Nova"]],
  },
  13: { // Obušku, z pytle ven!
    online: [["Oneplay", "https://www.oneplay.cz/film/4044-obusku-z-pytle-ven"]],
    tv: [[615, 690, "CS Film"]],
  },
  14: { // Anděl Páně
    online: [["Netflix", "https://www.netflix.com/title/81192011"], ["HBO Max", "https://play.hbomax.com/show/4dee8fe8-210a-492d-9ba6-2751c4345290"], ["Oneplay", "https://www.oneplay.cz/film/2753-andel-pane"]],
    tv: [[-230, -135, "ČT1"]],
  },
  15: { // Dařbuján a Pandrhola
    online: [["Oneplay", "https://www.oneplay.cz/film/4035-darbujan-a-pandrhola"]],
    tv: [[-375, -270, "Nova"], [2210, 2310, "Nova"], [2280, 2365, "CS Film"]],
  },
  16: { // Největší zázrak
    online: [],
    tv: [[-4550, -4445, "ČT1"]],
  },
  17: { // Princezna stokrát jinak
    online: [["Oneplay", "https://www.oneplay.cz/film/319717-princezna-stokrat-jinak"]],
    tv: [[-7420, -7265, "Nova"], [-1930, -1785, "Nova"]],
  },
  18: { // S čerty nejsou žerty
    online: [["Oneplay", "https://www.oneplay.cz/film/715-s-certy-nejsou-zerty"]],
    tv: [],
  },
  19: { // Anděl Páně 2
    online: [["Netflix", "https://www.netflix.com/title/81192828"], ["HBO Max", "https://play.hbomax.com/show/1c2742aa-5903-472f-908c-29ba4243d776"], ["Oneplay", "https://www.oneplay.cz/film/4494-andel-pane-2"]],
    tv: [[2650, 2745, "ČT1"]],
  },
  20: { // Princezna zakletá v čase
    online: [["Netflix", "https://www.netflix.com/title/81453965"], ["HBO Max", "https://play.hbomax.com/show/c882d3ea-0dc6-4742-8184-f759a0305d6a"]],
    tv: [],
  },
  21: { // Pelíšky
    online: [["Netflix", "https://www.netflix.com/title/81191327"], ["HBO Max", "https://play.hbomax.com/show/2810303f-aaff-4b54-aa59-db0d944c010c"], ["Oneplay", "https://www.oneplay.cz/film/2230-pelisky"]],
    tv: [[-1680, -1560, "CS Film"], [-240, -115, "FilmBox+ One"], [720, 840, "CS Film"], [1325, 1440, "ČT1"], [2725, 2855, "FilmBox+ One"]],
  },
  22: { // S tebou mě baví svět
    online: [["Netflix", "https://www.netflix.com/title/81289304"], ["Oneplay", "https://www.oneplay.cz/film/716-s-tebou-me-bavi-svet"]],
    tv: [[-230, -120, "Televize Seznam"], [975, 1080, "Televize Seznam"]],
  },
  23: { // Ať žijí duchové!
    online: [["Oneplay", "https://www.oneplay.cz/film/701-at-ziji-duchove"]],
    tv: [[-1670, -1545, "Televize Seznam"], [2420, 2530, "Televize Seznam"]],
  },
  24: { // Sám doma
    online: [],
    tv: [[1215, 1340, "Prima"]],
  },
  25: { // Grinch
    online: [["Netflix", "https://www.netflix.com/title/60000901"], ["Oneplay", "https://www.oneplay.cz/film/155069-grinch"]],
    tv: [[-4560, -4440, "Nova Cinema"], [-3500, -3385, "Nova Cinema"], [1080, 1200, "Nova Cinema"]],
  },
  26: { // Láska nebeská
    online: [["Oneplay", "https://www.oneplay.cz/film/10800-laska-nebeska"]],
    tv: [[1315, 1470, "Nova"]],
  },
  27: { // Vánoční skřítek
    online: [],
    tv: [[-4675, -4560, "Nova Cinema"], [710, 820, "Nova Cinema"]],
  },
  28: { // Shrek
    online: [["Netflix", "https://www.netflix.com/title/60020686"]],
    tv: [[880, 980, "Nova"], [1815, 1910, "Nova"]],
  },
  29: { // Polární expres
    online: [["Netflix", "https://www.netflix.com/title/70011200"]],
    tv: [[-1680, -1565, "Nova Cinema"], [-590, -485, "Nova Cinema"], [1980, 2090, "Nova Cinema"]],
  },
  30: { // Prázdniny
    online: [["Netflix", "https://www.netflix.com/title/70045854"], ["Oneplay", "https://www.oneplay.cz/film/176386-prazdniny"]],
    tv: [[-6210, -6030, "Nova"], [-2305, -2145, "Nova"]],
  },
  31: { // Klaus
    online: [["Netflix", "https://www.netflix.com/title/80183187"]],
    tv: [],
  },
  32: { // Harry Potter a Kámen mudrců
    online: [["HBO Max", "https://play.hbomax.com/show/4b990c5d-38ab-4daf-8092-2617cbc6d062"]],
    tv: [],
  },
  33: { // Sám doma 2: Ztracen v New Yorku
    online: [],
    tv: [[2655, 2790, "Prima"]],
    file: true,
  },
  34: { // Smrtonosná past
    online: [],
    tv: [],
    file: true,
  },
  35: { // Pretty Woman, v Česku ho streamuje jen Disney+
    online: [],
    tv: [[-225, -85, "Prima"]],
  },
  potter: { // nový seriál Harry Potter, díly 1 a 2
    online: [["HBO Max", "https://play.hbomax.com/"]],
    tv: [[1980, 2100, "HBO"]],
    from: 1980,
  },
};
if (typeof module !== "undefined") module.exports = { PLACES };
