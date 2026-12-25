# Týmový kvíz: plán projektu

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kvíz pro tři týmy v jedné místnosti: 5 okruhů po 10 otázkách, tým se potichu radí a rozhoduje většina.

**Architecture:** Statické stránky `/tv3` a `/kviz3` na stávajícím webu, vlastní samostatný Google Apps Script. Fáze hry se počítá z času jako u druhého kvízu, nikde neběží časovač. Všechno nové je ve složce `tymy/`, kromě dvou stránek v kořeni.

**Tech Stack:** HTML, CSS a JavaScript bez knihoven, Google Apps Script, GitHub Pages, testy v Node a Playwright.

**Spec:** [docs/superpowers/specs/2026-12-25-tymovy-kviz-design.md](../specs/2026-12-25-tymovy-kviz-design.md)

## Přehled pro Chrise

| Etapa | Co vznikne | Co je potřeba od tebe |
|---|---|---|
| 1. Hra (úkoly 1 až 8) | Místní verze se zkušebními otázkami | Vyzkoušet losování, hlasování, kapitány a žolíka |
| 2. Obsah (úkoly 9 a 10) | 50 otázek, 1 zkušební, 2 záložní, fotky a hudba | Nic, otázky neuvidíš |
| 3. Zveřejnění (úkol 11) | `/tv3` a `/kviz3` živě | Říct „Zveřejnit“ a založit nový skript s heslem |

## Global Constraints

- Stávající stránky, `apps-script/` a `tests/` v kořeni se nemění. `tests/fake-google.js` a `tests/server.test.js` mají cizí neuložené změny: nesahat, necommitovat.
- Kviz2 se jen čte.
- Otázky a odpovědi nesmí do repozitáře, do chatu ani do názvů souborů. Uživatel hraje taky.
- Práce ve větvi `tymovy-kviz`. Push a sloučení do `main` až po pokynu „Zveřejnit“, protože push do `main` je zveřejnění.
- Commit přidává jen vyjmenované soubory. Patička: `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- 3 týmy po 2 až 3, hráčů 6 až 9, jméno hráče nejvýš 12 znaků, jméno týmu nejvýš 16.
- Otázka 60 s, sólo (pátá v okruhu) 30 s, zámek po shodě 3 s. Správně 100 bodů, bez bonusu za rychlost.
- Správná odpověď, hlasy cizího týmu a cizí žolík smí ze serveru až po odhalení.
- Přehrávač YouTube je vidět, nezakrytý a má aspoň 200 × 200 px. Hudba se nestahuje.
- Texty česky, bez vánočních motivů. Televize musí fungovat ve starším prohlížeči Samsung.

## Review Focus

- Telefon vypadne uprostřed otázky: tým nesmí uvíznout, nejpozději po limitu a rezervě přijde odhalení (úkol 3).
- Pauza hráče nebo převzetí kapitána po odhalení: už spočítané body se nesmí změnit (úkol 4).
- Dvojí klepnutí vedoucího na Další, Losovat znovu nebo Ukončit: provede se jen jednou (úkoly 2 a 4).
- Uvolněné jméno: starý telefon už nehlasuje a nový má tým, kapitána i statistiky původního hráče (úkol 2).
- Mezipaměť Googlu se vyprázdní během hry: stav se načte z vlastností a nic se neztratí (úkol 5).

## Soubory

| Soubor | K čemu je |
|---|---|
| `tv3.html`, `kviz3.html` | Stránky, jen načítají soubory ze `tymy/` |
| `tymy/style.css`, `tymy/kviz.css` | Vzhled: kopie z Kviz2, tmavě modrá a zlatá, barvy týmů |
| `tymy/config.js` | Adresa skriptu |
| `tymy/spojeni.js` | Dotazy na stav, hodiny, žárovky (z `kviz-spojeni.js`) |
| `tymy/kviz.js` | Telefon hráče |
| `tymy/vedouci.js` | Ovládání vedoucího na telefonu |
| `tymy/tv.js`, `tymy/losovani.js` | Televize a animace losování |
| `tymy/hudba.js`, `tymy/obrazky.js`, `tymy/fotky.html` | Hudba, fotky, autoři fotek |
| `tymy/qr.svg` | QR na `https://vanoce.svatba-chk.cz/kviz3` |
| `tymy/skript/Kod.gs` | Heslo, `doGet`, `doPost` |
| `tymy/skript/Hra.gs` | Příkazy, fáze hry, pohled pro telefony a televizi |
| `tymy/skript/Tymy.gs` | Losování, kapitáni, hlasy a zámky |
| `tymy/skript/Body.gs` | Body, žolík, rozstřel, vyznamenání |
| `tymy/skript/Ulozeni.gs` | Mezipaměť a vlastnosti |
| `tymy/skript/Otazky.gs` | Zakódované otázky, v `.gitignore` |
| `tymy/tests/` | Testy, falešný Google, místní server na portu 8028 |

