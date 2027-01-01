// Checks the links, details and Markdown copies of the pages in a folder. It only reads.
// Usage: node scripts/check-pages.mjs [folder] [--external]   (--external also opens links to other sites)
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const site = "https://atprotocol.ai";
const args = process.argv.slice(2);
const folder = args.find((arg) => !arg.startsWith("--")) ?? "public";

let failures = 0;
const check = (ok, message) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${message}`);
  if (!ok) failures++;
};

const files = (await readdir(folder, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(join(folder, "/").length))
  .sort();
const read = (file) => readFile(join(folder, file), "utf8");
const text = Object.fromEntries(
  await Promise.all(
    files.filter((file) => /\.(html|md|txt|xml|webmanifest)$/.test(file)).map(async (file) => [file, await read(file)]),
  ),
);

// Finds the file Cloudflare serves for an address on this site.
const fileFor = (path) => {
  const name = decodeURIComponent(path).slice(1);
  if (name === "" || name.endsWith("/")) return files.find((file) => file === `${name}index.html`);
  return files.find((file) => file === name) ?? files.find((file) => file === `${name}.html`);
};
const addressOf = (file) => `/${file.replace(/(^|\/)index\.html$|\.html$/, "$1")}`;
const unescape = (value) =>
  value.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

const external = new Set();
const checkLinks = (file, links) => {
  const bad = links.filter((link) => {
    const url = new URL(unescape(link), site + addressOf(file));
    if (url.origin !== site) {
      external.add(url.href);
      return url.protocol !== "https:";
    }
    const target = fileFor(url.pathname);
    if (!target) return true;
    // A real page has one address, so links shouldn't rely on a redirect.
    if (target.endsWith(".html") && url.pathname !== addressOf(target)) return true;
    const id = url.hash.slice(1);
    return id && !text[target]?.includes(`id="${id}"`);
  });
  check(!bad.length, `${file}: ${links.length} links${bad.length ? `, broken: ${bad.join(", ")}` : ""}`);
};

const htmlLinks = (html) => [...html.matchAll(/\s(?:href|src)="([^"]*)"/g)].map(([, link]) => link);
const markdownLinks = (markdown) =>
  [...markdown.replace(/^```[\s\S]*?^```$/gm, "").matchAll(/\]\(([^)\s]+)\)/g)].map(([, link]) => link);

for (const [file, body] of Object.entries(text)) {
  if (file.endsWith(".html")) checkLinks(file, htmlLinks(body));
  else if (/\.(md|txt)$/.test(file)) checkLinks(file, markdownLinks(body));
}

// Titles, descriptions, canonical addresses and share previews
const pages = files.filter((file) => file.endsWith(".html") && file !== "404.html");
const seen = new Set();
for (const file of pages) {
  const html = text[file];
  const meta = (name) => html.match(new RegExp(`<meta\\s+(?:name|property)="${name}"\\s+content="([^"]+)"`))?.[1];
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  const url = site + addressOf(file);
  const problems = [
    [title && !seen.has(title), "title"],
    [meta("description") && !seen.has(meta("description")), "description"],
    [html.includes(`<link rel="canonical" href="${url}" />`), "canonical"],
    [meta("og:url") === url, "og:url"],
    [meta("og:title") && meta("og:description") && meta("og:image:alt"), "share preview"],
    [meta("og:image")?.startsWith(`${site}/`) && fileFor(new URL(meta("og:image")).pathname), "share image"],
    [(html.match(/<h1[ >]/g) ?? []).length === 1, "one h1"],
  ].filter(([ok]) => !ok);
  seen.add(title).add(meta("description"));
  check(!problems.length, `${file}: page details${problems.length ? `, wrong: ${problems.map(([, name]) => name).join(", ")}` : ""}`);
}

// Docs pages: the same menu everywhere, and a Markdown copy with the same words
const docs = pages.filter((file) => file.startsWith("docs/"));
const plain = (value) => value.replace(/\s+/g, " ").trim();
const menus = new Set();
for (const file of docs) {
  const html = text[file];
  const lists = [...html.matchAll(/<nav[^>]*aria-label="Docs">([\s\S]*?)<\/nav>/g)].map(([, list]) => list);
  const current = `<a href="${addressOf(file)}" aria-current="page">`;
  check(lists.length === 2 && lists.every((list) => list.split('aria-current="page"').length === 2 && list.includes(current)), `${file}: marked in the docs menu`);
  for (const list of lists) menus.add(list.replace(' aria-current="page"', ""));

  const copy = file.replace(/\.html$/, ".md");
  const words = unescape(
    plain(
      (html.match(/<article>([\s\S]*?)<\/article>/)?.[1] ?? "")
        .replace(/<div class="label">.*?<\/div>|<summary>.*?<\/summary>|<p><a href="#.*?<\/p>/g, "")
        .replace(/<[^>]+>/g, (tag) => (/^<\/?(a|code|strong)\b/.test(tag) ? "" : " ")),
    ),
  );
  const copied = plain(
    (text[copy] ?? "")
      .replace(/^\|(?: --- \|)+$/gm, "")
      .replace(/^```\S*$/gm, "")
      .replace(/^(#+|-|\d+\.) /gm, "")
      .replace(/^\| | \|$/gm, "")
      .replace(/ \| /g, " ")
      .replace(/\[([^\]]+)\]\([^)\s]+\)/g, "$1")
      .replace(/`([^`\n]+)`/g, "$1")
      .replace(/\*\*/g, ""),
  );
  check(words && words === copied, `${copy} has the same words as its page`);
  check(html.includes(`<link rel="alternate" type="text/markdown" href="/${copy}" />`), `${file}: links to its Markdown copy`);
  check(text["llms.txt"].includes(`](${site}/${copy})`), `llms.txt lists ${copy}`);
  check(text["llms-full.txt"].includes(text[copy]?.trim()), `llms-full.txt includes ${copy}`);
}
check(menus.size === 1, "every docs page has the same menu");

for (const file of files.filter((file) => file.endsWith(".skill") || file === "ai.atprotocol.skill.json")) {
  check(text["llms.txt"].includes(`](${site}/${file})`), `llms.txt lists ${file}`);
}

const mapped = [...text["sitemap.xml"].matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
check(mapped.sort().join() === pages.map((file) => site + addressOf(file)).sort().join(), `sitemap.xml lists all ${pages.length} pages`);
check(text["robots.txt"].includes(`Sitemap: ${site}/sitemap.xml`), "robots.txt points to the sitemap");

for (const { src, sizes } of JSON.parse(text["site.webmanifest"]).icons) {
  const icon = await readFile(join(folder, src)).catch(() => Buffer.alloc(24));
  check(`${icon.readUInt32BE(16)}x${icon.readUInt32BE(20)}` === sizes, `site.webmanifest: ${src} is ${sizes}`);
}

if (args.includes("--external")) {
  for (const url of [...external].sort()) {
    const status = await fetch(url, { signal: AbortSignal.timeout(20_000) }).then(
      (response) => response.status,
      (error) => error.message,
    );
    check(status === 200, `${url} (${status})`);
  }
}

console.log(failures ? `${failures} failed` : "All checks passed");
process.exit(failures ? 1 : 0);
