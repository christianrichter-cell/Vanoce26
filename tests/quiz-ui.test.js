// Spuštění: NODE_PATH=<složka s playwright>/node_modules node tests/quiz-ui.test.js [hra|vypadek|velikosti|fotky|fotky-velikosti]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), assert = require("assert"), create = require("./dev-server.js");
const NAMES = ["Chris", "Káťa", "Maxmiliánka", "Švagr Zdeněk", "Babička Mája", "Teta Růžena", "Děda", "Strýc Alois", "Bára", "WWWWWWWWWWWW", "Matouš"];
const uid = (i) => String(i).padStart(16, "0");
const enter = async (p, name) => { await p.getByLabel("Tvoje jméno").fill(name); await p.getByRole("button", { name: /Vstoupit do hry|Uložit jméno/ }).click(); };
const out = path.join(__dirname, "out"); fs.mkdirSync(out, { recursive: true });
const problems = [];
// Text nesmí vylézt z okna ani ze svého rámečku.
const overflow = () => {
  const bad = [], W = innerWidth, H = document.body.classList.contains("tv") ? innerHeight : 1e9, walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  if (document.documentElement.scrollWidth > W) bad.push("stránka je širší");
  while (walk.nextNode()) {
    const p = walk.currentNode.parentElement; if (!walk.currentNode.data.trim() || (p.closest(".crew") && /^W+$/.test(walk.currentNode.data)) || p.closest("script,noscript,details:not([open]) form")) continue;
    const r = document.createRange(); r.selectNodeContents(walk.currentNode);
    const box = (p.closest(".answer,.crew li,.go,.table li,.step") || document.documentElement).getBoundingClientRect();
    for (const b of r.getClientRects()) if (b.left < -1 || b.right > W + 1 || b.top < -1 || b.bottom > H + 1 || b.left < box.left - 1 || b.right > box.right + 1 || b.bottom > box.bottom + 4) { bad.push(walk.currentNode.data); break; }
  }
  // Přehrávač hudby nesmí překrýt text ani QR kód.
  const music = document.body.classList.contains("music") && document.querySelector(".music-box").getBoundingClientRect();
  if (music) for (const n of document.querySelectorAll(".stage h1,.stage p,.stage li,.stage img,.answer,.timer,.step")) {
    const r = document.createRange(); r.selectNodeContents(n);
    const b = n.matches("h1,p") ? r.getBoundingClientRect() : n.getBoundingClientRect();
    if (b.width && b.right > music.left && b.left < music.right && b.top < music.bottom && b.bottom > music.top) bad.push("pod přehrávačem: " + (n.textContent || n.className));
  }
  return bad;
};
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const site = async (quick) => { const s = create({ quick }); await new Promise((r) => s.listen(0, "127.0.0.1", r)); s.ask = (m) => JSON.parse(s.google.doPost({ postData: { contents: JSON.stringify(m) } }).text); s.state = (name) => s.ask({ quiz: "state", name }).state; return s; };
  const open = async (s, p, w, h) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" }); ctx.setDefaultTimeout(12000);
    const page = await ctx.newPage(); page.on("pageerror", (e) => problems.push("chyba: " + e.message)); page.on("dialog", (d) => d.accept());
    await page.goto(`http://localhost:${s.address().port}/${p}`); return page;
  };
  const check = async (page, name) => { await page.evaluate(() => document.fonts.ready); const bad = await page.evaluate(overflow); if (bad.length) problems.push(name + ": " + bad.join(" / ")); await page.screenshot({ path: path.join(out, "kviz-" + name + ".png") });
    if (await page.locator("body.tv").count()) {
      const music = (on) => page.evaluate((v) => { document.body.classList.toggle("music", v); dispatchEvent(new Event("resize")); }, on);
      await music(true); const more = await page.evaluate(overflow); if (more.length) problems.push(name + " s hudbou: " + more.join(" / ")); await page.screenshot({ path: path.join(out, "kviz-" + name + "-hudba.png") }); await music(false);
    } };
  const lead = async (page) => { await page.getByText("Vést hru").click(); await page.getByLabel("Heslo").fill("tajneheslo"); await page.getByRole("button", { name: "Odemknout" }).click(); };
  const jobs = {
    async hra() {
      const s = await site({ QUIZ_LEAD: 1500, QUIZ_TOPIC_LEAD: 1500 });
      const tv = await open(s, "tv", 1920, 1080), phones = [];
      for (const name of NAMES) { const p = await open(s, "kviz", 390, 750); if (name === "Káťa") { await enter(p, "chris"); await p.getByText("Tohle jméno už někdo má").waitFor(); } await enter(p, name); await p.getByText("Jsi ve hře").waitFor(); phones.push(p); }
      const boss = phones[0];
      await boss.getByText("Vést hru").click(); await boss.getByLabel("Heslo").fill("spatne"); await boss.getByRole("button", { name: "Odemknout" }).click(); await boss.getByText("Heslo nesedí.").waitFor();
      await lead(boss); await boss.getByRole("button", { name: "Spustit kvíz" }).waitFor();
      await tv.waitForFunction(() => document.querySelectorAll(".crew .in").length === 11); await check(tv, "tv-lobby"); await check(boss, "telefon-lobby");
      for (let q = 0; q < 20; q++) {
        await boss.getByRole("button", { name: q ? "Další otázka" : "Spustit kvíz" }).click();
        if (q === 5) { await tv.locator(".count").waitFor(); await check(tv, "tv-odpocet"); }
        await Promise.all(phones.map(async (p, i) => { await p.locator(".asking h1", { hasText: `číslo ${q + 1},` }).waitFor(); if (q === 1 && i === 10) { await p.waitForTimeout(1500); await check(tv, "tv-otazka"); } if (q === 1 && i === 1) { await check(p, "telefon-otazka"); } await p.locator(".answer").nth(i < 3 ? q % 4 : (q + i) % 4).click(); }));
        await tv.locator(".reveal").waitFor(); await boss.getByText("Správně!").waitFor();
        if (q === 6) { await check(tv, "tv-odhaleni"); await check(boss, "telefon-odhaleni"); await phones[3].getByText("Tentokrát vedle").waitFor(); await check(phones[3], "telefon-vedle"); }
      }
      await boss.getByRole("button", { name: "Ukázat vítěze" }).click(); await tv.locator(".podium").waitFor(); await check(tv, "tv-konec"); await boss.getByText(/Vítězství|Konec hry/).waitFor(); await check(boss, "telefon-konec");
      const v = s.state(); assert.equal(v.phase, "final"); assert.ok(v.players[0].score > 18000, String(v.players[0].score));
      await boss.getByRole("button", { name: "Začít novou hru" }).click(); await tv.getByText("Namiř telefon").waitFor(); await phones[3].getByLabel("Tvoje jméno").waitFor(); assert.equal(await phones[3].getByLabel("Tvoje jméno").inputValue(), "Švagr Zdeněk");
    },
    async vypadek() {
      const s = await site({ QUIZ_LEAD: 1500, QUIZ_TOPIC_LEAD: 1500, QUIZ_LIMIT: 7000, QUIZ_GRACE: 3000 });
      const a = await open(s, "kviz", 390, 750), b = await open(s, "kviz", 390, 750);
      await enter(a, "Chris"); await a.getByText("Změnit jméno").click(); await enter(a, "Barča"); await a.getByText("Jsi ve hře, Barča").waitFor();
      assert.deepEqual(s.state().players.map((p) => p.name), ["Barča"]);
      await b.getByLabel("Tvoje jméno").fill("Ká"); await b.waitForTimeout(3000); assert.equal(await b.getByLabel("Tvoje jméno").inputValue(), "Ká"); await enter(b, "Káťa"); await b.getByText("Jsi ve hře").waitFor(); await lead(b);
      await b.getByRole("button", { name: "Spustit kvíz" }).click(); await a.locator(".answer").first().waitFor();
      // Odpověď dorazí až po výpadku, ale platí čas klepnutí.
      await a.context().setOffline(true); await a.locator(".answer").first().click(); await a.waitForTimeout(2500); assert.equal(s.state().players[0].answered, false); await a.context().setOffline(false);
      await a.getByText("Odpověď je uložená").waitFor(); await a.reload(); await a.locator(".answer.picked").waitFor();
      await b.getByText("Čas vypršel").waitFor(); await b.getByText("Bez odpovědi").waitFor(); await a.getByText("Správně!").waitFor(); assert.ok(s.state().players.find((p) => p.name === "Barča").score > 850);
      // Rozepsané heslo přežije dotazy na stav.
      await a.getByText("Vést hru").click(); await a.getByLabel("Heslo").fill("rozepsane"); await a.waitForTimeout(3000); assert.equal(await a.getByLabel("Heslo").inputValue(), "rozepsane");
    },
    async velikosti() {
      const s = await site({ QUIZ_LEAD: 100, QUIZ_TOPIC_LEAD: 100, QUIZ_LIMIT: 2500, QUIZ_GRACE: 100 });
      const phones = []; for (const [w, h] of [[320, 568], [360, 640], [430, 932]]) phones.push([w, await open(s, "kviz", w, h)]);
      const tvs = []; for (const [w, h] of [[1920, 940], [1280, 640], [3840, 2160], [1440, 900]]) tvs.push([w, await open(s, "tv", w, h)]);
      const every = async (label, text) => Promise.all([...phones, ...tvs].map(async ([w, p]) => { await p.locator(text).first().waitFor(); await check(p, label + "-" + w); }));
      await every("jmena", ".entry h1, .lobby h1");
      for (const [i, [, p]] of phones.entries()) { await enter(p, NAMES[[3, 9, 4][i]]); await p.getByText("Jsi ve hře").waitFor(); }
      NAMES.filter((_, i) => ![3, 9, 4].includes(i)).forEach((name, i) => s.ask({ quiz: "join", name, id: uid(i) }));
      for (const [, p] of tvs) await p.waitForFunction(() => document.querySelectorAll(".crew .in").length === 11);
      await every("lobby", ".calm h1, .lobby h1");
      const next = () => { const v = s.state(); s.ask({ quiz: "host", password: "tajneheslo", action: "next", q: v.q, game: v.game }); };
      const all = () => { const v = s.state(); for (let i = 0; i < 8; i++) s.ask({ quiz: "answer", id: uid(i), game: v.game, q: v.q, choice: i % 4, ms: 100 + i * 900 }); };
      next(); await every("otazka", ".asking h1, .ask h1"); all(); await every("odhaleni", ".calm .place, .reveal h1");
      for (let i = 1; i < 20; i++) { next(); all(); await new Promise((r) => setTimeout(r, 2720)); }
      next(); await every("konec", ".calm h1, .podium");
    },
    // Každá fotka se načte, text je čitelný a bez obrázků kvíz vypadá jako dřív.
    async fotky(small) {
      const s = await site({}), file = path.join(__dirname, "../apps-script/Otazky.gs");
      const topics = fs.existsSync(file) ? JSON.parse(Buffer.from([...fs.readFileSync(file, "utf8").matchAll(/"([^"]+)"/g)].map((m) => m[1]).join(""), "base64")) : require("./zkusebni-otazky.js");
      const players = NAMES.map((name, i) => ({ name, score: 1000 * i, gain: 0, answered: i % 2 > 0 }));
      const walk = async (t, w, h, blocked) => {
        const page = await open(s, "kviz", w, h); let state;
        await page.route("**/exec", (r) => r.fulfill({ json: { ok: true, state: { ...state, now: Date.now() } } }));
        if (blocked) await page.route("https://images.justwatch.com/**", (r) => r.abort());
        const set = (i, phase, lead) => { const q = topics[t].questions[i], start = Date.now() + lead; state = { game: 1, phase, q: t * 5 + i, total: 25, max: 11, me: null, players, topic: topics[t].name, topicNo: t + 1, topics: 5, inTopic: i + 1, text: q.text, options: q.options, start, end: start + 20000, mine: null, ...(phase === "reveal" ? { correct: q.correct, fact: q.fact, counts: [2, 3, 4, 2] } : {}) }; };
        const shown = async (name) => { if (blocked) { assert.equal(await page.locator(".with-photo").count(), 0); } else await page.waitForFunction(() => !FOTKY.waiting() && document.querySelector(".photo img").naturalWidth > 1000); await check(page, name); };
        set(0, "question", 60000); await page.goto(page.url().replace("/kviz", "/tv")); await page.locator(".count").waitFor(); if (blocked) await page.waitForTimeout(500); await shown(`foto-${w}-${t + 1}-0`);
        for (let i = 0; i < (blocked ? 1 : 5); i++) {
          if (i) { set(i, "question", 60000); await page.getByText(`Otázka ${t * 5 + i + 1} z 25`).waitFor(); await shown(`foto-${w}-${t + 1}-${i + 1}`); }
          set(i, "question", -1000); await page.locator(".ask").waitFor(); await shown(`foto-${w}-${t + 1}-${i + 1}-otazka`);
          if (!i) { set(i, "reveal", -9000); await page.locator(".reveal").waitFor(); await shown(`foto-${w}-${t + 1}-${i + 1}-odhaleni`); }
        }
        await page.context().close();
      };
      if (!small) await Promise.all(topics.map((_, t) => walk(t, 1920, 1080)));
      else await Promise.all([walk(0, 1280, 640), walk(4, 3840, 2160), walk(1, 1440, 900, true)]);
    },
  };
  jobs["fotky-velikosti"] = () => jobs.fotky(true);
  const which = process.argv[2] ? [process.argv[2]] : Object.keys(jobs);
  for (const name of which) try { await jobs[name](); console.log("ok", name); } catch (e) { problems.push(name + ": " + e.stack.split("\n").slice(0, 8).join("\n")); }
  await browser.close(); console.log(problems.length ? [...new Set(problems)].join("\n") : "Vše prošlo"); process.exit(problems.length ? 1 : 0);
})();
