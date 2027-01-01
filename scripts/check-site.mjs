// Checks that a running copy of the site matches a local folder. It only reads.
// Usage: node scripts/check-site.mjs <address> [folder]
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const [address, folder = "public"] = process.argv.slice(2);
if (!address) {
  console.error("Usage: node scripts/check-site.mjs <address> [folder]");
  process.exit(2);
}
const base = address.replace(/\/+$/, "");
const requiredHeaders = [
  "content-security-policy",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
];

let failures = 0;
const check = (ok, message) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${message}`);
  if (!ok) failures++;
};
const get = (path, options) =>
  fetch(base + path, { ...options, signal: AbortSignal.timeout(15_000) });
const body = async (response) => Buffer.from(await response.arrayBuffer());

// The first block in _headers, for /*, covers every address.
const headers = new Map(
  (await readFile(join(folder, "_headers"), "utf8"))
    .split("\n\n")[0]
    .split("\n")
    .filter((line) => /^\s+\S+:/.test(line))
    .map((line) => {
      const colon = line.indexOf(":");
      return [line.slice(0, colon).trim().toLowerCase(), line.slice(colon + 1).trim()];
    }),
);
check(
  requiredHeaders.every((name) => headers.get(name)),
  "_headers sets all the required headers",
);

const checkHeaders = (response, path) => {
  const wrong = [...headers].filter(([name, value]) => response.headers.get(name) !== value);
  check(!wrong.length, `${path} headers${wrong.length ? ` wrong: ${wrong.map(([name]) => name).join(", ")}` : ""}`);
};

const files = (await readdir(folder, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(join(folder, "/").length))
  .filter((file) => file !== "_headers")
  .sort();

for (const file of files) {
  const response = await get(`/${file}`);
  const found = response.ok || (file === "404.html" && response.status === 404);
  const same = (await body(response)).equals(await readFile(join(folder, file)));
  check(found && same, `/${file} matches (${response.status})`);
  if (/\.(md|txt)$/.test(file)) {
    const type = response.headers.get("content-type") ?? "";
    check(/^text\/(markdown|plain); charset=utf-8$/i.test(type), `/${file} is sent as UTF-8 (${type})`);
  }
}

const pages = files.filter((file) => file.endsWith(".html") && file !== "404.html");
const paths = pages.map((file) => `/${file.replace(/(^|\/)index\.html$|\.html$/, "$1")}`);
for (const path of [...paths, "/style.css"]) {
  const response = await get(path, { redirect: "manual" });
  check(response.status === 200, `${path} returns 200 (${response.status})`);
  checkHeaders(response, path);
}

const missing = "/no-such-page-check";
const response = await get(missing, { redirect: "manual" });
check(response.status === 404, `${missing} returns 404 (${response.status})`);
checkHeaders(response, missing);
check(
  (await body(response)).equals(await readFile(join(folder, "404.html"))),
  `${missing} shows the 404 page`,
);

for (const path of ["/_headers", "/README.md", "/LICENSE", "/wrangler.jsonc", "/package.json"]) {
  const { status } = await get(path);
  check(status === 404, `${path} isn't published (${status})`);
}

if (base.startsWith("https://")) {
  const { status, headers } = await fetch(base.replace("https:", "http:"), {
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
  });
  const location = headers.get("location") ?? "";
  check([301, 302, 307, 308].includes(status) && location.startsWith("https://"), "http redirects to https");
}

console.log(failures ? `${failures} failed` : "All checks passed");
process.exit(failures ? 1 : 0);
