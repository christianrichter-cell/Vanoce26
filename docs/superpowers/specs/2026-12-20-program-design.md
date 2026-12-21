# Program na 24. a 25. prosince: návrh

Odsouhlaseno 20. 12. 2026 v konverzaci. Hlasy ani body sem nepatří, repozitář je veřejný.

## Proč
Hlasy jsou kompletní. Chris s Káťou chtějí z výsledků poskládat reálný program, ladit ho tahem po časové ose a rodině ukazovat vždy aktuální verzi.

## Co vznikne
- **`/program`** (jen pro Chrise, na heslo): časová osa 24. 12. (8:00 až 3:00) a 25. 12. (8:00 až 15:00). Dvě verze: *Náš program* (upravuje se) a *Návrh* (jen ke čtení, dá se z něj kdykoli začít znovu).
- **`/vysledky`** (pro rodinu): list A4 s časy a názvy, jde vytisknout, sám se obnovuje. Bez bodů, hlasů, stanic a služeb. Vede na něj tlačítko pod jmény na úvodní stránce.

## Pravidla osy
- Poloha se zarovnává po 5 minutách, délka bloku odpovídá délce filmu.
- Mezi bloky je vždy aspoň 5 minut (od 21. 12., dřív 10). Co je pod přetaženým blokem, odsune se dolů. Co je nad ním, zůstane.
- Puštění na střed jiného bloku je prohodí.
- Když by den přetekl přes konec osy, změna se neprovede a stránka řekne proč.
- Filmy mimo program jsou v zásobníku podle bodů. Každý film může být v programu jednou.
- Jídlo, dárky a Harry Potter (25. 12. od 9:00, díly 1 a 2, 130 minut) jsou bloky jako ostatní. Jdou přidat i vlastní.
- Stránka upozorní, když film v danou chvíli ještě není kde pustit (jen živé vysílání, které teprve přijde).
- Zpět a Znovu procházejí až 100 úprav, historie přežije zavření stránky na stejném zařízení.

## Výchozí návrh
24. 12.: 9:15 Nesmrtelná teta, 11:05 Klaus, 12:55 Obušku, z pytle ven! (k obědu, film nevyžaduje plnou pozornost), 14:15 Anděl Páně 2, 16:05 Šíleně smutná princezna, 17:40 večeře a dárky, 18:55 S čerty nejsou žerty, 20:40 Tři oříšky pro Popelku, 22:15 Shrek, 23:55 Pelíšky.
25. 12.: 9:00 Harry Potter, 11:25 Prázdniny.

## Ukládání
Apps Script u stejné tabulky. Čtení programu je veřejné. Body, hlasy a zápis programu jen s heslem, které je pouze ve skriptu u Googlu. Bez nastaveného hesla (aspoň 6 znaků) je úprava vypnutá. Program se ukládá do listu *Program* čitelně i jako data. Při úpravě ze dvou zařízení se starší verze nepřepíše potichu: stránka načte novější.

## Zvažované cesty
1. **Stránka na webu s heslem (vybráno):** funguje na telefonu, změny jsou vidět hned. Stojí jedno nové nasazení skriptu.
2. Úpravy přímo v tabulce: bez hesla, ale na telefonu nepoužitelné.
3. Úpravy přes nahrání na web: bez hesla, ale nejsou vidět hned.

## Co nechceme
Účty, komentáře, hlasování o programu, zveřejnění bodů.
