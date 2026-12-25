// NODE_PATH=<složka s playwright>/node_modules CHROME=<prohlížeč> node dvojice/tests/ui.test.js [telefon|vedouci|velikosti|media|ostre|hra1|hra2|napor]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), assert = require("assert"), create = require("./dev-server.js");
const NAMES = ["Chris", "Káťa", "Maxmiliánka", "Švagr Zdeněk", "Babička Mája", "Teta Růžena", "Děda", "WWWWWWWWWWWW"];
const uid = (i) => String(i).padStart(16, "0");
const out = path.join(__dirname, "out"); fs.mkdirSync(out, { recursive: true });
const problems = [];
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
// Text nesmí vylézt z okna ani ze svého rámečku a nic nesmí být pod přehrávačem.
const overflow = () => {
  const bad = [], W = innerWidth, H = document.body.classList.contains("tv") ? innerHeight : 1e9, walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  if (document.documentElement.scrollWidth > W) bad.push("stránka je širší");
  while (walk.nextNode()) {
    const p = walk.currentNode.parentElement; if (!walk.currentNode.data.trim() || p.closest("script,noscript,details:not([open]) form,details:not([open]) ul,details:not([open]) button")) continue;
    const clip = p.closest(".crew li,.status-row li,.team h2"); if (clip && getComputedStyle(clip).textOverflow === "ellipsis") continue;
    const r = document.createRange(); r.selectNodeContents(walk.currentNode);
    const box = (p.closest(".answer,.go,.choice,.table li,.rulebook li,.clash,.step,.team,.awards li") || document.documentElement).getBoundingClientRect();
    for (const b of r.getClientRects()) if (b.left < -1 || b.right > W + 1 || b.top < -1 || b.bottom > H + 1 || b.left < box.left - 1 || b.right > box.right + 1 || b.bottom > box.bottom + 4) { bad.push(walk.currentNode.data); break; }
  }
  const music = document.body.classList.contains("music") && document.querySelector(".music-box").getBoundingClientRect();
  if (music) for (const n of document.querySelectorAll(".stage h1,.stage p,.stage li,.stage img,.answer,.timer,.step,.team")) {
    const r = document.createRange(); r.selectNodeContents(n);
    const b = n.matches("h1,p") ? r.getBoundingClientRect() : n.getBoundingClientRect();
    if (b.width && b.right > music.left && b.left < music.right && b.top < music.bottom && b.bottom > music.top) bad.push("pod přehrávačem: " + (n.textContent || n.className));
  }
  return bad;
};
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const site = async (quick, more) => {
    const s = create({ quick, ...more }); await new Promise((r) => s.listen(0, "127.0.0.1", r));
    s.ask = (m) => JSON.parse(s.google.doPost({ postData: { contents: JSON.stringify(m) } }).text);
    s.state = (i) => s.ask({ quiz: "state", id: i === undefined ? undefined : uid(i) }).state;
    s.host = (action, x) => { const v = s.state(); return s.ask({ quiz: "host", password: "tajneheslo", action, game: v.game, step: v.step, draws: v.draws, ...x }); };
    s.send = (i, quiz, x) => { const v = s.state(); return s.ask({ quiz, id: uid(i), game: v.game, step: v.step, ms: Date.now() - v.start, ...x }); };
    return s;
  };
  const open = async (s, p, w, h, id, motion = "reduce") => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: motion }); ctx.setDefaultTimeout(15000);
    if (id !== undefined) await ctx.addInitScript((v) => { if (!localStorage.getItem("kviz4-id")) localStorage.setItem("kviz4-id", JSON.stringify(v)); }, uid(id));
    const page = await ctx.newPage(); page.on("pageerror", (e) => problems.push("chyba: " + e.message)); page.on("dialog", (d) => d.accept());
    await page.goto(`http://localhost:${s.address().port}/${p}`); return page;
  };
  const check = async (page, name) => {
    await page.evaluate(() => document.fonts.ready); const look = async (suffix) => { const bad = await page.evaluate(overflow); if (bad.length) problems.push(name + suffix + ": " + bad.join(" / ")); await page.screenshot({ path: path.join(out, name + suffix + ".png"), fullPage: !suffix && !(await page.locator("body.tv").count()) }); };
    await look("");
    if (await page.locator("body.tv").count()) { const music = (on) => page.evaluate((v) => { document.body.classList.toggle("music", v); dispatchEvent(new Event("resize")); }, on); await music(true); await look("-hudba"); await music(false); }
  };
  const enter = async (p, name) => { await p.getByLabel("Tvoje jméno").fill(name); await p.getByRole("button", { name: /Vstoupit do hry|Uložit jméno/ }).click(); await p.getByText("Jsi ve hře").waitFor(); };
  const unlock = async (p, word = "tajneheslo") => { if (!(await p.getByLabel("Heslo").isVisible())) await p.getByText("Vést hru").click(); await p.getByLabel("Heslo").fill(word); await p.getByRole("button", { name: "Odemknout" }).click(); };
  const button = (p, name) => p.getByRole("button", { name });
  // Osm hráčů přes server, tým 0 první; jen vybraní mají i prohlížeč.
  const crowd = (s, from = 0) => { for (let i = from; i < 8; i++) s.ask({ quiz: "join", id: uid(i), name: NAMES[i] }); };
  const index = (s, no) => { for (let i = 0; i < 8; i++) if (s.state(i).me?.no === no) return i; };
  const game = async (from, to) => {
      const s = await site({ LEAD: 350, TOPIC_LEAD: 350, LIMIT: 1800, SOLO_LIMIT: 1800, GRACE: 300, LOCK: 250 });
      const whole = from === 0, real = Date.now; let shift = 0, tv, phones, boss; Date.now = () => real() + shift;
      const come = async () => { tv = await open(s, "tv4", 1920, 1080); phones = await Promise.all(NAMES.map((_, i) => open(s, "kviz4", 390, 844, i))); boss = phones[0]; }; if (whole) await come(); else { crowd(s); s.host("draw"); }
      if (whole) { for (let i = 0; i < 8; i++) await enter(phones[i], NAMES[i]);
      await unlock(boss); await button(boss, "Rozlosovat týmy").click(); await button(boss, "Losovat znovu").click(); await button(boss, "Zkušební otázka").click(); }
      const mine = [0, 0, 0, 0], team = NAMES.map((_, i) => s.state(i).me.team), order = NAMES.map((_, i) => team.slice(0, i).filter((t) => t === team[i]).length); let voided = 0;
      const tap = (i, c) => phones[i].locator(".answer").nth(c).click();
      // Neshodnuté dvojice čekají do konce času, hlasuje se tedy najednou.
      const round = async (right, pick) => { await Promise.all(phones.map(async (p, i) => { await p.locator(".asking").waitFor(); await tap(i, (right + pick(i)) % 4); })); const step = s.state().step; while (s.state().phase === "question") await nap(60); await tv.locator(".reveal").waitFor(); assert.equal(s.state().step, step); };
      const secret = async () => { const texts = await Promise.all([tv, ...phones].map((p) => p.locator("main").innerText())); texts.forEach((t) => { assert.ok(!/místě|\d+ bod/.test(t.replace(/Tým získal \d+ bod/, "")), "skóre prosáklo: " + t); }); assert.ok(!JSON.stringify(s.state(0)).includes('"score"')); };
      if (whole) { await round(0, () => 0); await button(boss, "Připravit první okruh").click(); } else s.host("next");
      for (let q = 0; q < to; q++) {
        const topic = Math.floor(q / 10) + 1, solo = q % 10 === 4;
        const kind = (t) => (q + t) % 3, pick = (i) => (kind(team[i]) === 0 ? 0 : kind(team[i]) === 1 ? 1 : order[i]);
        const count = () => { if (q !== 7) for (let t = 0; t < 4; t++) mine[t] += (kind(t) === 0 ? 100 : kind(t) === 2 && solo ? 50 : 0) * ((t === 1 ? 2 : 5) === topic ? 2 : 1); };
        if (q < from) {
          if (q % 10 === 0) { if (topic === 2) s.state().teams[1].members.forEach((n) => s.send(index(s, n), "joker", { topic, play: true })); s.host("next"); }
          shift += s.state().start - Date.now() + 50; for (let i = 0; i < 8; i++) s.send(i, "vote", { choice: (q + pick(i)) % 4 }); shift += 5000; if (q === 7) s.host("void"); count(); assert.deepEqual([...s.google.scores()], mine, "otázka " + (q + 1));
          if (q === from - 1) { await come(); await unlock(boss); } else s.host("next"); continue;
        }
        if (q % 10 === 0) { if (topic === 2) for (const n of s.state().teams[1].members) { const p = phones[index(s, n)]; await p.getByRole("button", { name: /ahrát žolíka/ }).click(); await p.getByText(/Navrhuješ|Domluveno/).waitFor(); }
          await tv.locator(".pause").waitFor(); if (topic === 4) { assert.deepEqual((await tv.locator(".pause strong").allInnerTexts()).map((t) => Number(t.replace(/\D/g, ""))), mine.slice().sort((a, b) => b - a)); await boss.getByText("Po 3. okruhu jste na").waitFor(); } else { await tv.getByText(topic === 1 ? "Začínáme" : "Skóre je tajné").waitFor(); await secret(); }
          await button(boss, "Spustit okruh " + topic).click(); } else await button(boss, "Další otázka").click();
        // 0 oba dobře, 1 oba špatně, 2 neshoda
        await round(q % 4, pick);
        if (q % 10 === 2) { await tv.getByText("Neshodli se: ").first().waitFor(); await secret(); }
        if (q === 7) { await button(boss, "Neuznat otázku").click(); await boss.getByText("Tahle otázka se nepočítá.").waitFor(); voided++; }
        count();
        assert.deepEqual([...s.google.scores()], mine, "otázka " + (q + 1));
        if (q === 12) await phones[4].reload();
        if (q % 10 === 9 && q < 49) await button(boss, "Konec okruhu").click();
      }
      if (to < 50) { assert.equal(voided, 1); return; }
      await button(boss, "Vyhlásit výsledek").click(); if (s.state().step === "r0") { const first = s.state().tied[0]; await Promise.all(phones.map(async (p, i) => { if (s.state().tied.includes(team[i])) { await p.locator(".asking").waitFor(); await tap(i, team[i] === first ? 1 : 0); } })); await button(boss, "Vyhlásit výsledek").click(); }
      await tv.locator(".podium").waitFor(); const shown = await tv.evaluate(() => [...document.querySelectorAll(".step")].map((n) => Number(n.querySelector("span").textContent.replace(/\D/g, "")))); assert.deepEqual(shown.sort((a, b) => b - a), mine.slice().sort((a, b) => b - a)); console.log("     body", mine.join(" "));
    };
  const jobs = {
    async telefon() {
      const s = await site({ LEAD: 1200, TOPIC_LEAD: 3500, LIMIT: 22000, SOLO_LIMIT: 9000, GRACE: 500 });
      crowd(s); s.host("draw"); const [x, y] = s.state().teams[0].members.map((n) => index(s, n)), [a, b] = await Promise.all([x, y].map((i) => open(s, "kviz4", 390, 844, i)));
      const rest = (c) => { for (let i = 0; i < 8; i++) if (i !== x && i !== y) s.send(i, "vote", { choice: c }); };
      await a.getByText("Losuje se").waitFor(); assert.equal(await a.locator("body").getAttribute("data-team"), "", "barva neprozradí tým před televizí");
      const field = (p) => p.getByLabel(/Domluvte se na jménu/); await Promise.all([a, b].map((p) => field(p).waitFor())); assert.equal(await a.locator(".mates li").count(), 2);
      await field(a).fill("Žraloci"); await nap(2600); assert.equal(await field(a).inputValue(), "Žraloci", "rozepsané jméno přežije dotazy"); await button(a, "Uložit jméno týmu").click(); await b.locator("h1", { hasText: "Žraloci" }).waitFor(); assert.equal(await field(b).inputValue(), "Žraloci"); await field(b).fill("Sovy"); await button(b, "Uložit jméno týmu").click(); await a.locator("h1", { hasText: "Sovy" }).waitFor();
      s.host("trial"); await a.getByText("Hlas parťáka uvidíš").waitFor(); await b.locator(".answer").nth(1).click(); await nap(2600); assert.equal(await a.locator(".answer small").count(), 0, "bez hlasu nevidí nic");
      await button(a, /Nevím/).click(); await a.locator(".answer.a1 small").waitFor(); await b.getByText("Neví:").waitFor(); await a.locator(".answer").nth(2).click(); await Promise.all([a, b].map((p) => p.getByText("Neshodujete se.").waitFor())); await a.evaluate(() => scrollTo(0, 40)); const y0 = await a.evaluate(() => scrollY);
      await Promise.all([a, b].map((p) => p.locator(".clash.now").waitFor())); assert.equal(await a.evaluate(() => scrollY), y0, "upozornění neodroluje stránku"); await a.locator(".answer").nth(1).click(); await a.getByText("Zamčeno: B").waitFor(); assert.ok(await a.locator(".answer").first().isDisabled()); rest(0); await a.getByText("Tentokrát vedle").waitFor(); await a.getByText("Tým zvolil: Druhá").waitFor();
      s.host("next"); await button(a, "Zahrát žolíka").click(); await a.getByText("Čeká se, až to parťák potvrdí").waitFor(); await b.getByText("navrhuje zahrát žolíka. Souhlasíš?").waitFor(); await check(b, "telefon-zolik"); await button(b, "Souhlasím, zahrát žolíka").click(); await Promise.all([a, b].map((p) => p.getByText("Domluveno: žolík se zahraje").waitFor()));
      s.host("next"); await a.getByText("Hrajete s žolíkem").waitFor(); await a.locator(".answer").first().waitFor();
      // Hlas dorazí až po výpadku. Po obnovení stránky je to pořád stejný hráč.
      await b.context().setOffline(true); await b.locator(".answer").first().click(); await b.getByText("Odesílám").waitFor(); await b.context().setOffline(false); await b.getByText("Raďte se potichu").waitFor(); await b.reload(); await b.locator(".answer.picked").waitFor(); await a.locator(".answer").first().click(); rest(0); await a.getByText("+200").waitFor(); assert.equal(await a.getByText(/bodů|bod |místě/).count(), 0, "celkové skóre není vidět");
      for (let q = 1; q < 4; q++) { s.host("next"); await nap(1250); for (let i = 0; i < 8; i++) s.send(i, "vote", { choice: q }); await nap(3050); }
      s.host("next"); await a.locator(".answer").first().waitFor(); await a.getByText("Sólo, teď se neradí").waitFor(); assert.equal(await button(a, /Nevím/).count(), 0); await a.locator(".answer").first().click(); await a.getByText("Uloženo, čekáme").waitFor(); assert.ok(await a.locator(".answer").nth(1).isDisabled()); await b.locator(".answer").nth(1).click(); rest(0); await a.getByText("Tvoje odpověď je správná!").waitFor(); await a.getByText("Tým získal 100 bodů").waitFor();
    },
    async vedouci() {
      const s = await site({ LEAD: 700, TOPIC_LEAD: 2500, LIMIT: 4000, SOLO_LIMIT: 2000, GRACE: 200, LOCK: 500 });
      const p = await open(s, "kviz4", 390, 844, 0), tv = await open(s, "tv4", 1280, 720, undefined, "no-preference");
      await enter(p, "Chris"); assert.equal(await button(p, "Rozlosovat týmy").count(), 0); await unlock(p, "spatne"); await p.getByText("Heslo nesedí.").waitFor(); await unlock(p); await button(p, "Rozlosovat týmy").waitFor(); assert.ok(await button(p, "Rozlosovat týmy").isDisabled());
      crowd(s, 1); await p.getByText("Hráči").click(); await p.locator(".manage li", { hasText: "Děda" }).getByRole("button", { name: "Odebrat" }).click(); await p.locator(".manage li", { hasText: "Děda" }).waitFor({ state: "detached" }); assert.ok(await p.locator(".manage[open]").count(), "seznam zůstane otevřený");
      s.ask({ quiz: "join", id: uid(6), name: "Děda" }); await button(p, "Rozlosovat týmy").click(); await tv.getByText("Losujeme týmy").waitFor(); await nap(1500); await check(tv, "tv-losovani-micha"); await nap(3000); const half = await tv.locator(".columns li").count(); assert.ok(half > 1 && half < 8, "v půlce je rozlosovaná část: " + half); await tv.screenshot({ path: path.join(out, "tv-losovani.png") }); await tv.getByText("Sedněte si k sobě").waitFor();
      assert.equal(s.state().draws, 1); await button(p, "Losovat znovu").click(); await tv.getByText("Losujeme týmy").waitFor(); assert.equal(s.state().draws, 2); await button(p, "Vysvětlit pravidla").click(); await Promise.all([p, tv].map((x) => x.getByText("Jak se hraje").waitFor())); await button(p, "Zkušební otázka").click(); await p.locator(".answer").first().waitFor();
      await p.locator(".manage li", { hasText: "Děda" }).getByRole("button", { name: "Pozastavit" }).click(); await p.getByText("má pauzu").waitFor(); await button(p, "Vrátit").click(); await button(p, "Vrátit").waitFor({ state: "detached" });
      await button(p, "Připravit první okruh").click(); await p.getByText("O žolíkovi rozhodnuto: 0 ze 4 týmů.").waitFor(); const t = s.state().teams.find((x) => !x.members.includes(s.state(0).me.no)); t.members.forEach((n) => s.send(index(s, n), "joker", { topic: 1, play: true })); await p.getByText("O žolíkovi rozhodnuto: 1 ze 4 týmů.").waitFor(); assert.equal(await p.getByText(/hraje|zahraje/).count(), 0);
      assert.equal(await button(p, "Ukončit hru").count(), 0); await button(p, "Spustit okruh 1").click(); await tv.getByText("Žolíka hraje: " + t.name).waitFor(); await p.locator(".answer").first().waitFor(); for (let i = 0; i < 8; i++) s.send(i, "vote", { choice: 0 });
      await button(p, "Neuznat otázku").click(); await p.getByText("Tahle otázka se nepočítá.").waitFor(); await tv.getByText("Otázka se nepočítá").waitFor(); assert.deepEqual([...s.google.scores()], [0, 0, 0, 0]);
      await p.locator(".manage li", { hasText: "Děda" }).getByRole("button", { name: "Uvolnit" }).click(); await p.getByText("čeká na návrat").waitFor(); const back = await open(s, "kviz4", 390, 844, 77); await back.getByLabel("Tvoje jméno").fill("Děda"); await button(back, "Vstoupit do hry").click(); await back.getByText("Otázka se nepočítá").waitFor();
      for (let q = 0; q < 9; q++) { s.host("next"); const v = s.state(); await nap(v.start - Date.now() + 20); for (let i = 0; i < 8; i++) if (i !== 6) s.send(i, "vote", { choice: v.kind === "solo" && s.state(i).me.team ? 3 : (v.number - 1) % 4 }); const m = s.state().players.find((x) => x.name === "Děda").no; void m; await nap(400); while (s.state().phase === "question") await nap(150); }
      await button(p, "Konec okruhu").click(); await button(p, "Ukončit hru a vyhlásit vítěze").click(); await p.getByText(/Konec hry|Vyhráli jste|Připravte se|Rozstřel/).first().waitFor();
      await button(p, "Začít novou hru").click(); await tv.getByText("Namiř telefon").waitFor(); await button(p, "Vstoupit do hry").waitFor(); assert.equal(await p.getByLabel("Tvoje jméno").inputValue(), "Chris");
    },
    async velikosti() {
      const s = await site({ LEAD: 60000, TOPIC_LEAD: 60000, LIMIT: 60000, SOLO_LIMIT: 60000 });
      const real = Date.now; let shift = 0; Date.now = () => real() + shift; // server se posouvá, stránky se srovnají podle něj
      const phones = [[320, 568, 0], [390, 844, 3], [430, 932, 7]], tvs = [[1920, 1080], [1920, 940], [1280, 640], [3840, 2160]];
      const pages = await Promise.all([...phones.map(async ([w, h, i]) => ["telefon-" + w, await open(s, "kviz4", w, h, i)]), ...tvs.map(async ([w, h]) => ["tv-" + w + "x" + h, await open(s, "tv4", w, h)])]);
      const every = async (label, phone, tv) => { await Promise.all(pages.map(async ([name, p]) => { const sel = name[0] === "t" && name[1] === "v" ? tv : phone; if (!sel) return; await p.locator(sel).first().waitFor(); await check(p, name + "-" + label); })); };
      const reload = () => Promise.all(pages.map(([, p]) => p.reload()));
      const jump = async (ms) => { shift += ms; await reload(); };
      await every("vstup", ".entry h1", ".lobby h1"); crowd(s); await pages[1][1].evaluate(() => localStorage.setItem("kviz4-heslo", '"tajneheslo"')); await reload(); await every("lobby", ".calm h1", ".crew li:nth-child(8)");
      s.host("draw"); for (const t of s.state().teams) s.send(index(s, t.members[0]), "teamName", { name: ["WWWWWWWWWWWWWWWW", "Žluťoučcí koníčci".slice(0, 16), "Vosy", "Čtyři šneci"][s.state().teams.findIndex((x) => x.members[0] === t.members[0])] }); await jump(9000); await every("tymy", ".mates li", ".columns li:nth-child(2)");
      const lead = pages[1][1]; await lead.setViewportSize({ width: 390, height: 600 }); await lead.evaluate(() => scrollTo(0, 9999)); assert.ok(await lead.evaluate(() => scrollY) > 0);
      s.host("rules"); await lead.locator(".rulebook").waitFor(); assert.equal(await lead.evaluate(() => scrollY), 0, "nová obrazovka začíná nahoře"); await lead.setViewportSize({ width: 390, height: 844 }); await every("pravidla", ".rulebook", ".rulebook");
      s.host("trial"); await every("zkouska-odpocet", ".calm .place", ".count"); s.host("next"); const go = () => { shift += s.state().start - Date.now() + 200; }; const end = () => { shift += s.state().end - Date.now() + 4100; };
      end(); s.host("next"); await reload(); await every("pauza1", ".calm .next", ".pause h1"); for (const t of s.state().teams.slice(0, 2)) t.members.forEach((n) => s.send(index(s, n), "joker", { topic: 1, play: true }));
      s.host("next"); await every("odpocet", ".calm .place", ".count"); go(); for (let i = 0; i < 8; i++) { const v = s.state(i), t = v.me.team, first = v.teams[t].members[0] === v.me.no; if (t !== 3) s.send(i, "vote", { choice: t === 2 ? (first ? 1 : -1) : first ? 1 : 2 }); } await reload(); await every("otazka", ".asking h1", ".ask h1"); end(); await reload(); await every("odhaleni", ".calm .place", ".reveal h1");
      for (let q = 1; q < 50; q++) { s.host("next"); if (s.state().phase === "break") { if ([2, 4, 5].includes(s.state().topicNo)) { await reload(); await every("pauza" + s.state().topicNo, ".calm .next", ".pause h1"); } s.host("next"); } go(); const right = q % 4; for (let i = 0; i < 8; i++) s.send(i, "vote", { choice: s.state().kind === "solo" ? (s.state(i).me.team === 2 ? 9 : right) : q === 2 && s.state(i).me.team === 1 && s.state(i).me.no !== s.state().teams[1].members[0] ? 0 : q % 7 === s.state(i).me.team ? 3 - right : right });
        if (q === 4) { await reload(); await every("solo", ".asking h1", ".ask h1"); } if (q === 1) s.host("void"); end(); if (q === 4) { await reload(); await every("solo-odhaleni", ".calm .place", ".reveal h1"); } if (q === 1) s.host("void"); }
      s.host("next"); if (s.state().step === "r0") { await reload(); await every("rozstrel", ".calm .place", ".count"); go(); for (let i = 0; i < 8; i++) s.send(i, "vote", { choice: s.state(i).me.team === s.state().tied[0] ? 1 : 0 }); await reload(); await every("rozstrel-otazka", ".asking h1", ".ask h1"); end(); await reload(); await every("rozstrel-odhaleni", ".calm .place", ".reveal h1"); s.host("next"); }
      assert.equal(s.state().phase, "final"); await reload(); await every("konec", ".calm h1", ".podium"); Date.now = real;
    },
    // Televize nikde během otázky neprozradí volbu, hudba se střídá v půlce okruhu a rozbitá fotka nevadí.
    async media() {
      const s = await site({}), page = await open(s, "tv4", 1280, 720); let state;
      const base = { rev: 1, draws: 1, game: 1, total: 50, topics: 5, max: 8, me: null, voted: [1], players: NAMES.map((name, i) => ({ no: i + 1, name, team: i % 4, paused: false, away: false })), teams: [0, 1, 2, 3].map((t) => ({ name: "Tým " + t, members: [t + 1, t + 5], locked: false })) };
      const ask = (inTopic, topicNo = 1) => { state = { ...base, rev: ++base.rev, step: "q" + ((topicNo - 1) * 10 + inTopic - 1), phase: "question", kind: "team", topic: "Hudba", topicNo, inTopic, number: (topicNo - 1) * 10 + inTopic, text: "Otázka?", options: ["1", "2", "3", "4"], start: Date.now() - 1000, end: Date.now() + 59000, mine: null, mates: null, lead: null, lockAt: null }; };
      ask(1); await page.route("**/exec", (r) => r.fulfill({ json: { ok: true, state: { ...state, now: Date.now() } } }));
      await page.route("https://obrazky.test/**", (r) => (r.request().url().includes("spatna") ? r.abort() : r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"><rect width="100%" height="100%" fill="#888"/></svg>' })));
      await page.locator(".ask h1").waitFor(); await page.evaluate(() => { FOTKY.PHOTOS[0] = ["https://obrazky.test/okruh", null, "https://obrazky.test/druha", "https://obrazky.test/spatna"]; window.hrano = []; const old = HUDBA.topic; HUDBA.topic = (a, b) => { window.hrano.push([a, b].join()); old(a, b); }; });
      const src = () => page.evaluate(() => (document.querySelector(".photo img") || {}).src || null);
      ask(2); await page.waitForFunction(() => !FOTKY.waiting() && document.querySelector(".photo img")?.src.endsWith("druha")); assert.equal(await src(), "https://obrazky.test/druha"); await check(page, "tv-foto");
      ask(3); await page.waitForFunction(() => !document.body.classList.contains("with-photo")); assert.ok(await page.locator(".ask h1").count()); ask(4); await page.waitForFunction(() => document.querySelector(".photo img")?.src.endsWith("okruh"));
      ask(6); await page.waitForFunction(() => hrano.includes("1,6")); const songs = await page.evaluate(() => HUDBA.number()); assert.equal(songs, 1); ask(1, 2); await page.waitForFunction(() => hrano.includes("2,1")); assert.equal(await page.evaluate(() => HUDBA.number()), 2);
    },
    // Skutečné otázky (jen na počítači, kde jsou): každá se musí vejít na televizi i malý telefon. Hlásí jen čísla, žádné texty.
    async ostre() {
      if (!fs.existsSync(path.join(__dirname, "../skript/Otazky.gs"))) { console.log("     Otazky.gs tu není"); return; }
      const s = await site({ LEAD: 60000, TOPIC_LEAD: 60000, LIMIT: 60000, SOLO_LIMIT: 60000 }, { real: true }), real = Date.now; let shift = 0, seen = 0; Date.now = () => real() + shift;
      crowd(s); s.host("draw"); shift += 9000;
      const pages = await Promise.all([open(s, "tv4", 1920, 1080), open(s, "tv4", 1280, 640), open(s, "kviz4", 320, 568, 0), open(s, "kviz4", 390, 844, 3)]);
      await Promise.all(pages.map((p) => p.route(/wikimedia|justwatch/, (r) => r.abort())));
      const look = async (label, phone, tv) => { await Promise.all(pages.map(async (p, i) => {
        await p.reload(); await p.locator(i < 2 ? tv : phone).first().waitFor(); await p.evaluate(() => document.fonts.ready.then(() => scrollTo(0, 0)));
        for (const music of i < 2 ? [false, true] : [false]) { await p.evaluate((v) => { document.body.classList.toggle("music", v); dispatchEvent(new Event("resize")); }, music); const n = (await p.evaluate(overflow)).length; if (n) problems.push(`ostrá ${label}, okno ${i + 1}${music ? " s hudbou" : ""}: přetéká ${n}×`); } })); };
      const one = async (label) => { shift += s.state().start - Date.now() + 200; await look(label, ".asking h1", ".ask h1"); shift += s.state().end - Date.now() + 4100; await look(label + " odhalení", ".calm .place", ".reveal h1"); seen++; };
      s.host("trial"); await one("zkušební"); s.host("next");
      for (let q = 1; q <= 50; q++) { s.host("next"); if (s.state().phase === "break") s.host("next"); await one(String(q)); }
      for (let r = 1; r <= 2; r++) { s.host("next"); if (s.state().phase !== "question") break; await one("záložní " + r); }
      Date.now = real; assert.equal(seen, 53);
    },
    // Celá hra v osmi telefonech, body se počítají i nezávisle.
    // Běží ve dvou souběžných půlkách. Druhá si začátek hry odehraje rychle jen přes server.
    hra1: () => game(0, 25),
    hra2: () => game(25, 50),
    // Pomalá odezva Googlu: žádný potvrzený hlas se neztratí a spoluhráči ho uvidí do pěti sekund.
    async napor() {
      const s = await site({ LEAD: 5000, TOPIC_LEAD: 5000, LIMIT: 22000, SOLO_LIMIT: 9000 }, { delay: [800, 2500] }); crowd(s); s.host("draw"); const tv = await open(s, "tv4", 1280, 720), phones = await Promise.all(NAMES.map((_, i) => open(s, "kviz4", 390, 844, i))); void tv;
      s.host("trial"); await Promise.all(phones.map((p) => p.locator(".asking").waitFor())); const [x, y] = s.state().teams[0].members.map((n) => index(s, n)); await phones[y].locator(".answer").nth(2).click(); await nap(3500);
      const start = Date.now(); await phones[x].locator(".answer").nth(3).click(); await phones[y].locator(".answer.a3 small").waitFor(); const slow = Date.now() - start; console.log("     hlas spoluhráče vidět za", slow, "ms"); assert.ok(slow < 5000);
      // Všichni rychle mění názor, platit má poslední klepnutí.
      await Promise.all(phones.map(async (p, i) => { for (const c of [0, 1, i % 4]) { const a = p.locator(".answer").nth(c); if (await a.isEnabled()) await a.click(); await nap(120); } })); await nap(6500);
      const picks = await Promise.all(phones.map((p) => p.locator(".answer.picked b").textContent())); const seen = NAMES.map((_, i) => "ABCD"[s.state(i).mine]); assert.deepEqual(seen, picks); assert.deepEqual(seen, NAMES.map((_, i) => "ABCD"[i % 4]));
    },
  };
  const which = process.argv[2] ? process.argv.slice(2) : Object.keys(jobs);
  for (const name of which) { const t = Date.now(); try { await jobs[name](); console.log("ok", name, Math.round((Date.now() - t) / 1000) + " s"); } catch (e) { problems.push(name + ": " + e.stack.split("\n").slice(0, 9).join("\n")); } }
  await browser.close(); console.log(problems.length ? [...new Set(problems)].join("\n") : "Vše prošlo"); process.exit(problems.length ? 1 : 0);
})();
