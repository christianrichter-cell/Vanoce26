/**
 * Kvíz dvojic: samostatný skript bez tabulky, stav hry si drží sám.
 * Hra je v souborech Hra, Tymy, Body a Ulozeni, otázky v souboru Otazky.
 */

// Sem mezi uvozovky napiš svoje heslo pro vedení hry, aspoň 6 znaků. Dokud je prázdné, hru nejde vést.
const PASSWORD = "";

function doGet() {
  return reply_({ ok: true });
}

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply_({ ok: false, error: "bad request" });
  }
  return reply_(data && data.quiz ? quiz_(data) : { ok: false, error: "bad request" });
}

function denied_(data) {
  if (PASSWORD.length < 6) return { ok: false, error: "locked" };
  if (data.password === PASSWORD) return null;
  Utilities.sleep(1500);
  return { ok: false, error: "password" };
}

function reply_(result) {
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
