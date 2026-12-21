// Spuštění: NODE_PATH=<složka s playwright>/node_modules node tests/program.test.js [část/počet částí]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), assert = require("assert");
const create = require("./dev-server.js"), S = require("../schedule.js"), { CONFIG } = require("../config.js"), { FILMS } = require("../films.js");
const out = path.join(__dirname, "out");
const PASS = "tajneheslo";
const sizes = [[320, 568], [360, 640], [390, 750], [768, 1024], [1280, 800]];

// Text nesmí vylézt z displeje ani ze svého bloku.
const overflow = () => {
  const bad = [], W = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > W) bad.push("stránka je širší než displej");
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, p = n.parentElement;
    if (!n.data.trim() || p.closest("script,noscript,option,.short b") || (p.closest(".pool") && innerWidth < 1000)) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const frame = p.closest(".block,.points,.pill,.link,.sheet,.body,dialog,.gap,.spare,.plan");
    const box = (frame || document.documentElement).getBoundingClientRect();
    const inner = p.closest(".words")?.getBoundingClientRect();
    for (const b of r.getClientRects()) {
      if (b.left < -0.5 || b.right > W + 0.5 || b.left < box.left - 1 || b.right > box.right + 1 || (frame && !p.closest(".pool,dialog") && (b.top < box.top - 2 || b.bottom > box.bottom + 2)) || (inner && b.bottom > inner.bottom + 3)) { bad.push(n.data); break; }
    }
  }
  return bad;
};

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const servers = [], problems = [];
  const site = async () => {
    const s = create(); await new Promise((r) => s.listen(0, "127.0.0.1", r)); servers.push(s);
    // Smyšlené hlasy, skutečné do repozitáře nepatří.
    CONFIG.PEOPLE.forEach((name, p) => s.google.save_({ name, votes: Object.fromEntries(FILMS.filter((f) => !f.extra).map((f) => [f.id, [2, 1, 0, -1][(f.id * (p + 2) + p) % 4]])) }, new Date("2026-12-20T12:00:00+01:00")));
    s.ask = (m) => JSON.parse(s.google.doPost({ postData: { contents: JSON.stringify(m) } }).text);
    s.program = () => s.ask({ program: true }).program;
    return s;
  };
  const context = async (w, h, touch) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch ?? w < 1000, deviceScaleFactor: w < 700 ? 2 : 1, reducedMotion: "reduce" });
    ctx.setDefaultTimeout(8000);
    ctx.on("page", (p) => p.on("pageerror", (e) => problems.push("chyba: " + e.message)));
    return ctx;
  };
  const url = (s, p) => `http://localhost:${s.address().port}/${p}`;
  const enter = async (s, ctx) => {
    const page = await ctx.newPage();
    await page.goto(url(s, "program"));
    await page.getByLabel("Heslo").fill(PASS);
    await page.getByRole("button", { name: "Otevřít" }).click();
    await page.locator("[data-key=f7]").waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const saved = (page) => page.getByText("Uloženo, rodina").waitFor();
  const at = (s, key) => { const b = s.program().blocks.find((x) => x.key === key); return b && S.clock(b.start); };
  const center = async (page, sel) => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, ...{ top: b.y, h: b.height } }; };

  const layout = ([w, h], big) => async () => {
    const s = await site(), ctx = await context(w, h), tag = `${w}x${h}${big ? "-velke-pismo" : ""}`;
    if (big) await ctx.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = "150%"; }));
    const check = async (p, where) => { for (const b of await p.evaluate(overflow)) problems.push(`${tag} ${where}: ${b}`); };
    const page = await enter(s, ctx);
    await page.waitForTimeout(700);
    await check(page, "osa"); await page.screenshot({ path: `${out}/program-${tag}.png` });
    await page.evaluate(() => document.querySelector(".tray").style.position = "static");
    await page.screenshot({ path: `${out}/program-${tag}-cela.png`, fullPage: true });
    await page.evaluate(() => document.querySelector(".tray").style.position = "");
    for (const sel of ["[data-key=f19]", "[data-key=f21]", "[data-key=potter]", "[data-spare='33']"]) {
      await page.locator(sel).click(); await check(page, "detail " + sel);
      if (sel.includes("f19")) await page.screenshot({ path: `${out}/program-${tag}-detail.png` });
      await page.getByRole("button", { name: "Zavřít" }).click();
    }
    await page.getByRole("button", { name: "Ukázat hned" }).click(); await saved(page);
    const list = await ctx.newPage();
    for (const many of [false, true]) {
      if (many) s.ask({ saveProgram: { blocks: [...Array(24)].map((_, i) => (i % 5 ? { key: "a" + i, film: [33, 26, 32, 18, 4][i % 5], min: 60, start: 480 + i * 70 } : { key: "a" + i, title: "Procházka, oběd, dárky a rozvážení babičky domů", min: 30, start: 480 + i * 70 })) }, rev: s.program().rev, password: PASS });
      await list.goto(url(s, "vysledky")); await list.locator(".sheet").waitFor();
      if (many) await list.waitForFunction(() => document.querySelectorAll(".sheet li").length === 24);
      await list.evaluate(() => document.fonts.ready); await list.waitForTimeout(500);
      await check(list, "výsledky" + (many ? " plné" : ""));
      const r = await list.evaluate(() => { const a = document.querySelector(".sheet").getBoundingClientRect(), b = document.querySelector(".body"); return { ratio: a.height / a.width, over: b.scrollHeight - b.clientHeight, text: document.body.innerText }; });
      if (Math.abs(r.ratio - 297 / 210) > 0.01) problems.push(`${tag}: list není A4`);
      if (await list.locator(".sheet time").evaluateAll((all) => all.some((t) => t.getClientRects()[0].height > 1.5 * parseFloat(getComputedStyle(t).fontSize)))) problems.push(`${tag}: čas je zalomený`);
      if (r.over > 1) problems.push(`${tag}: program se nevejde na A4`);
      if (/ČT\d|Nova|Prima|Netflix|Oneplay|HBO|bod|Chci|Markét|Slávek/.test(r.text)) problems.push(`${tag}: na výsledcích je něco navíc`);
      await list.screenshot({ path: `${out}/vysledky-${tag}${many ? "-plne" : ""}.png`, fullPage: true });
      if (w === 390 || w === 1280) {
        const pdf = await list.pdf({ preferCSSPageSize: true, printBackground: true, path: `${out}/vysledky-${tag}${many ? "-plne" : ""}.pdf` });
        assert.equal((pdf.toString("latin1").match(/\/Type\s*\/Page\b/g) || []).length, 1, "tisk má víc stran");
      }
    }
    const home = await ctx.newPage(); await home.goto(url(s, "")); await home.getByRole("link", { name: "Kino u stromečku" }).click(); await home.locator(".sheet").waitFor();
    await ctx.close();
    return `${tag}: nic nepřetéká, A4 sedí`;
  };

  // Blok musí ležet přesně na svém čase.
  const exact = async () => {
    const s = await site();
    for (const [w, h] of [[390, 750], [1280, 800]]) {
      const ctx = await context(w, h), page = await enter(s, ctx);
      const off = await page.evaluate(() => [...document.querySelectorAll(".block")].map((n) => { const k = n.parentNode.getBoundingClientRect().height / n.parentNode.style.getPropertyValue("--len"), b = n.getBoundingClientRect(); return Math.abs(b.top - n.parentNode.getBoundingClientRect().top - n.style.getPropertyValue("--at") * k) + Math.abs(b.height - n.style.getPropertyValue("--h") * k); }));
      assert.ok(off.length === 12 && off.every((x) => x < 1), "bloky neleží na svém čase: " + off);
      await ctx.close();
    }
    return "bloky leží přesně na svém čase";
  };

  const mouse = async () => {
    const s = await site(), ctx = await context(1280, 950, false), page = await enter(s, ctx);
    assert.equal(s.program(), null);
    const family = await (await context(390, 750)).newPage();
    await family.goto(url(s, "vysledky")); await family.getByText("Program se ještě skládá").waitFor();
    const k = 1.52;
    const pull = async (from, dx, dy, look) => { await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(from.x + dx / 2, from.y + dy / 2, { steps: 4 }); await page.mouse.move(from.x + dx, from.y + dy, { steps: 6 }); if (look) await look(); await page.mouse.up(); };
    // Posun o půl hodiny dolů odsune to, co je pod ním.
    await pull(await center(page, "[data-key=f31]"), 0, 30 * k, async () => {
      assert.equal(await page.locator("[data-key=f13]").getAttribute("data-next"), "nově 13:25");
      await page.screenshot({ path: `${out}/program-tah.png` });
    });
    await saved(page);
    assert.equal(at(s, "f31"), "11:35"); assert.equal(at(s, "f13"), "13:25");
    await family.getByText("Klaus").waitFor({ timeout: 12000 });
    assert.ok((await family.locator("li", { hasText: "Klaus" }).innerText()).includes("11:35"));
    await page.getByRole("button", { name: "Vrátit zpět" }).click(); await saved(page);
    await page.waitForFunction(() => !localStorage.getItem("v26-program-neodeslano"));
    assert.equal(at(s, "f31"), "11:05");
    // Prohození puštěním na střed.
    const a = await center(page, "[data-key=f31]"), b = await center(page, "[data-key=f19]");
    await pull(a, 0, b.y - a.y, async () => assert.match(await page.locator(".ghosted").getAttribute("data-label"), /Prohodit/));
    await page.waitForFunction(() => document.querySelector("[data-key=f19]").getAttribute("aria-label").includes("11:05"));
    // Ze zásobníku na střed: výměna, starý film se vrátí do zásobníku.
    await page.locator("[data-spare='33']").scrollIntoViewIfNeeded();
    const p = await center(page, "[data-spare='33']"), t = await center(page, "[data-key=f30]");
    await pull(p, t.x - p.x, t.y - p.y, async () => assert.match(await page.locator(".ghosted").getAttribute("data-label"), /Vyměnit/));
    await page.locator("[data-spare='30']").waitFor();
    // Do zásobníku: pryč z programu.
    await page.evaluate(() => scrollTo(0, 0));
    const c = await center(page, "[data-key=f7]"), bin = await center(page, ".tray");
    await pull(c, bin.x - c.x, bin.y - c.y);
    await page.locator("[data-spare='7']").waitFor();
    await page.waitForFunction(() => !localStorage.getItem("v26-program-neodeslano"));
    assert.equal(at(s, "f7"), undefined); assert.equal(at(s, "f33"), "11:25");
    // Klepnutí po tahu detail neotevře, samostatné ano; čas jde zadat i ručně.
    assert.equal(await page.locator("dialog[open]").count(), 0);
    await page.locator("[data-key=vecere]").click();
    await page.getByLabel("Začátek").fill("17:30"); await page.getByLabel("Minut").fill("60"); await page.getByLabel("Název").fill("Večeře");
    await page.getByRole("button", { name: "Uložit" }).click(); await saved(page);
    await page.waitForFunction(() => !localStorage.getItem("v26-program-neodeslano"));
    assert.equal(s.program().blocks.find((x) => x.key === "vecere").min, 60);
    await page.locator("[data-spare='24']").click(); await page.locator("#d-day").selectOption("0"); await page.getByLabel("Začátek").fill("09:00");
    await page.getByRole("button", { name: "Přidat do programu" }).click();
    await page.getByText("Do 20:15 není kde pustit").waitFor();
    await page.getByRole("button", { name: "Přidat jídlo nebo jiný blok" }).click();
    await page.getByLabel("Název").fill("Procházka"); await page.locator("#d-day").selectOption("1"); await page.getByLabel("Začátek").fill("14:00"); await page.getByLabel("Minut").fill("30");
    await page.getByRole("button", { name: "Přidat do programu" }).click();
    await page.locator(".block", { hasText: "Procházka" }).waitFor();
    // Návrh je jen ke čtení a jde z něj začít znovu.
    await page.getByRole("button", { name: "Návrh", exact: true }).click();
    const q = await center(page, "[data-key=f31]"); await pull(q, 0, 100); assert.equal(await page.locator(".ghosted").count(), 0);
    if (await page.locator("dialog[open]").count()) await page.getByRole("button", { name: "Zavřít" }).click();
    await page.getByRole("button", { name: "Začít znovu z návrhu" }).click(); await saved(page);
    await page.waitForFunction(() => !localStorage.getItem("v26-program-neodeslano"));
    assert.deepEqual(s.program().blocks.map((x) => x.key), S.PROPOSAL.map((x) => x.key));
    return "myš, prohození, výměna, zásobník, ruční čas, návrh, živé výsledky: v pořádku";
  };

  const history = async () => {
    const s = await site(), ctx = await context(1280, 800, false), page = await enter(s, ctx);
    const start = () => page.locator("[data-key=f30]").getAttribute("aria-label").then((t) => t.match(/\d+:\d\d/)[0]);
    const quiet = () => page.waitForFunction(() => !localStorage.getItem("v26-program-neodeslano"));
    const undo = page.getByRole("button", { name: /Vrátit zpět/ }), redo = page.getByRole("button", { name: /Provést znovu/ });
    const move = async (time) => { await page.locator("[data-key=f30]").click(); await page.getByLabel("Začátek").fill(time); await page.getByRole("button", { name: "Uložit" }).click(); await page.waitForFunction((t) => document.querySelector("[data-key=f30]").getAttribute("aria-label").includes(" " + t + " až"), time); };
    assert.ok(await undo.isDisabled() && await redo.isDisabled());
    for (const t of ["11:30", "11:35", "11:40", "11:45"]) await move(t);
    assert.equal(await undo.innerText(), "Zpět (4)");
    for (const t of ["11:40", "11:35", "11:30"]) { await undo.click(); assert.equal(await start(), t); }
    await redo.click(); assert.equal(await start(), "11:35"); assert.equal(await redo.innerText(), "Znovu (2)");
    await quiet(); assert.equal(at(s, "f30"), "11:35");
    // Historie přežije zavření stránky, zkratky dělají totéž co tlačítka.
    await page.reload(); await page.locator("[data-key=f30]").waitFor();
    assert.equal(await undo.innerText(), "Zpět (2)"); assert.equal(await redo.innerText(), "Znovu (2)");
    await page.keyboard.press("Control+z"); assert.equal(await start(), "11:30");
    await page.keyboard.press("Control+Shift+z"); await page.keyboard.press("Control+y"); assert.equal(await start(), "11:40");
    // Nová úprava zahodí kroky dopředu.
    await move("11:50"); assert.ok(await redo.isDisabled()); await quiet();
    // Cizí změna historii zruší, jinak by ji krok zpět potichu přepsal.
    const p = s.program(); s.ask({ saveProgram: { blocks: p.blocks.filter((b) => b.key !== "f7") }, rev: p.rev, password: PASS });
    await page.reload(); await page.locator("[data-spare='7']").waitFor(); assert.ok(await undo.isDisabled());
    await ctx.close();
    return "víc kroků zpět i znovu, zkratky, zavření stránky: v pořádku";
  };

  const where = async () => {
    const s = await site(), ctx = await context(390, 750);
    // Starší uložený program s délkou i s reklamami se po otevření opraví.
    s.ask({ saveProgram: { blocks: [{ key: "f23", film: 23, min: 125, start: 780 }, S.film(21, 1435), S.film(8, 600), { key: "potter", title: "Harry Potter, nový seriál: díly 1 a 2", min: 130, start: 1980 }] }, rev: 0, password: PASS });
    const page = await ctx.newPage(); await page.goto(url(s, "program"));
    await page.getByLabel("Heslo").fill(PASS); await page.getByRole("button", { name: "Otevřít" }).click();
    await page.getByText("se opravila délka").waitFor();
    assert.equal(s.program().blocks.find((b) => b.film === 23).min, 82);
    assert.match(await page.locator("[data-key=f23]").innerText(), /Oneplay\nZpětně Televize Seznam, út 22\. 12\. ve 20:10/);
    assert.match(await page.locator("[data-key=f8]").innerText(), /Do 10:55 není kde pustit/);
    await page.locator("[data-key=f21]").click();
    const card = await page.locator(".where").innerText();
    for (const t of ["Netflix", "HBO Max", "Oneplay", "Zpětně v TV", "ČT1, čt 24. 12. ve 22:05", "CS Film, út 22. 12. ve 20:00", "Až potom"]) assert.ok(card.includes(t), t + " chybí: " + card);
    assert.equal(await page.getByRole("link", { name: "Oneplay" }).getAttribute("href"), "https://www.oneplay.cz/film/2230-pelisky");
    await page.screenshot({ path: `${out}/program-kde.png` });
    await page.keyboard.press("Escape");
    // Pretty Woman přibyl po hlasování: je jen v zásobníku, uloží se a po načtení je zase film i s plakátem.
    await page.locator("[data-spare='35']").click();
    assert.match(await page.locator(".where").innerText(), /Prima, st 23\. 12\. ve 20:15/);
    await page.getByRole("button", { name: "Přidat do programu" }).click();
    await page.getByText("Uloženo").waitFor();
    assert.deepEqual(s.program().blocks.find((b) => b.key === "f35"), { key: "f35", title: "Pretty Woman", min: 119, start: s.program().blocks.find((b) => b.key === "f35").start });
    await page.reload(); await page.locator("[data-key=f35] img").waitFor();
    assert.match(await page.locator("[data-key=f35]").innerText(), /Pretty Woman\nZpětně Prima, st 23\. 12\. ve 20:15/);
    const family = await ctx.newPage(); await family.goto(url(s, "vysledky")); await family.locator(".sheet li img").first().waitFor();
    assert.ok((await family.locator(".sheet").innerText()).includes("Pretty Woman"));
    assert.equal(await family.locator(".sheet li:has-text('Pretty Woman') img").count(), 1);
    // Seriál má plakát od HBO v programu i na rodinné stránce.
    await family.locator(".sheet li:has-text('Harry Potter') img").waitFor();
    assert.match(await family.locator(".sheet li:has-text('Harry Potter') img").getAttribute("src"), /image\.tmdb\.org.*AcVckVxfN169mGOgQGYe983KT1C/);
    await page.locator("[data-key=potter] img").waitFor();
    assert.ok(await page.locator("[data-key=potter] img").evaluate((i) => i.naturalWidth > 100));
    await page.locator("[data-key=potter]").scrollIntoViewIfNeeded();
    await page.locator("[data-key=potter]").screenshot({ path: `${out}/program-potter.png` });
    await ctx.close();
    return "kde film najít, oprava délky, film přidaný po hlasování: v pořádku";
  };

  const finger = async () => {
    const s = await site(), ctx = await context(390, 750), page = await enter(s, ctx);
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    const pull = async (from, x, y) => { await touch("touchStart", from.x, from.y); await page.waitForTimeout(420); for (let i = 1; i <= 10; i++) await touch("touchMove", from.x + ((x - from.x) * i) / 10, from.y + ((y - from.y) * i) / 10); };
    await page.getByRole("button", { name: "Ukázat hned" }).click(); await saved(page); await page.waitForTimeout(3600);
    await page.locator("[data-key=f7]").evaluate((n) => scrollTo(0, n.getBoundingClientRect().top + scrollY - 150)); await page.waitForTimeout(250);
    const a = await center(page, "[data-key=f7]"), top = await page.evaluate(() => scrollY);
    await pull(a, a.x, a.y - 15 * 1.68); await touch("touchEnd"); await saved(page);
    assert.equal(at(s, "f7"), "9:00"); assert.equal(await page.evaluate(() => scrollY), top, "stránka se při tahu posunula");
    // Rychlé přejetí jen posouvá stránku.
    const b = await center(page, "[data-key=f7]");
    await touch("touchStart", b.x, b.y); for (let i = 1; i <= 8; i++) await touch("touchMove", b.x, b.y - i * 12); await touch("touchEnd"); await page.waitForTimeout(500);
    assert.ok(await page.evaluate(() => scrollY) > top); assert.equal(at(s, "f7"), "9:00");
    // Ze zásobníku na osu a z osy do koše.
    await page.locator("[data-key=f7]").evaluate((n) => scrollTo(0, n.getBoundingClientRect().top + scrollY - 150)); await page.waitForTimeout(250);
    const spare = page.locator(".spare").first(), id = await spare.getAttribute("data-spare");
    const c = await spare.boundingBox(), d = await center(page, "[data-key=f7]");
    await pull({ x: c.x + 30, y: c.y + 40 }, d.x, d.y); await page.screenshot({ path: `${out}/program-prst.png` }); await touch("touchEnd");
    await page.locator("[data-spare='7']").waitFor(); await saved(page); assert.equal(at(s, "f" + id), "9:00");
    const e = await center(page, `[data-key=f${id}]`), tray = await center(page, ".tray");
    await pull(e, tray.x, tray.y); await page.screenshot({ path: `${out}/program-kos.png` }); await touch("touchEnd");
    await page.waitForFunction((k) => !document.querySelector(`[data-key=${k}]`), "f" + id);
    await ctx.close();
    return "prst: posun, rolování, výměna, vyhození v pořádku";
  };

  const trouble = async () => {
    const s = await site(), one = await context(390, 750), two = await context(1280, 800, false);
    const wrong = await one.newPage(); await wrong.goto(url(s, "program"));
    await wrong.getByLabel("Heslo").fill("spatneheslo"); await wrong.getByRole("button", { name: "Otevřít" }).click(); await wrong.getByText("Heslo nesedí.").waitFor();
    assert.equal(await wrong.locator(".block").count(), 0); await wrong.close();
    const a = await enter(s, one), b = await enter(s, two);
    await a.bringToFront(); await a.getByRole("button", { name: "Ukázat hned" }).click(); await saved(a);
    const move = async (p, key, time) => { await p.locator(`[data-key=${key}]`).click(); await p.getByLabel("Začátek").fill(time); await p.getByRole("button", { name: "Uložit" }).click(); };
    await move(b, "f30", "11:40"); await b.getByText("Program mezitím změnilo jiné zařízení").waitFor();
    assert.equal(at(s, "f30"), "11:25"); await move(b, "f30", "11:40"); await saved(b); assert.equal(at(s, "f30"), "11:40");
    // Výpadek: úprava zůstane a po obnovení stránky se doposílá.
    await b.context().setOffline(true); await move(b, "f30", "11:20"); await b.getByText("Úprava zatím není uložená").waitFor(); assert.equal(at(s, "f30"), "11:40");
    await b.context().setOffline(false); await b.reload(); await b.locator("[data-key=f30]").waitFor(); await b.waitForFunction(() => !localStorage.getItem("v26-program-neodeslano")); assert.equal(at(s, "f30"), "11:20");
    // Požadavek prošel, ale odpověď se ztratila: nesmí to vypadat jako cizí změna.
    let lost = 0;
    await b.route("**/exec", async (route) => { if (!lost && route.request().postData().includes("saveProgram")) { lost = 1; await route.fetch(); return route.abort(); } return route.continue(); });
    await move(b, "f30", "11:30"); await b.getByText("Úprava zatím není uložená").waitFor(); await b.getByText("Uloženo, rodina").waitFor({ timeout: 15000 });
    assert.equal(at(s, "f30"), "11:30");
    return "heslo, dvě zařízení, výpadek sítě: v pořádku";
  };

  const jobs = [exact, mouse, history, where, finger, trouble, ...sizes.map((x) => layout(x)), layout([360, 640], true)];
  const [part, parts] = (process.argv[2] || "0/1").split("/").map(Number);
  for (const job of jobs.filter((_, i) => i % parts === part)) { try { console.log(await job()); } catch (e) { problems.push(e.stack.split("\n").slice(0, 6).join("\n")); } }
  await browser.close(); servers.forEach((s) => { s.closeAllConnections(); s.close(); });
  console.log(problems.length ? [...new Set(problems)].join("\n") : "Vše prošlo");
  process.exit(problems.length ? 1 : 0);
})();