## Protokol

Všechny zprávy jsou POST s polem `quiz`. `id` je náhodné číslo telefonu a nikomu se neposílá, ostatní hráče označuje veřejné pořadové číslo `no`.

| Zpráva | Pole | Kdo |
|---|---|---|
| `state` | `id` | kdokoli |
| `join` | `id, name` | hráč |
| `vote` | `id, game, step, choice (0–3, -1 = Nevím), ms` | hráč |
| `confirm` | `id, game, step` | kapitán |
| `takeover` | `id, game` | hráč týmu |
| `teamName` | `id, game, name` | kapitán |
| `joker` | `id, game, topic, play` | kapitán |
| `host` | `password, action, game, step`, u losování `draws`, u hráče `no` | vedoucí |

Akce vedoucího: `check, draw, trial, next, end, void, pause, resume, release, reset`.
Chyby: `bad request, password, locked, name, taken, full, late, not captain, few`.

Kroky (`step`): `signup`, `teams`, `trial`, `break1`…`break5`, `q0`…`q49`, `r0`, `r1`, `final`.
Fáze v pohledu (`phase`): `signup, teams, break, question, reveal, final`. Druh otázky (`kind`): `trial, team, solo, playoff`.

Uložený stav:

```js
{ id, rev, step, start, draws,
  players: { [no]: { id, name, team, paused, at } },          // id je null po uvolnění
  teams: [{ name, captain, order: [no], joker, decided }],     // joker je číslo okruhu nebo 0
  awaited: { [step]: [no] },                                  // s kým se u otázky počítá
  votes: { [step]: { [no]: [first, choice, ms, at] } },
  confirmed: { [step]: { [team]: [choice, ms] } },
  results: { [step]: [[choice, points], …] }, voided: [step] }
```

---

### Task 1: Základ projektu

**Files:** Create: `tv3.html`, `kviz3.html`, `tymy/style.css`, `tymy/kviz.css`, `tymy/config.js`, `tymy/spojeni.js`, `tymy/qr.svg`, `tymy/skript/Kod.gs`, `tymy/tests/{fake-google,dev-server,zkusebni-otazky}.js`. Modify: `.gitignore`, `.claude/launch.json`.

**Interfaces:**
- Produces: `load(password, { quick, real, questions })` vrací `{ doGet, doPost, properties, cache }`; `create(options)` vrací server; `QUIZ` z `spojeni.js` se stejným rozhraním jako v Kviz2.
- Formát otázek: `{ trial: Q, topics: [{ name, questions: [Q × 10] } × 5], spare: [Q, Q] }`, kde `Q = { text, options: [4], correct, fact }`.

- [ ] Vytvořit větev `tymovy-kviz` a zkontrolovat, že `git status` ukazuje jen dvě cizí změny a soubory tohoto plánu.
- [ ] Do `.gitignore` přidat `tymy/skript/Otazky.gs` a `tymy/tests/out/`. Ověřit: `git check-ignore tymy/skript/Otazky.gs` soubor vypíše.
- [ ] Zkopírovat společné soubory z Kviz2, klíče v telefonu pojmenovat `kviz3-*`. Barvy: pozadí `#101B3D`, zlatá `#F6C453`, týmy `#4C8DFF` Modří, `#FF8A3D` Oranžoví, `#B07CFF` Fialoví.
- [ ] Zkušební otázky jsou jen jednoduché počty. Falešný Google umí i `CacheService` a hlídá 9 000 bajtů na vlastnost a 100 000 na položku mezipaměti.
- [ ] Vygenerovat QR a dekódovat ho. Očekávání: přesně `https://vanoce.svatba-chk.cz/kviz3`.
- [ ] Přidat `kviz3-zkouska` do `.claude/launch.json` (port 8028, `--wifi`), spustit a ověřit 200 pro `/tv3` i `/kviz3`.
- [ ] Commit.

