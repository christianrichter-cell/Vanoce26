# Vánoční hlasování: návrh a postup

## Proč
Šest lidí (Chris, Káťa, Markét, Slávek, Matouš, Barča) vybere na telefonu, na co se chtějí koukat na Štědrý den 2026. Z hlasů pak Chris s Claudem sestaví program na 24. 12.

## Co to umí
- Výběr jména bez hesla. Telefon si jméno pamatuje, jde přepnout.
- 34 filmů ze `seznam-filmu.md`, vždy jeden na obrazovce: plakát, název, rok, délka, jedna věta. Kde film běží, zůstává jen v datech (`films.js`, `seznam-filmu.md`) pro sestavení programu.
- Hlas **Chci** (2), **Klidně** (1), **Je mi to jedno** (0, vědomé přeskočení), **Radši ne** (−1). Po hlasu se ukáže další film bez hlasu.
- Řetěz 34 žárovek nahoře ukazuje postup, tahem prstu nebo klepnutím se listuje filmy.
- Přehled všech plakátů s vlastními hlasy, odkud jde hlas změnit. Měnit jde i během prvního průchodu, potom se stránka vrátí na první film bez hlasu.
- V přehledu má každá skupina svůj barevný pruh. Plakát jde podržet a přetáhnout do jiné skupiny, na stránce nebo na spodní liště. Změna se hned uloží.
- Uzávěrka 23. 12. 2026 ve 20:00, kontroluje ji stránka i server.

## Soukromí výsledků
- Stránka nemá obrazovku s výsledky. Načítá jen hlasy zvoleného jména, aby šlo pokračovat na jiném zařízení.
- Server vrací jen hlasy jednoho jména, pořadí a souhrn nikdy. Ty jsou jen v soukromé tabulce Google.
- Pravda je v tabulce, telefon drží kopii a neodeslané změny. Posílají se jen změněné hlasy.
- Kdo má odkaz, může vybrat kterékoliv jméno, vidět jeho hlasy a měnit je. To je vědomá cena za přihlášení bez hesla.

## Zvažované cesty
1. **GitHub Pages + tabulka Google (zvoleno):** stejně funguje svatební web, není potřeba nový účet a tabulka je soukromá.
2. GitHub Pages + Supabase: rychlejší, ale další účet.
3. Jen GitHub: neumí bezpečně ukládat hlasy bez přihlášení.

## Vzhled
- Barvy: smrková `#10352A`, hluboká smrková `#0B271F`, sníh `#F3F7F4`, mech `#A9C4B5`, svíčka `#F6C453`, jeřabina `#C8323C`.
- Písmo: Bellota na nadpisy, Bellota Text na zbytek.
- Jediná výrazná věc je vánoční řetěz, který se hlasováním rozsvěcí. Jména visí jako baňky.
- Žádný text nesmí přetéct na šířce 320 až 1280 px ani při zvětšeném písmu.
- Plakáty se načítají odkazem, v repozitáři uložené nejsou. Když se plakát nenačte, je místo něj název filmu.

## Soubory
| Soubor | Úloha |
|---|---|
| `index.html`, `style.css`, `app.js` | Stránka |
| `films.js` | Data 34 filmů |
| `config.js` | Adresa skriptu a uzávěrka |
| `apps-script/Code.gs` | Ukládání hlasů do tabulky |
| `tests/` | Testy skriptu, dat a stránky, místní server |

## Na co si dát pozor
- Výpadek připojení: hlas zůstane v telefonu a pošle se znovu.
- Rychlé klepání: odesílá se po jednom požadavku, vždy s posledním stavem.
- Dva lidé na jednom telefonu: hlasy se drží zvlášť podle jména.
- Dva lidé hlasují naráz: server zápisy řadí zámkem.
- Neznámé jméno, neexistující film nebo hlas po uzávěrce: server je odmítne.
