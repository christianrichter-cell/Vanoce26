# Jak zapnout ukládání hlasů

Jednorázové nastavení. Dělej ho pod účtem Google, kde chceš mít výsledky.

1. Otevři [sheets.new](https://sheets.new) a tabulku pojmenuj třeba **Vánoce 2026 hlasy**. Nikomu ji nesdílej, výsledky pak uvidíš jen ty.
2. V menu zvol **Rozšíření → Apps Script**.
3. Smaž, co tam je, vlož celý obsah [tohoto skriptu](https://raw.githubusercontent.com/christianrichter-cell/Vanoce26/main/apps-script/Code.gs) a ulož.
4. Nahoře vyber funkci **setup** a dej **Spustit**. Google se zeptá na povolení. Protože je to tvůj vlastní skript, ukáže varování o neověřené aplikaci. Pokračuj přes **Rozšířené**.
5. V tabulce teď mají být listy **Hlasy**, **Pořadí** a **Kdo hlasoval**.
6. V Apps Scriptu zvol **Implementovat → Nová implementace → Webová aplikace**:
   - Spustit jako: **Já**
   - Kdo má přístup: **Kdokoli**
7. Zkopíruj adresu, která končí na `/exec`, a pošli ji Claudovi. Patří do `config.js`.

„Kdokoli“ znamená, že přes adresu může kdokoliv hlas poslat. Přečíst přes ni jde jen hlasy jednoho vybraného jména a hotový program. Hlasy všech a úpravy programu jsou na heslo.

## Kde jsou výsledky
- **Pořadí:** filmy seřazené podle bodů (Chci 2, Klidně 1, Je mi to jedno 0, Radši ne −1) a kdo jak hlasoval.
- **Kdo hlasoval:** kolik filmů má kdo hotových a kdy hlasoval naposledy.

## Výměna skriptu za novou verzi (kvůli programu)
1. V tabulce otevři **Rozšíření → Apps Script**, smaž celý obsah a vlož [novou verzi](https://raw.githubusercontent.com/christianrichter-cell/Vanoce26/main/apps-script/Code.gs).
2. Najdi řádek `const PASSWORD = "";` a mezi uvozovky napiš svoje heslo, aspoň 6 znaků. Heslo zůstane jen tady. Ulož.
3. **Implementovat → Spravovat implementace**, tužka, verze **Nová verze**, **Implementovat**. Adresa zůstane stejná.

- Skládání programu: [vanoce.svatba-chk.cz/program](https://vanoce.svatba-chk.cz/program)
- Pro rodinu: [vanoce.svatba-chk.cz/vysledky](https://vanoce.svatba-chk.cz/vysledky)

Uložený program je i v tabulce na listu **Program**. Upravuj ho ale na stránce, změny v listu se zpátky nenačtou.

## Filmový kvíz
1. V tabulce otevři **Rozšíření → Apps Script**. V souboru **Code.gs** najdi řádek `if (data && data.program === true) return …` a těsně nad něj vlož:
   `if (data && data.quiz) return reply_(quiz_(data));`
   Zbytek nech být, heslo zůstane, jak je.
2. Vlevo u Soubory dej **+ → Skript**, pojmenuj ho **Kviz** a vlož obsah `apps-script/Kviz.gs`.
3. Stejně přidej skript **Otazky** a vlož obsah `apps-script/Otazky.gs`. Tenhle soubor je jen v počítači, ve veřejném repozitáři není. Otázky v něm nejsou čitelné.
4. Ulož všechny soubory. **Implementovat → Spravovat implementace**, tužka, **Nová verze**, **Implementovat**.

- Televize: [vanoce.svatba-chk.cz/tv](https://vanoce.svatba-chk.cz/tv)
- Telefony: [vanoce.svatba-chk.cz/kviz](https://vanoce.svatba-chk.cz/kviz). Ten, kdo hru vede, klepne na **Vést hru** a zadá heslo.
- Po zkoušce klepni na **Začít novou hru**, body se smažou.
- Hudba: na televizi klepni jednou na **Zapnout hudbu**. Každý okruh má svou filmovou skladbu z YouTube, pořád dokola.
- Fotky: televize je bere z JustWatch, seznam je v `tv-obrazky.js`. Když se nenačtou, zůstane zelené pozadí.