### Task 2: Registrace, losování a kapitáni

**Files:** Create: `tymy/skript/Hra.gs`, `tymy/skript/Tymy.gs`, `tymy/tests/tymy.test.js`.

**Interfaces:**
- Produces: `quiz_(data)`, `join_(game, id, name, now)`, `draw_(game)`, `rotate_(game)`, `takeover_(game, no)`, `active_(game, team) → [no]`, `view_(game, id, now)`. V pohledu: `me: { no, name, team, captain } | null`, `players: [{ no, name, team, paused }]`, `teams: [{ name, captain, members: [no] }]`.

- [ ] Napsat testy, které selžou:
  - velikosti týmů: 6 → 2,2,2; 7 → 3,2,2; 8 → 3,3,2; 9 → 3,3,3; pět hráčů vrátí `few`, desátý `full`
  - 50 opakovaných losování: rozdělení je pokaždé jiné než předchozí, `draws` stoupne o jedna, jména týmů se vrátí na výchozí
  - stejný požadavek `draw` se stejným `draws` podruhé nic nezmění (klient posílá `draws`, které viděl)
  - losovat znovu jde i po zkušební otázce a v `break1`, od začátku `q0` ne; rozhodnutí o žolíkovi se smaže
  - kapitán je vždy člen svého týmu, jméno týmu od nekapitána vrátí `not captain`
  - `rotate_` projde `order`, přeskočí pozastavené a po posledním začne znovu
  - převzetí kapitána projde jen členovi stejného týmu
  - opozdilec dostane nejmenší tým, při stejné velikosti první
  - uvolněný hráč: stejné jméno z nového telefonu dostane stejné `no`, tým i kapitána; starý telefon má `me: null`; obsazené jméno bez uvolnění vrátí `taken`
  - v pohledu není nikde `id` telefonu
- [ ] Spustit `node tymy/tests/tymy.test.js`. Očekávání: selže.
- [ ] Napsat funkce. Míchání Fisher–Yates. Když vyjde stejné rozdělení (bez ohledu na pořadí týmů), míchá se znovu.
- [ ] Spustit znovu. Očekávání: vše projde. Commit.

### Task 3: Otázka, hlasy a zámky

**Files:** Modify: `Hra.gs`, `Tymy.gs`. Create: `tymy/tests/hlasy.test.js`.

**Interfaces:**
- Consumes: `active_`, `view_`.
- Produces: `vote_(game, no, data, now)`, `confirm_(game, no, now)`, `teamChoice_(game, step, team) → 0–3 | null`, `teamLock_(game, step, team, now) → { choice, ms } | null`, `phase_(game, now)`.
- Konstanty: `LIMIT = 60000`, `SOLO_LIMIT = 30000`, `LOCK = 3000`, `GRACE = 4000`, `LEAD = 6000`, `TOPIC_LEAD = 10000`.

Zámek po shodě se nikam nezapisuje, počítá se z času posledního hlasu. Většina: nejvíc hlasů; při rovnosti hlas kapitána, pokud je mezi vedoucími; jinak z vedoucích možností ta s dřívějším hlasem.

- [ ] Napsat testy, které selžou:
  - 2 : 1 → většina; 1 : 1 : 1 → kapitán; 1 : 1 → kapitán; 1 : 1 bez hlasu kapitána → dřívější hlas; bez hlasů → `null`
  - tři stejné hlasy: po 2 999 ms odemčeno, po 3 000 ms zamčeno; změna v té době zámek zruší; hlas po zamčení vrátí `late`
  - dva stejné hlasy a jeden Nevím se zamknou, tři Nevím ne
  - kapitán potvrdí 2 : 1 a otázka je zamčená hned; nekapitán dostane `not captain`; bez hlasů potvrdit nejde
  - hlasy spoluhráčů vidí jen ten, kdo hlasoval nebo dal Nevím; cizí tým a televize jen `voted: true`; u sóla nikdo
  - starší hlas (menší `ms`) nepřepíše novější, první skutečný hlas zůstane v `first`
  - sólo: první odpověď je konečná, `choice: -1` vrátí `bad request`
  - odhalení přijde hned po zamčení všech týmů, jinak po `end + GRACE`, i když tým vůbec neodpoví
  - pohled během otázky neobsahuje `correct` ani `fact`
- [ ] Spustit, ověřit selhání, napsat funkce, spustit znovu. Očekávání: vše projde. Commit.

