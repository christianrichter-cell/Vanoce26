// Spuštění: NODE_PATH=<složka s playwright>/node_modules node tests/ui.test.js [část/počet částí, např. 0/3]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), assert = require("assert");
const server = require("./dev-server.js"), { FILMS } = require("../films.js");
const out = path.join(__dirname, "out");
const sizes = [[320, 568], [360, 640], [375, 667], [390, 664], [390, 750], [393, 852], [768, 1024], [1280, 800]];
const NOW = new Date("2026-12-20T18:00:00+01:00");

const overflow = () => {
  const bad = [], W = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > W) bad.push("stránka je širší než displej");
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, p = n.parentElement;
    if (!n.data.trim() || p.closest("script,noscript") || (p.closest(".poster") && p.closest(".poster").querySelector("img"))) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const box = (p.closest(".ball,.choice,.go,.link,.status,.poster,.grid li") || p).getBoundingClientRect();
    for (const b of r.getClientRects()) if (b.left < -0.5 || b.right > W + 0.5 || b.left < box.left - 1 || b.right > box.right + 1 || (p.closest(".ball,.choice,.poster") && (b.top < box.top - 2 || b.bottom > box.bottom + 2))) { bad.push(n.data); break; }
  }
  return bad;
};

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch();
  const problems = [];
  const open = async (w, h, at = NOW, big = false) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 2 : 1, hasTouch: w < 700, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => problems.push("chyba: " + e.message));
    await page.clock.setFixedTime(at);
    if (big) await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = "150%"; }));
    await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const layout = async ([w, h], big) => {
    const tag = `${w}x${h}${big ? "-velke-pismo" : ""}`;
    const page = await open(w, h, NOW, big);
    const check = async (where) => { for (const b of await page.evaluate(overflow)) problems.push(`${tag} ${where}: ${b}`); };
    const shot = (n, full) => page.screenshot({ path: `${out}/${tag}-${n}.png`, fullPage: !!full });
    if (h >= 640 && !big && await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 1)) problems.push(`${tag}: úvod se nevejde na obrazovku`);
    await check("jména"); await shot("1-jmena");
    await page.getByRole("button", { name: "Káťa" }).click();
    let fits = 0;
    for (let i = 0; i < FILMS.length; i++) {
      await check(FILMS[i].title);
      if (await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1)) fits++;
      const seen = await page.evaluate(() => document.body.innerText);
      if (/ČT|Nova|Prima|Netflix|Oneplay|HBO|Televize|CS Film|\d:\d\d/.test(seen)) problems.push(`${tag} ${FILMS[i].title}: je vidět vysílání`);
      if (!seen.includes("Made By Káťa")) problems.push(`${tag}: chybí patička`);
      const dims = await page.locator(".choice").evaluateAll((all) => [...new Set(all.map((b) => { const r = b.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }))]);
      if (dims.length !== 1) problems.push(`${tag}: tlačítka nejsou stejně velká: ${dims.join(", ")}`);
      if (i === 1 || i === 32) { await page.waitForTimeout(700); await shot("2-film" + (i + 1)); }
      await page.getByRole("button", { name: "Další", exact: true }).click();
    }
    await page.evaluate(() => { const v = {}; for (let i = 1; i <= 34; i++) v[i] = [2, 1, 0, -1, 1][i % 5]; localStorage.setItem("v26-votes-Káťa", JSON.stringify(v)); });
    await page.reload(); await check("přehled"); await page.waitForTimeout(900); await shot("3-prehled", true);
    await page.context().close();
    return `${tag}: na jednu obrazovku bez posouvání ${fits}/34`;
  };
  const voting = async () => {
    const page = await open(375, 667);
    await page.getByRole("button", { name: "Barča" }).click();
    for (let i = 0; i < FILMS.length; i++) {
      await page.getByRole("heading", { name: FILMS[i].title, exact: true }).waitFor();
      await page.getByRole("button", { name: ["Chci", "Klidně", "Radši ne", "Je mi to jedno"][i % 4], exact: true }).click();
    }
    await page.getByRole("heading", { name: "Hotovo, díky!" }).waitFor();
    await page.waitForFunction(() => localStorage.getItem("v26-pending-Barča") === "null");
    const col = () => server.google.sheets["Hlasy"].cells.slice(1).map((r) => r[6]);
    assert.deepEqual(col(), FILMS.map((_, i) => ["Chci", "Klidně", "Radši ne", "Je mi to jedno"][i % 4]));
    await page.getByRole("button", { name: "Pelíšky" }).click();
    await page.context().setOffline(true);
    await page.getByRole("button", { name: "Je mi to jedno", exact: true }).click();
    await page.getByText("Hlas zatím není odeslaný").waitFor();
    assert.equal(col()[20], "Chci");
    await page.context().setOffline(false);
    await page.waitForFunction(() => localStorage.getItem("v26-pending-Barča") === "null", null, { timeout: 12000 });
    assert.equal(col()[20], "Je mi to jedno");
    await page.getByRole("button", { name: /Změnit jméno/ }).click();
    await page.getByRole("button", { name: "Chris" }).click();
    assert.equal(await page.locator('[aria-pressed="true"]').count(), 0);
    await page.reload();
    await page.getByRole("button", { name: "Hlasuje Chris. Změnit jméno." }).waitFor();
    await page.context().close();
    return "hlasování, výpadek sítě, přepnutí jména: v pořádku";
  };
  const chain = async () => {
    const page = await open(375, 667);
    const heading = (name) => page.getByRole("heading", { name, exact: true }).waitFor({ timeout: 4000 });
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("v26-votes-Slávek")));
    const vote = (name) => page.getByRole("button", { name, exact: true }).click();
    await page.getByRole("button", { name: "Slávek" }).click();
    await vote("Chci"); await heading(FILMS[1].title);
    await vote("Je mi to jedno"); await heading(FILMS[2].title);
    // Skutečný dotyk: položit prst, přejet, zvednout. Stránka se nesmí posunout.
    const cdp = await page.context().newCDPSession(page);
    const box = await page.locator(".lights").boundingBox();
    const x = (i) => box.x + (box.width * (i + 0.5)) / FILMS.length, y = box.y + box.height / 2;
    const touch = (type, i) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: x(i), y: y }] });
    await touch("touchStart", 2);
    for (let i = 3; i <= 30; i++) { await touch("touchMove", i); if (i % 9 === 0) await heading(FILMS[i].title); }
    await heading(FILMS[30].title);
    for (let i = 29; i >= 0; i--) await touch("touchMove", i);
    await touch("touchEnd");
    await heading(FILMS[0].title);
    // Změna hlasu uprostřed zadávání, pak návrat na první film bez hlasu.
    assert.equal(await page.locator('[aria-pressed="true"]').textContent(), "Chci");
    await vote("Radši ne"); await heading(FILMS[2].title);
    assert.deepEqual(await saved(), { 1: -1, 2: 0 });
    await vote("Zpět"); await heading(FILMS[1].title);
    await vote("Klidně"); await heading(FILMS[2].title);
    assert.deepEqual(await saved(), { 1: -1, 2: 1 });
    // Posun hned po hlasu nesmí přebít automatický přechod.
    await vote("Chci"); await touch("touchStart", 20); await touch("touchEnd");
    await page.waitForTimeout(600); await heading(FILMS[20].title);
    // Tah po řetězu v přehledu ukazuje název a po zvednutí film otevře.
    await vote("Přehled"); await page.getByRole("heading", { name: "Zbývá 31 filmů" }).waitFor();
    await touch("touchStart", 5); await touch("touchMove", 33);
    assert.equal(await page.locator(".tip").textContent(), FILMS[33].title);
    for (const b of await page.evaluate(overflow)) problems.push("bublina: " + b);
    await page.screenshot({ path: out + "/retez-prehled.png" });
    await touch("touchEnd"); await heading(FILMS[33].title);
    await page.locator(".lights").focus(); await page.keyboard.press("ArrowLeft"); await heading(FILMS[32].title);
    await page.context().close();
    return "řetěz prstem, změny hlasu během zadávání i zpětně: v pořádku";
  };
  const closed = async () => {
    const page = await open(375, 667, new Date("2026-12-23T20:00:01+01:00"));
    await page.getByRole("button", { name: "Matouš" }).click();
    await page.getByRole("heading", { name: "Hlasování skončilo" }).waitFor();
    await page.getByRole("button", { name: "Klaus" }).click();
    assert.equal(await page.locator(".choice:disabled").count(), 4);
    await page.context().close();
    return "po uzávěrce nejde hlasovat: v pořádku";
  };
  const noPosters = async () => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(NOW);
    await page.route("**/images.justwatch.com/**", (r) => r.abort());
    await page.goto(`http://localhost:${server.address().port}/`);
    await page.getByRole("button", { name: "Chris" }).click();
    await page.getByRole("button", { name: "Přehled", exact: true }).click();
    await page.waitForTimeout(500);
    for (const b of await page.evaluate(overflow)) problems.push("bez plakátů: " + b);
    await page.screenshot({ path: out + "/bez-plakatu.png" });
    await ctx.close();
    return "výpadek plakátů: zkontrolováno";
  };
  const jobs = [...sizes.map((s) => () => layout(s)), () => layout([360, 640], true), voting, closed, noPosters, chain];
  const [part, of] = (process.argv[2] || "0/1").split("/").map(Number);
  const results = await Promise.allSettled(jobs.filter((_, i) => i % of === part).map((job) => job()));
  for (const r of results) { if (r.status === "rejected") problems.push(String(r.reason).slice(0, 500)); else console.log(r.value); }
  await browser.close(); server.close();
  console.log(problems.length ? "PROBLÉMY:\n" + [...new Set(problems)].join("\n") : "Nic nepřetéká, vše prošlo.");
  process.exit(problems.length ? 1 : 0);
})();
