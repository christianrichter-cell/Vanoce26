// S --ostre jsou ve hře skutečné otázky, jinak jen počty na zkoušku.
// Místní server: http://localhost:8029/tv4 a /kviz4, skutečné skripty na /exec. S --wifi i pro telefony ve stejné síti.
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "../..");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
module.exports = function create(options = {}) {
  const google = require("./fake-google.js")("tajneheslo", options);
  const server = http.createServer((req, res) => {
    const url = req.url.split("?")[0].replace(/^\/(kviz4|tv4)$/, "/$1.html");
    if (url === "/exec") {
      let body = "";
      req.on("data", (d) => (body += d)).on("end", () => {
        const [min, max] = options.delay || [0, 0], trip = min + Math.random() * (max - min);
        // Zpoždění rozdělené na cestu tam a zpátky.
        setTimeout(() => {
          const text = (req.method === "POST" ? google.doPost({ postData: { contents: body } }) : google.doGet()).text;
          setTimeout(() => { res.setHeader("Content-Type", "application/json"); res.end(text); }, trip / 2);
        }, trip / 2);
      });
      return;
    }
    const localQr = path.join(__dirname, "out/qr-mistni.svg");
    const file = url === "/dvojice/qr.svg" && options.wifi && fs.existsSync(localQr) ? localQr : path.join(root, url);
    if (/^\/((kviz4|tv4)\.html|dvojice\/[a-z-]+\.(js|css|svg|html))$/.test(url) && fs.existsSync(file)) {
      res.setHeader("Content-Type", types[path.extname(url)] + "; charset=utf-8");
      res.end(fs.readFileSync(file));
    } else { res.statusCode = 404; res.end(); }
  });
  server.google = google;
  return server;
};
if (require.main === module) {
  const wifi = process.argv.includes("--wifi");
  const server = module.exports(process.argv.includes("--ostre") ? { real: true, wifi } : { questions: require("./zkusebni-otazky.js"), wifi });
  if (process.argv.includes("--roboti")) require("./roboti.js")(server.google);
  server.listen(8029, wifi ? "0.0.0.0" : "127.0.0.1", () => console.log("http://localhost:8029/tv4"));
}