### Task 4: Body, žolík a průběh hry

**Files:** Create: `tymy/skript/Body.gs`, `tymy/tests/body.test.js`. Modify: `Hra.gs`.

**Interfaces:**
- Consumes: `teamChoice_`, `teamLock_`, `rotate_`, `phase_`.
- Produces: `settle_(game, now)`, `points_(game, step, team)`, `scores_(game) → [n, n, n]`, `joker_(game, no, data)`, `next_(game, data, now)`, `playoffWinner_(game, step) → [team]`, `awards_(game) → { best: [[no], [no], [no]], overruled: { players: [no], count } | null }`.

Každý zápis nejdřív zavolá `settle_`: když je otázka odhalená a ještě nemá výsledek, uloží ho. Pozdější pauza nebo změna kapitána tak hotové body nezmění.

- [ ] Napsat testy, které selžou:
  - správná odpověď 100 v první i poslední sekundě, špatná a žádná 0, zkušební otázka 0
  - sólo ve třech: 0, 33, 67, 100; ve dvou: 0, 50, 100; pozastavený se nepočítá
  - žolík zdvojnásobí celý okruh včetně sóla (67 → 134), jiný okruh ne
  - žolíka jde zahrát jen jednou, jen v pauze a jen kapitán; nepoužitý platí v okruhu 5; při dřívějším konci propadne
  - cizí tým a televize v pauze vidí jen `decided`, od začátku okruhu i `joker`
  - pauza hráče a převzetí kapitána po odhalení body nezmění
  - neuznaná otázka: všem 0, opakované klepnutí nic nezmění, po posunu na další už nejde
  - pořadí kroků `teams → (trial →) break1 → q0…q9 → break2 → … → q49 → final`; dvojí `next` se stejným `step` posune jednou; během otázky se neposouvá
  - kapitán se změní na začátku každé pauzy kromě první
  - `end` projde jen v `break2` až `break5`
  - remíza na prvním místě vede do `r0`, hlasují jen remizující týmy, vyhrává dřívější správný zámek podle `ms`; když nikdo neuspěje, `r1`; potom se vítězství dělí
  - vyznamenání se počítá z `first`, bez zkušební a neuznaných otázek; při shodě jsou uvedeni všichni; `overruled` jen u týmových otázek, kde měl hráč pravdu a tým ne
- [ ] Spustit, ověřit selhání, napsat funkce, spustit znovu. Očekávání: vše projde. Commit.

### Task 5: Ukládání stavu

**Files:** Create: `tymy/skript/Ulozeni.gs`, `tymy/tests/ulozeni.test.js`.

**Interfaces:** Produces: `readGame_()`, `writeGame_(game)`. Hra jinou cestou k úložišti nepřistupuje.

Celý stav je v mezipaměti (6 hodin). Trvale je rozdělený do vlastností `zaklad`, `okruh1`…`okruh5` a `ostatni`; zapisuje se jen základ a část, která se změnila. Do mezipaměti zapisuje jen `writeGame_` pod zámkem, čtenář po výpadku mezipaměti čte vlastnosti a nic nezapisuje. Tím starý stav nepřepíše nový.

- [ ] Napsat testy, které selžou:
  - 9 hráčů s nejdelšími jmény s háčky, 50 otázek a 2 rozstřely: každá vlastnost pod 9 000 bajtů, celek pod 100 000
  - vyprázdnění mezipaměti v půlce hry: `state` vrátí totéž
  - 1 000 dotazů `state` s plnou mezipamětí: 0 čtení vlastností
  - celá hra s 9 hráči a třemi změnami hlasu na otázku: pod 10 000 čtení a zápisů dohromady
  - `reset` smaže všechny části
- [ ] Spustit, ověřit selhání, napsat funkce, spustit znovu. Pak spustit všechny testy z úkolů 2 až 5 najednou. Očekávání: vše projde. Commit.

### Task 6: Telefon hráče a vedoucího

**Files:** Create: `tymy/kviz.js`, `tymy/vedouci.js`, `tymy/tests/ui.test.js`. Modify: `tymy/kviz.css`.

**Interfaces:** Consumes: protokol výše. Produces: `VEDOUCI.panel(state, send) → element`.

Otázka na telefonu:

