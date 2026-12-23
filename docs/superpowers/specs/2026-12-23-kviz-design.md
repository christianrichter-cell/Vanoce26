# Filmový kvíz k televizi

**Proč:** společná zábava na Štědrý den pro 6 lidí v jedné místnosti. Živě jako Kahoot, bez registrace.

**Schválil uživatel:** přihlášení telefonem přes QR a jméno, 4 okruhy po 5 otázkách o vánočních filmech, 20 s na otázku, 500 až 1000 bodů podle rychlosti, stupně vítězů, heslo k ovládání stejné jako u programu, data přes stávající Apps Script. Televize Samsung 4K nebo PC přes HDMI.

**Cesty:** (1) stávající Apps Script a dotazování každou 1,5 s, odezva 1 až 3 s, nic nového na založení; (2) živá databáze, rychlejší, ale nový účet a služba. Vybraná je první.

**Změna od uživatele:** žádná předem daná jména. Každý napíše vlastní jméno, telefon si ho pamatuje. Nejvýš 11 hráčů.

**Moje rozhodnutí**
- Hráče určuje náhodné číslo v telefonu, jméno má nejvýš 12 znaků a nesmí se opakovat.
- `/tv` jen zobrazuje, nic se na ní nepíše. `/kviz` je telefon. Vedoucí hry na svém telefonu odemkne ovládání heslem a hraje taky.
- Fáze počítá server z času: lobby → otázka (start o 6 s později, u nového okruhu o 10 s) → odhalení (všichni odpověděli, nebo konec + 4 s) → další → konec. Hodiny zařízení se srovnávají podle serveru.
- Čas odpovědi měří telefon, server ho omezí na 0 až 20 s. První odpověď platí.
- Správná odpověď odchází ze serveru až při odhalení.
- Otázky jsou v `apps-script/Otazky.gs`, zakódované a mimo repozitář. Repozitář je veřejný.
- Stav hry je v PropertiesService, tabulky s hlasy a programem se kvíz nedotkne.

**Není cílem:** hra na dálku, víc her najednou, editor otázek.
