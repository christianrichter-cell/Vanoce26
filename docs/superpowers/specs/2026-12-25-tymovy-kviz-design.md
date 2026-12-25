# Týmový kvíz: zadání (25. 12. 2026)

Třetí kvíz, základ je kopie druhého kvízu (složka Kviz2). Hraje se v jedné místnosti u televize, cílem je, aby se týmy potichu radily. Není vánoční. První kvíz (/tv, /kviz) a druhý kvíz (kviz2.svatba-chk.cz) zůstanou beze změny.

## Zvažované přístupy
- **A. Každý hlasuje na svém telefonu, rozhoduje většina: vybráno uživatelem.** Hrají všichni.
- B. Jeden telefon na tým: jednodušší, ale dva lidé jen přihlížejí.
- C. Každý sám a součet bodů: nejmíň práce, ale není to týmová hra.

## Vedoucí
- Uživatel vede celý kvíz ze svého telefonu heslem jako v Kviz2 a zároveň hraje. S kapitánem to nesouvisí.
- Jen vedoucí: rozlosovat, losovat znovu, zkušební otázka, spustit okruh, další otázka, ukončit po okruhu, nová hra.
- Pozastavit a vrátit hráče: po dobu pauzy se s ním nepočítá v hlasování ani v sólo otázce.
- Uvolnit hráče: vrátí se pod stejným jménem z jakéhokoli telefonu na své místo.
- Neuznat otázku: po odhalení za ni všem týmům zruší body.

## Začátek
- Registrace přes QR a jméno, 6 až 9 hráčů, 3 týmy po 2 až 3, velikosti se liší nejvýš o jednoho.
- Losuje server, všichni vidí stejný výsledek. Televize animuje, telefon ukáže barvu týmu a spoluhráče.
- Losovat znovu lze kolikrát je potřeba až do začátku prvního okruhu, s potvrzením. Výsledek se musí lišit, jména týmů a kapitáni se určí znovu.
- Po losování vedoucí ukáže pravidla na televizi i v telefonech, nebo je přeskočí. Vrátit se k nim jde až do začátku prvního okruhu.
- Potom je zkušební otázka bez bodů. I po ní lze losovat znovu.
- Opozdilec jde do nejmenšího týmu.

## Kapitán
- Prvního vybere náhodně losování, po každém okruhu přechází na dalšího v týmu. Pozná ho server, má korunku na telefonech i televizi.
- Jen jeho telefon: jméno týmu, žolík, potvrzení většiny.
- Spoluhráč může roli převzít tlačítkem s potvrzením.
- Nerozhodný výsledek: hlas kapitána. Když kapitán nehlasoval, dřívější hlas.

## Otázka
- 5 okruhů po 10, 60 s. Hlasy spoluhráčů vidí jen ten, kdo už odpověděl. Hlas jde měnit.
- Tlačítko Nevím odkryje hlasy spoluhráčů, do většiny se nepočítá a hlasovat jde i potom. Když dají Nevím všichni, čeká se dál.
- Shoda všech: po 3 s zámek. Jinak většinu potvrdí kapitán, nebo platí stav na konci času. Všichni zamčeno: hned odhalení.
- Televize ukazuje, kdo hlasoval, ne co. Cizím týmům server hlasy neposílá.

## Body
- Správně 100, žádný bonus za rychlost.
- Sólo otázka je 5. v okruhu, 30 s, bez hlasů spoluhráčů: 100 × podíl správných v týmu.
- Žolík jednou za hru, tajně před okruhem (Zahrát, nebo Nechat si; vedoucí vidí jen to, kdo se rozhodl, a může pokračovat bez čekání), odhalí se na začátku okruhu, celý okruh dvojnásobně. Nepoužitý platí v 5. okruhu, při dřívějším konci propadá.
- Remíza na prvním místě: rozstřel ze záložní otázky, vyhrává první správně zamčený tým, hrají jen týmy v remíze. Když nerozhodne ani druhá záložní otázka, vítězství se dělí.
- Vyznamenání podle prvního hlasu: nejlepší hráč každého týmu, „měl pravdu, ale přehlasovali ho“.

## Obsah a vzhled
- Okruhy: Česko, Sport, Film a seriály, Příroda a zvířata, Všehochuť (v tomto pořadí). Obtížnost stoupá, dvě poslední těžké. K tomu záložní otázky.
- Otázky ani odpovědi neukazovat uživateli, hraje taky. Jen ukázky, které ve hře nebudou. Do repozitáře nepatří.
- Fotky ke každému okruhu a otázce bez nápovědy, dvě skladby na okruh, oficiální přehrávač YouTube.
- Tmavě modrá a zlatá místo zelené a červené, žárovky zůstávají. Po okruhu pořadí a pauza, po třetím okruhu delší.

## Technika
- Bez nové DNS: vanoce.svatba-chk.cz/tv3 a /kviz3 ve stávajícím repozitáři Vanoce26. Vlastní samostatný Apps Script.
- Limity Googlu (ověřeno 25. 12. 2026): 9 kB na vlastnost, 50 000 čtení a zápisů vlastností denně, 30 souběžných běhů, mezipaměť 100 kB na položku nejdéle 6 hodin.
- Před nasazením zkouška celé hry s devíti simulovanými telefony.