```
♛ Káťa · Modří                 1 267
● ● ● ● ● ● ● ● ○ ○ ○ ○
Text otázky
[ A  První možnost      Chris Bára ]
[ B  Druhá možnost            Káťa ]
[ C  Třetí možnost                 ]
[ D  Čtvrtá možnost                ]
[ Nevím, ukaž hlasy ]
[ Potvrdit A za tým ]   jen kapitán
```

- [ ] Napsat test `telefon`, který selže. Ověřuje: vstup jménem; celá obrazovka v barvě týmu po losování a seznam spoluhráčů; pole pro jméno týmu, žolík a Potvrdit jen u kapitána; hlasy spoluhráčů až po vlastním klepnutí; změnu hlasu; odpočet 3 s po shodě; u sóla text „Sólo, teď se neradí“ a žádné Nevím; po obnovení stránky stejný hráč; Převzít kapitána až po potvrzení.
- [ ] Napsat test `vedouci`, který selže. Ověřuje: bez hesla žádné ovládání; Rozlosovat až od 6 hráčů; Losovat znovu, Ukončit hru a Začít novou hru s potvrzením; v pauze „Rozhodnuto 2 ze 3 týmů“ bez prozrazení volby; Neuznat jen po odhalení; Pozastavit, Vrátit a Uvolnit v rozbaleném seznamu Hráči; ovládání je pod čarou oddělené od hlasování.
- [ ] Napsat obě části. Hlas se posílá opakovaně, dokud ho server nepotvrdí nebo neodmítne; novější volba starší odesílání zruší.
- [ ] Spustit oba testy souběžně. Očekávání: projdou, žádná chyba v konzoli, nic nepřetéká na 320 × 568 a 390 × 844. Commit.

### Task 7: Televize

**Files:** Create: `tymy/tv.js`, `tymy/losovani.js`. Modify: `tymy/kviz.css`, `tymy/tests/ui.test.js`.

**Interfaces:** Produces: `LOSOVANI.play(players, teams, onDone) → element`. Trvá 8 s, pořadí míchání je odvozené z `game` a `draws`, takže po obnovení stránky vyjde stejně.

- [ ] Napsat testy `televize` a `velikosti`, které selžou. Obrazovky: registrace s QR; losování; týmy se jmény a korunkami; pauza s pořadím a rozhodnutím o žolíkovi; odhalení žolíka při odpočtu okruhu; otázka se třemi týmy a tečkou za každého, kdo hlasoval, a se zámkem; odhalení s volbou, ziskem a součtem každého týmu; rozstřel; vyhlášení se stupni vítězů a vyznamenáním.
- [ ] Ověřit v testu: televize během otázky nikde neukáže volbu týmu; při `prefers-reduced-motion` je výsledek losování hned; po třetím okruhu je text „Delší přestávka“; „Dělené vítězství“ při nerozhodnutém rozstřelu.
- [ ] Napsat obrazovky. Kontrola přetékání na 1920 × 1080, 1920 × 940 a 1280 × 720, s hudbou i bez, s devíti hráči a nejdelšími jmény.
- [ ] Spustit po částech souběžně. Očekávání: projde. Prohlédnout snímky všech obrazovek. Commit.

### Task 8: Fotky, hudba a zkouška celé hry

**Files:** Create: `tymy/hudba.js`, `tymy/obrazky.js`, `tymy/tests/hra.test.js`. Modify: `tymy/tests/ui.test.js`.

**Interfaces:** Produces: `HUDBA.topic(topicNo, inTopic)` (druhá skladba od šesté otázky), `FOTKY.show(topicNo, place, dim)`, `FOTKY.warm(topicNo, place)`. `PHOTOS` je 5 řádků po 11 položkách: okruh a deset otázek, `null` znamená fotku okruhu. Položka je celá adresa obrázku, protože zdrojů je víc.

- [ ] Rozšířit fotky na deset otázek a hudbu na dvě skladby na okruh. Test `media`: přepnutí skladby na šesté otázce, nedostupná fotka nechá modré pozadí a hra běží dál, chyba skladby přepne na náhradní.
- [ ] Zkouška `hra`: 9 prohlížečů a televize odehrají se zkrácenými časy všech 50 otázek včetně přelosování, žolíků, výpadku telefonu, uvolnění hráče, neuznané otázky a rozstřelu. Součty na televizi se rovnají nezávisle spočítaným bodům.
- [ ] Zkouška `napor`: 10 klientů proti falešnému Googlu se zpožděním 800 až 2 500 ms. Žádný potvrzený hlas se neztratí a hlas spoluhráče je vidět do 5 s.
- [ ] Spustit všechny testy. Potom testy starého kvízu `node tests/quiz.test.js`. Očekávání: vše projde, `git diff main --stat` ukáže jen nové soubory a `.gitignore`. Commit.

