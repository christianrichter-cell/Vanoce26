// Místní server: stránka na http://localhost:8026 a skutečný Code.gs nad tabulkou v paměti na /exec.
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const pages = new Set(["/index.html", "/style.css", "/app.js", "/films.js", "/config.js", "/schedule.js", "/kde.js", "/program.html", "/program.css", "/program.js", "/vysledky.html", "/vysledky.css", "/vysledky.js", "/kviz.html", "/kviz.css", "/kviz.js", "/kviz-spojeni.js", "/kviz-qr.svg", "/tv.html", "/tv.js", "/tv-hudba.js", "/tv-obrazky.js"]);
module.exports = function create(options) {
const google = require("./fake-google.js")("tajneheslo", options);
const server = http.createServer((req, res) => {
  const url = req.url.split("?")[0].replace(/^\/$/, "/index.html").replace(/^\/(program|vysledky|kviz|tv)$/, "/$1.html");
  if (url === "/exec") {
    let body = "";
    req.on("data", (d) => (body += d)).on("end", () => {
      res.setHeader("Content-Type", "application/json");
      res.end((req.method === "POST" ? google.doPost({ postData: { contents: body } }) : google.doGet()).text);
    });
  } else if (pages.has(url)) {
    res.setHeader("Content-Type", types[path.extname(url)] + "; charset=utf-8");
    // Při zkoušce vede QR kód na tenhle počítač, ne na ostrý web.
    const localQr = path.join(__dirname, "out/kviz-qr-mistni.svg");
    res.end(fs.readFileSync(url === "/kviz-qr.svg" && fs.existsSync(localQr) ? localQr : root + url));
  } else { res.statusCode = 404; res.end(); }
});
server.google = google;
return server;
};
// --wifi: zkouška kvízu i z telefonů ve stejné síti, místní heslo je tajneheslo.
if (require.main === module) {
  const wifi = process.argv.includes("--wifi");
  module.exports({ questions: require("./zkusebni-otazky.js") }).listen(8026, wifi ? "0.0.0.0" : "127.0.0.1", () => console.log("http://localhost:8026"));
}
