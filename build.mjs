// Writes one redirect page per entry of redirects.json, and the page for every other address.
//   node build.mjs          write
//   node build.mjs --check  fail when a page on disk is not what redirects.json says
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const SITE = "https://kyeprotocol.com";
const redirects = JSON.parse(readFileSync("redirects.json", "utf8"));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const page = (to, head = "") => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Moved to kyeprotocol.com | KYE Protocol™</title>
${head}</head>
<body>
<p>This page is now at <a href="${esc(to)}">${esc(to)}</a>.</p>
</body>
</html>
`;

const files = new Map();
for (const [file, to] of Object.entries(redirects)) {
  if (!to.startsWith(`${SITE}/`)) throw new Error(`${file}: ${to} is not an address on ${SITE}`);
  files.set(file, page(to, `<link rel="canonical" href="${esc(to)}">\n<meta http-equiv="refresh" content="0; url=${esc(to)}">\n`));
}
// GitHub Pages answers any other address with 404.html: a browser goes on to the same path on the site.
files.set("404.html", page(`${SITE}/`, `<script>location.replace("${SITE}" + location.pathname + location.search + location.hash);</script>\n`));

const htmlOnDisk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.name === ".git" ? [] : e.isDirectory() ? htmlOnDisk(join(dir, e.name)) : e.name.endsWith(".html") ? [join(dir, e.name)] : []);

if (process.argv.includes("--check")) {
  const wrong = [...files].filter(([f, body]) => !existsSync(f) || readFileSync(f, "utf8") !== body).map(([f]) => f);
  const extra = htmlOnDisk(".").filter((f) => !files.has(f));
  for (const f of wrong) console.error(`not what redirects.json says: ${f}`);
  for (const f of extra) console.error(`not in redirects.json: ${f}`);
  if (wrong.length || extra.length) process.exit(1);
  console.log(`${files.size} pages, all redirects`);
} else {
  for (const [f, body] of files) { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, body); }
  console.log(`wrote ${files.size} pages`);
}