**Zastávka: Chris si vyzkouší místní verzi se zkušebními otázkami. Dál až po jeho souhlasu.**

### Task 9: Otázky

**Files:** Create: `tymy/skript/Otazky.gs` (ignorovaný), `tymy/tests/otazky.test.js`.

Pořadí okruhů: Česko, Sport, Film a seriály, Příroda a zvířata, Všehochuť.

- [ ] Připravit 50 otázek, 1 zkušební a 2 záložní. V každém okruhu 1 až 4 lehké, 5 až 8 střední, 9 a 10 těžké. Nesmí se opakovat z prvních dvou kvízů ani z ukázek v chatu.
- [ ] Každou odpověď ověřit ve dvou nezávislých zdrojích. Co se s časem mění (rekordy, počty), musí mít v otázce rok, nebo se nepoužije. Nesmí být obhajitelná druhá možnost.
- [ ] Test `otazky` proti skutečnému souboru: počty 5 × 10 + 1 + 2, čtyři různé možnosti, každé písmeno správně 10krát až 15krát z 50, otázka nejvýš 120 znaků, možnost nejvýš 32, zajímavost nejvýš 160, žádná otázka dvakrát. Test vypisuje jen čísla otázek, ne texty.
- [ ] Ověřit, že v historii větve není žádný text otázky ani odpovědi. Uživateli hlásit jen počty a výsledek kontroly.

### Task 10: Skutečné fotky a hudba

**Files:** Modify: `tymy/obrazky.js`, `tymy/hudba.js`. Create: `tymy/fotky.html`.

- [ ] Fotky: filmový okruh z JustWatch, ostatní z Wikimedia Commons s volnou licencí. Aspoň 1600 px na šířku. Každou prohlédnout: nesmí napovídat ani obsahovat text s odpovědí. Kde by napovídala, je `null`.
- [ ] `fotky.html` uvádí autora a licenci. Popisky ani názvy v kódu nesmí prozradit, ke které otázce fotka patří. Odkaz je jen na závěrečné obrazovce.
- [ ] Hudba: 10 skladeb a 10 náhradních, oficiální nahrávky, které jdou vložit do stránky. Název ani obrázek v přehrávači nesmí napovídat. Každou opravdu přehrát.
- [ ] Zkontrolovat načtení všech fotek a snímky na televizi. Spustit `media` a `velikosti`. Očekávání: projde. Commit.

### Task 11: Zveřejnění

Jen po pokynu „Zveřejnit“, nejlépe den před hraním.

- [ ] Uživatel založí na script.google.com **nový** projekt Kviz3 se šesti soubory, zadá heslo a nasadí ho jako webovou aplikaci (jako já, přístup kdokoli). Vést ho krok za krokem, na heslo se neptat.
- [ ] Ověřit adresu `/exec`: GET vrátí `ok`, `state` vrátí `signup`, prázdné heslo je odmítnuté.
- [ ] Adresu dát do `tymy/config.js`, sloučit do `main`, push pod účtem christianrichter-cell.
- [ ] Na ostrém webu: soubory sedí, `/tv3` i `/kviz3` se načtou, fotky naskočí, hudba hraje, `tymy/skript/Otazky.gs` vrátí 404. Staré `/tv`, `/kviz` a kviz2.svatba-chk.cz fungují dál.
- [ ] Zátěž na ostrém skriptu: registrace 9 testovacích telefonů, losování a 5 minut dotazů. Ostrá otázka se nespouští. Změřit odezvu a potom požádat uživatele o Začít novou hru.
- [ ] Uživatel vyzkouší Samsung a jeden telefon: registraci, losování a zkušební otázku.

## Rizika

| Riziko | Pojistka |
|---|---|
| Pomalá odezva Googlu při 10 zařízeních | Zkouška `napor` a měření na ostrém skriptu |
| Denní limit Googlu 50 000 čtení a zápisů | Stav v mezipaměti, test počtu operací |
| Sporná otázka | Dva zdroje a tlačítko Neuznat otázku |
| YouTube přestane skladbu nabízet | Náhradní skladba, jinak ticho a hra běží dál |
| Hra se protáhne | Ukončení po kterémkoli okruhu |
