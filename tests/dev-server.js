// Místní server: stránka na http://localhost:8026 a skutečný Code.gs nad tabulkou v paměti na /exec.
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const pages = new Set(["/index.html", "/style.css", "/app.js", "/films.js", "/config.js", "/schedule.js", "/kde.js", "/program.html", "/program.css", "/program.js", "/vysledky.html", "/vysledky.css", "/vysledky.js"]);
module.exports = function create() {
const google = require("./fake-google.js")();
const server = http.createServer((req, res) => {
  const url = req.url.split("?")[0].replace(/^\/$/, "/index.html").replace(/^\/(program|vysledky)$/, "/$1.html");
  if (url === "/exec") {
    let body = "";
    req.on("data", (d) => (body += d)).on("end", () => {
      res.setHeader("Content-Type", "application/json");
      res.end((req.method === "POST" ? google.doPost({ postData: { contents: body } }) : google.doGet()).text);
    });
  } else if (pages.has(url)) {
    res.setHeader("Content-Type", types[path.extname(url)] + "; charset=utf-8");
    res.end(fs.readFileSync(root + url));
  } else { res.statusCode = 404; res.end(); }
});
server.google = google;
return server;
};
if (require.main === module) module.exports().listen(8026, "127.0.0.1", () => console.log("http://localhost:8026"));
