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

„Kdokoli“ znamená, že přes adresu může kdokoliv hlas poslat. Přečíst přes ni hlasy nejde.

## Kde jsou výsledky
- **Pořadí:** filmy seřazené podle bodů (Chci 2, Klidně 1, Je mi to jedno 0, Radši ne −1) a kdo jak hlasoval.
- **Kdo hlasoval:** kolik filmů má kdo hotových a kdy hlasoval naposledy.
