// Spuštění: NODE_PATH=<složka s playwright>/node_modules node tests/ui.test.js [část/počet částí, např. 0/3]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), assert = require("assert");
const create = require("./dev-server.js"), { VOTE_FILMS: FILMS } = require("../films.js");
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
    const box = (p.closest(".ball,.choice,.go,.link,.status,.poster,.grid li,.count,.empty") || p).getBoundingClientRect();
    for (const b of r.getClientRects()) if (b.left < -0.5 || b.right > W + 0.5 || b.left < box.left - 1 || b.right > box.right + 1 || (p.closest(".ball,.choice,.poster") && (b.top < box.top - 2 || b.bottom > box.bottom + 2))) { bad.push(n.data); break; }
  }
  return bad;
};

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const servers = [];
  const site = async () => { const s = create(); await new Promise((r) => s.listen(0, "127.0.0.1", r)); servers.push(s); return s; };
  const browser = await chromium.launch();
  const problems = [];
  const open = async (server, w, h, at = NOW, big = false) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 2 : 1, hasTouch: w < 700, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(12000);
    page.on("pageerror", (e) => problems.push("chyba: " + e.message));
    await page.clock.setFixedTime(at);
    if (big) await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = "150%"; }));
    await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const layout = async ([w, h], big) => {
    const server = await site();
    const tag = `${w}x${h}${big ? "-velke-pismo" : ""}`;
    const page = await open(server, w, h, NOW, big);
    const check = async (where) => { for (const b of await page.evaluate(overflow)) problems.push(`${tag} ${where}: ${b}`); };
    const shot = (n, full) => page.screenshot({ path: `${out}/${tag}-${n}.png`, fullPage: !!full });
    if (h >= 640 && !big && await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 1)) problems.push(`${tag}: úvod se nevejde na obrazovku`);
    await check("jména"); await shot("1-jmena");
    await page.getByRole("button", { name: "Káťa" }).click();
    await page.locator("#app .choice").first().waitFor();
    let fits = 0;
    for (let i = 0; i < FILMS.length; i++) {
      await check(FILMS[i].title);
      if (await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1)) fits++;
      const seen = await page.evaluate(() => document.body.innerText);
      if (/ČT|Nova|Prima|Netflix|Oneplay|HBO|Televize|CS Film|\d:\d\d/.test(seen)) problems.push(`${tag} ${FILMS[i].title}: je vidět vysílání`);
      if (!seen.includes("Made By Káťa")) problems.push(`${tag}: chybí patička`);
      const dims = await page.locator("#app .choice").evaluateAll((all) => [...new Set(all.map((b) => { const r = b.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }))]);
      if (dims.length !== 1) problems.push(`${tag}: tlačítka nejsou stejně velká: ${dims.join(", ")}`);
      if (i === 1 || i === 32) { await page.waitForTimeout(700); await shot("2-film" + (i + 1)); }
      await page.getByRole("button", { name: "Další", exact: true }).click();
    }
    await page.evaluate(() => { const v = {}; for (let i = 1; i <= 34; i++) v[i] = [2, 1, 0, -1, 1][i % 5]; localStorage.setItem("v26-votes-Káťa", JSON.stringify(v)); localStorage.setItem("v26-pending-Káťa", JSON.stringify(v)); });
    await page.reload(); await check("přehled"); await page.waitForTimeout(900); await shot("3-prehled", true);
    await page.context().close();
    return `${tag}: na jednu obrazovku bez posouvání ${fits}/34`;
  };
  const voting = async () => {
    const server = await site();
    const page = await open(server, 375, 667);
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
    const server = await site();
    const page = await open(server, 375, 667);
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
  const dragging = async () => {
    const server = await site();
    const page = await open(server, 375, 667);
    const name = "Markét", column = 3;
    await page.evaluate((n) => { const v = {}; for (let i = 1; i <= 34; i++) v[i] = i <= 20 ? 2 : 1; localStorage.setItem("v26-name", JSON.stringify(n)); localStorage.setItem("v26-votes-" + n, JSON.stringify(v)); localStorage.setItem("v26-pending-" + n, JSON.stringify(v)); }, name);
    await page.reload();
    const saved = (id) => page.evaluate(([n, i]) => JSON.parse(localStorage.getItem("v26-votes-" + n))[i], [name, id]);
    const synced = () => page.waitForFunction((n) => localStorage.getItem("v26-pending-" + n) === "null", name);
    const cell = (id) => server.google.sheets["Hlasy"].cells[id][column];
    const middle = async (selector) => { const b = await page.locator(selector).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, at) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
    assert.equal(await page.locator(".group").count(), 4);
    assert.equal(await page.locator(".group .empty").count(), 2);
    // Rychlé přejetí prstem jen posouvá stránku.
    let from = await middle('[data-film="4"]');
    await touch("touchStart", from);
    for (let i = 1; i <= 10; i++) await touch("touchMove", { x: from.x, y: from.y - i * 20 });
    await touch("touchEnd");
    await touch("touchStart", from); await page.waitForTimeout(400);
    assert.equal(await page.locator(".ghost").count(), 0, "při dojíždění se plakát nechytá");
    await touch("touchEnd");
    await page.getByRole("heading", { name: "Hotovo, díky!" }).waitFor();
    await page.evaluate(() => new Promise((done) => { let y = scrollY, still = 0; const t = setInterval(() => { still = scrollY === y ? still + 1 : 0; y = scrollY; if (still > 3) { clearInterval(t); done(); } }, 60); }));
    assert.ok(await page.evaluate(() => scrollY) > 60, "stránka se má posunout");
    assert.equal(await page.locator(".ghost").count(), 0);
    // Podržet, přetáhnout na spodní lištu, pustit.
    const place = await page.evaluate(() => scrollY);
    from = await middle('[data-film="7"]');
    await touch("touchStart", from);
    await page.waitForTimeout(450);
    assert.equal(await page.locator(".ghost").count(), 1);
    const to = await middle('.dock [data-drop="-1"]');
    for (let i = 1; i <= 8; i++) await touch("touchMove", { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
    assert.equal(await page.locator(".dock .over").textContent(), "Radši ne");
    for (const b of await page.evaluate(overflow)) problems.push("přetahování: " + b);
    await page.screenshot({ path: out + "/pretahovani.png" });
    await touch("touchEnd");
    await page.waitForFunction(() => !document.querySelector(".ghost"));
    assert.equal(await saved(7), -1);
    assert.equal(await page.locator('.g-1 [data-film="7"]').count(), 1);
    assert.ok(Math.abs(await page.evaluate(() => scrollY) - place) < 260, "přehled má zůstat na místě");
    await synced();
    assert.equal(cell(7), "Radši ne");
    assert.equal(cell(8), "Chci");
    // Puštění mimo skupiny a Escape nic nezmění.
    await page.evaluate(() => scrollTo(0, 0));
    from = await middle('[data-film="1"]');
    await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(from.x + 30, from.y, { steps: 4 }); await page.keyboard.press("Escape"); await page.mouse.up();
    assert.equal(await saved(1), 2);
    // Myší rovnou do skupiny na stránce. Po puštění se nesmí otevřít film.
    const wide = await open(server, 1280, 1600);
    await wide.evaluate(() => { const v = {}; for (let i = 1; i <= 34; i++) v[i] = i <= 20 ? 2 : 1; localStorage.setItem("v26-name", '"Matouš"'); localStorage.setItem("v26-votes-Matouš", JSON.stringify(v)); localStorage.setItem("v26-pending-Matouš", JSON.stringify(v)); });
    await wide.reload();
    const a = await wide.locator('[data-film="2"]').boundingBox(), z = await wide.locator(".g1 h2").boundingBox();
    await wide.mouse.move(a.x + 20, a.y + 20); await wide.mouse.down(); await wide.mouse.move(z.x + 100, z.y + 10, { steps: 10 }); await wide.mouse.up();
    assert.equal(await wide.locator('.g1 [data-film="2"]').count(), 1);
    await wide.waitForTimeout(150);
    await wide.getByRole("heading", { name: "Hotovo, díky!" }).waitFor();
    await wide.locator('[data-film="2"]').click();
    await wide.getByRole("heading", { name: "Pyšná princezna" }).waitFor();
    await page.context().close(); await wide.context().close();
    return "přetahování prstem i myší včetně zápisu do tabulky: v pořádku";
  };
  const devices = async () => {
    const server = await site();
    const now = new Date("2026-12-20T12:00:00+01:00");
    const all = (value) => Object.fromEntries(FILMS.map((f) => [f.id, value]));
    server.google.save_({ name: "Chris", votes: all(2) }, now);
    server.google.save_({ name: "Barča", votes: { 1: -1 } }, now);
    const cell = (id) => server.google.sheets["Hlasy"].cells[id][1];
    const idle = (p) => p.waitForFunction(() => localStorage.getItem("v26-pending-Chris") === "null");
    // Nový telefon: po výběru jména jsou vidět všechny hlasy z jiného zařízení.
    const phone = await open(server, 375, 667), mac = await open(server, 1280, 900);
    for (const p of [phone, mac]) {
      await p.getByRole("button", { name: "Chris" }).click();
      await p.getByRole("heading", { name: "Hotovo, díky!" }).waitFor();
      assert.equal(await p.locator(".g2 [data-film]").count(), 34);
    }
    // Změna na Macu, potom jiná na telefonu se starší kopií: nesmí se navzájem přepsat.
    const change = async (p, id, label) => { await p.locator(`[data-film="${id}"]`).click(); await p.getByRole("button", { name: label, exact: true }).click(); await p.getByRole("heading", { name: "Hotovo, díky!" }).waitFor(); await idle(p); };
    await change(mac, 5, "Radši ne");
    await change(phone, 9, "Klidně");
    assert.deepEqual([cell(5), cell(9), cell(1)], ["Radši ne", "Klidně", "Chci"]);
    // Po znovuotevření se obě změny ukážou všude.
    for (const p of [phone, mac]) {
      await p.reload();
      await p.locator('.g-1 [data-film="5"]').waitFor();
      await p.locator('.g1 [data-film="9"]').waitFor();
    }
    // Návrat na stránku, která zůstala otevřená.
    server.google.save_({ name: "Chris", votes: { 12: 0 } }, now);
    await phone.waitForTimeout(100);
    await phone.evaluate(() => { const real = performance.now.bind(performance); performance.now = () => real() + 20000; document.dispatchEvent(new Event("visibilitychange")); });
    await phone.locator('.g0 [data-film="12"]').waitFor();
    // Jiné jméno má svoje hlasy a pokračuje prvním filmem bez hlasu.
    await phone.getByRole("button", { name: /Změnit jméno/ }).click();
    await phone.getByRole("button", { name: "Barča" }).click();
    await phone.getByRole("heading", { name: "Pyšná princezna" }).waitFor();
    // Neodeslané hlasy ze starší verze stránky se nesmí ztratit.
    const old = await open(server, 390, 664);
    await old.evaluate(() => { localStorage.setItem("v26-name", '"Slávek"'); localStorage.setItem("v26-votes-Slávek", '{"3":2}'); localStorage.setItem("v26-pending-Slávek", '"123-0.5"'); });
    await old.reload();
    await old.waitForFunction(() => localStorage.getItem("v26-pending-Slávek") === "null");
    assert.equal(server.google.sheets["Hlasy"].cells[3][4], "Chci");
    // Se starým skriptem v tabulce stránka dál funguje jako dřív.
    const legacy = await open(server, 390, 664);
    await legacy.route("**/exec", (r) => (JSON.parse(r.request().postData()).load ? r.fulfill({ json: { ok: false, error: "bad request" } }) : r.continue()));
    await legacy.getByRole("button", { name: "Matouš" }).click();
    await legacy.getByRole("button", { name: "Chci", exact: true }).click();
    await legacy.waitForFunction(() => localStorage.getItem("v26-pending-Matouš") === "null");
    assert.equal(server.google.sheets["Hlasy"].cells[1][5], "Chci");
    for (const p of [phone, mac, old, legacy]) await p.context().close();
    return "stejné hlasy na více zařízeních: v pořádku";
  };
  const closed = async () => {
    const server = await site();
    const page = await open(server, 375, 667, new Date("2026-12-23T12:00:01+01:00"));
    await page.getByRole("button", { name: "Matouš" }).click();
    await page.getByRole("heading", { name: "Hlasování skončilo" }).waitFor();
    await page.getByRole("button", { name: "Klaus" }).click();
    assert.equal(await page.locator(".choice:disabled").count(), 4);
    await page.context().close();
    return "po uzávěrce nejde hlasovat: v pořádku";
  };
  const noPosters = async () => {
    const server = await site();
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
  const jobs = [...sizes.map((s) => () => layout(s)), () => layout([360, 640], true), voting, closed, noPosters, chain, dragging, devices];
  const [part, of] = (process.argv[2] || "0/1").split("/").map(Number);
  const results = await Promise.allSettled(jobs.filter((_, i) => i % of === part).map((job) => job()));
  for (const r of results) { if (r.status === "rejected") problems.push(String(r.reason).slice(0, 500)); else console.log(r.value); }
  await browser.close(); servers.forEach((s) => s.close());
  console.log(problems.length ? "PROBLÉMY:\n" + [...new Set(problems)].join("\n") : "Nic nepřetéká, vše prošlo.");
  process.exit(problems.length ? 1 : 0);
})();
