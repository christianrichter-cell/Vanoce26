# Kvíz dvojic: zadání (25. 12. 2026)

Čtvrtý kvíz pro čtyři týmy po dvou, bez kapitánů. Hraje se v jedné místnosti u televize a cílem je, aby se dvojice potichu domluvila. Vše, co tu není, platí podle zadání týmového kvízu (2026-12-25-tymovy-kviz-design.md). Kvízy 1 až 3 zůstanou beze změny.

## Zvažované přístupy
- **A. Vlastní složka `dvojice/` jako kopie `tymy/`: moje volba.** Úpravy nemůžou rozbít trojku, cenou je zdvojený kód.
- B. Společný kód s nastavením (počet týmů, kapitán ano/ne): méně kódu, ale zásah do hotového kvízu 3.
- C. Trojka s novými otázkami: nejrychlejší, ale kapitáni a tři týmy by zůstali.

## Týmy
- 4 týmy po 2, nejvýš 8 hráčů. Od 7 jde losovat, jeden pak hraje sám a rozhoduje jen svým hlasem. Opozdilec jde k němu.
- Barvy: modrá, oranžová, fialová, zelená. Zelená se nesmí plést s označením správné odpovědi.
- Kapitán, korunka, převzetí role, střídání ani potvrzování většiny nejsou.
- Název týmu napíše kdokoli z dvojice, platí poslední uložený. Dva týmy nemůžou mít stejný.

## Odpověď
- Oba stejně: po 3 s zámek.
- Jeden odpoví a druhý dá Nevím: platí odpověď prvního, také po 3 s.
- Na konci času rozdílné odpovědi: tým nemá odpověď, 0 bodů. Televize při odhalení napíše, že se neshodli.
- Na konci času odpověděl jen jeden: platí jeho odpověď. Oba Nevím nebo nikdo: 0 bodů.
- Když mají oba zvoleno různě, telefon to hned ukáže a posledních 15 s upozorní výrazně.
- Hlas spoluhráče vidí jen ten, kdo už odpověděl nebo dal Nevím. Hlas jde do zámku měnit.
- S pozastaveným hráčem se nepočítá, druhý rozhoduje sám.
- Sólo otázka: 100 × podíl správných, tedy 0, 50, nebo 100.

## Žolík
- Kdokoli z dvojice navrhne Zahrát, nebo Nechat si, druhý potvrdí. Teprve pak je rozhodnuto. Do začátku okruhu jde rozhodnutí změnit stejnou cestou.
- Nepotvrzený návrh neplatí a žolík zůstává. Kdo hraje sám nebo má spoluhráče v pauze, rozhoduje bez potvrzení.
- Ostatní týmy ani vedoucí se před odhalením nedozví, co tým zvolil. Nepoužitý platí v 5. okruhu.

## Tajné skóre
- Celkové body a pořadí týmů se ukážou jen v pauze po 3. okruhu a na konci hry (vyhodnocení). Jinde je nevidí televize, hráči ani vedoucí a server je vůbec neposílá.
- Po každé otázce je dál vidět, jak kdo hlasoval, která odpověď je správná a kolik bodů tým za tu otázku dostal.
- Pauzy po 1., 2. a 4. okruhu jsou bez pořadí, jen s tím, že skóre je tajné.
- Konec po okruhu předčasně ukáže vyhodnocení hned. Rozstřel prozradí jen to, kdo je v remíze.

## Rozstřel a vyznamenání
- Rozstřel jako v trojce, neshoda znamená, že tým neodpověděl.
- Vyznamenání: nejlepší z každé dvojice a „měl pravdu, ale nechal se přemluvit“, obojí podle prvního hlasu.

## Okruhy
- Pořadí: Jídlo a pití, Cestování a svět, Hudba, Knihy, pohádky a mytologie, Vesmír a kosmonautika.
- Po 10 otázkách, k tomu zkušební a dvě záložní.
- V hudbě hlavně známé věci: písničky, kapely a zpěváci, které zná většina lidí. Ani v ostatních okruzích úzké odbornosti, těžší jsou jen dvě poslední otázky.
- Neopakují se otázky z kvízů 1 až 3. Fakta ověřit na webu.
- Otázky ani odpovědi neukazovat uživateli, hraje taky. Do repozitáře nepatří.
- Nové fotky a nová hudba. Fotka ani skladba v pozadí nesmí napovídat, hlavně v hudebním okruhu.

## Technika
- vanoce.svatba-chk.cz/tv4 a /kviz4, bez nové DNS, vlastní samostatný Apps Script Kviz4 a vlastní paměť přihlášení v telefonu.
- Před nasazením zkouška celé hry s osmi simulovanými telefony. Zveřejnit až na pokyn uživatele.
