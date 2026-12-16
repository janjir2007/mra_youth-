// Serves app/build/web on http://localhost:3280 (web is for local testing only).
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..", "build", "web");
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".wasm": "application/wasm",
  ".png": "image/png", ".webp": "image/webp", ".ttf": "font/ttf", ".otf": "font/otf", ".css": "text/css", ".bin": "application/octet-stream", ".frag": "application/octet-stream" };

http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = path.normalize(path.join(root, url));
  if (!file.startsWith(root)) return res.writeHead(403).end();
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, "index.html");
  res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(file).pipe(res);
}).listen(3280, () => console.log("App web build on http://localhost:3280"));
