/* 本地静态服务器（仅测试用）：node _serve.js [port] */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const root = __dirname;
const port = Number(process.argv[2] || 8765);
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".map": "application/json",
  ".env": "application/octet-stream",
  ".png": "image/png",
  ".json": "application/json",
};
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p === "/") p = "/index.html";
  const file = path.join(root, path.normalize(p).replace(/^\\+/, ""));
  if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end("404"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream" });
    res.end(data);
  });
}).listen(port, "127.0.0.1", () => console.log("serving " + root + " on http://127.0.0.1:" + port));