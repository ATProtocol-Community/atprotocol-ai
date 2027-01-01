// Writes the docs pages, their Markdown copies, llms.txt, llms-full.txt and sitemap.xml from docs/.
// Usage: node scripts/build.mjs [--check]   (--check only reports files that are out of date)
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const site = "https://atprotocol.ai";
const checkOnly = process.argv.includes("--check");
const nav = JSON.parse(await readFile("docs/nav.json", "utf8"));
const order = nav.flatMap((group) => Object.keys(group.pages));
const labels = Object.assign({}, ...nav.map((group) => group.pages));
const address = (name) => (name === "index" ? "/docs/" : `/docs/${name}`);

const escape = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const inline = (text) =>
  escape(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(
      /\[([^\]]+)\]\(([^)\s]+)\)/g,
      (_, label, href) => `<a href="${href}"${/^\/[^/]+\.skill$/.test(href) ? " download" : ""}>${label}</a>`,
    );

const slug = (text) =>
  text.toLowerCase().replace(/[’'`]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const table = (rows) => {
  const cells = rows.map((row) => row.slice(1, -1).split("|").map((cell) => inline(cell.trim())));
  const [head, , ...body] = cells;
  return [
    "<table>",
    `<thead><tr>${head.map((cell) => `<th scope="col">${cell}</th>`).join("")}</tr></thead>`,
    "<tbody>",
    ...body.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`),
    "</tbody>",
    "</table>",
  ].join("\n");
};

// Handles only the Markdown these pages use, and stops at anything else.
const render = (markdown) => {
  const out = [];
  const lines = markdown.trim().split("\n");
  while (lines.length) {
    const line = lines.shift();
    const take = (pattern) => {
      const block = [line];
      while (lines.length && pattern.test(lines[0])) block.push(lines.shift());
      return block;
    };
    if (!line.trim()) continue;
    const heading = line.match(/^(#{1,3}) (.+?)(?: \{#([a-z0-9-]+)\})?$/);
    if (heading) {
      const [, { length: level }, text, id = slug(text)] = heading;
      out.push(level === 1 ? `<h1>${inline(text)}</h1>` : `<h${level} id="${id}">${inline(text)}</h${level}>`);
    } else if (line.startsWith("```")) {
      const summary = line.replace(/^```\S*\s*/, "");
      const code = lines.splice(0, lines.indexOf("```"));
      lines.shift();
      const pre = `<pre tabindex="0"><code>${escape(code.join("\n"))}</code></pre>`;
      out.push(summary ? `<details>\n<summary>${escape(summary)}</summary>\n${pre}\n</details>` : pre);
    } else if (line.startsWith("|")) {
      out.push(table(take(/^\|/)));
    } else if (/^(- |\d+\. )/.test(line)) {
      const tag = line.startsWith("-") ? "ul" : "ol";
      const items = take(/^(- |\d+\. )/).map((item) => `<li>${inline(item.replace(/^(- |\d+\. )/, ""))}</li>`);
      out.push(`<${tag}>\n${items.join("\n")}\n</${tag}>`);
    } else if (/^[<>*]|^\s/.test(line) && !line.startsWith("**")) {
      throw new Error(`build.mjs doesn't handle this line: ${line}`);
    } else {
      out.push(`<p>${inline(take(/^[^\s#`|<>-]/).join(" "))}</p>`);
    }
  }
  return out.join("\n");
};

// The published copy uses full addresses, and points to other pages' Markdown copies.
const publicMarkdown = (markdown) =>
  markdown
    .replace(/ \{#[a-z0-9-]+\}$/gm, "")
    .replace(/^```(\S+) .+$/gm, "```$1")
    .replace(/^\[[^\]]+\]\(#[^\n]*\n\n/gm, "")
    .replace(/\]\(\/docs\/(#[^)]*)?\)/g, `](${site}/docs/index.md)`)
    .replace(/\]\(\/docs\/([a-z0-9-]+)(#[^)]*)?\)/g, `](${site}/docs/$1.md)`)
    .replace(/\]\(\//g, `](${site}/`);

const links = (current) =>
  nav
    .map(
      ({ title, pages }) => `<p>${escape(title)}</p>
<ul>
${Object.entries(pages)
  .map(([name, label]) => `<li><a href="${address(name)}"${name === current ? ' aria-current="page"' : ""}>${escape(label)}</a></li>`)
  .join("\n")}
</ul>`,
    )
    .join("\n");

const pageHtml = ({ name, title, description, label, markdown }) => {
  const at = order.indexOf(name);
  const [previous, next] = [order[at - 1], order[at + 1]];
  const url = site + address(name);
  return `<!doctype html>
<!-- Written by scripts/build.mjs. Edit docs/${name}.md instead. -->
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escape(title)} · atprotocol.ai</title>
<meta name="description" content="${escape(description)}" />
<meta name="theme-color" content="#cbeaff" />
<link rel="stylesheet" href="/style.css" />
<link rel="icon" href="/favicon.ico" sizes="32x32" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/site.webmanifest" />
<link rel="alternate" type="text/markdown" href="/docs/${name}.md" />
<link rel="canonical" href="${url}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="atprotocol.ai" />
<meta property="og:title" content="${escape(title)}" />
<meta property="og:description" content="${escape(description)}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${site}/preview.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="Agents without walls. A smiling pixel robot flying out of a walled garden into the open sky." />
<meta name="twitter:card" content="summary_large_image" />
</head>
<body>
<a class="skip" href="#main">Skip to main content</a>
<header class="guidehead">
<nav aria-label="Main">
<a class="brand" href="/"><img src="/mark.svg" width="36" alt="" />atprotocol.ai</a>
<a href="/docs/" aria-current="${name === "index" ? "page" : "true"}">Docs</a><a href="/#lexicons">Lexicons</a><a class="button" href="/#join">Join us <span aria-hidden="true">→</span></a>
</nav>
</header>
<div class="docs">
<nav class="sidebar" aria-label="Docs">
${links(name)}
</nav>
<details class="docsmenu">
<summary>Docs menu</summary>
<nav aria-label="Docs">
${links(name)}
</nav>
</details>
<main class="guide" id="main" tabindex="-1">
<article>
${label ? `<div class="label">${escape(label)}</div>\n` : ""}${render(markdown)}
</article>
<nav class="pager" aria-label="Previous and next pages">
${previous ? `<a rel="prev" href="${address(previous)}"><span aria-hidden="true">←</span> ${escape(labels[previous])}</a>\n` : ""}${next ? `<a rel="next" href="${address(next)}">${escape(labels[next])} <span aria-hidden="true">→</span></a>\n` : ""}</nav>
<p class="copy-link"><a href="/docs/${name}.md">View this page as Markdown</a></p>
</main>
</div>
</body>
</html>
`;
};

const sources = (await readdir("docs")).filter((file) => file.endsWith(".md")).map((file) => file.slice(0, -3));
if (sources.sort().join() !== [...order].sort().join()) throw new Error("docs/nav.json must list every page in docs/ once");

const pages = await Promise.all(
  order.map(async (name) => {
    const source = await readFile(`docs/${name}.md`, "utf8");
    const [, front, markdown] = source.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const fields = Object.fromEntries(front.split("\n").map((line) => line.split(/: (.*)/s).slice(0, 2)));
    return { name, title: markdown.match(/^# (.+)$/m)[1], markdown: markdown.trim(), ...fields };
  }),
);

const files = new Map();
for (const page of pages) {
  files.set(`docs/${page.name}.html`, pageHtml(page));
  files.set(`docs/${page.name}.md`, `${publicMarkdown(page.markdown)}\n`);
}
const byName = Object.fromEntries(pages.map((page) => [page.name, page]));
const listed = nav.map(
  ({ title, pages: group }) =>
    `## ${title}\n\n${Object.keys(group)
      .map((name) => `- [${byName[name].title}](${site}/docs/${name}.md): ${byName[name].description}`)
      .join("\n")}`,
);
files.set("llms.txt", (await readFile("docs/llms.txt", "utf8")).replace("{{pages}}", () => listed.join("\n\n")));
files.set(
  "llms-full.txt",
  `# atprotocol.ai docs\n\n> Every docs page from ${site}/docs/ in one file. For a list of pages and downloads, see ${site}/llms.txt.\n\n${pages
    .map(({ name, markdown }) => `---\n\nPage: ${site}${address(name)}\n\n${publicMarkdown(markdown)}\n`)
    .join("\n")}`,
);
files.set(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["/", ...order.map(address)]
    .map((path) => `  <url><loc>${site}${path}</loc></url>`)
    .join("\n")}\n</urlset>\n`,
);

await mkdir("public/docs", { recursive: true });
let outdated = 0;
for (const [file, text] of files) {
  const path = join("public", file);
  if ((await readFile(path, "utf8").catch(() => null)) === text) continue;
  outdated++;
  console.log(`${checkOnly ? "out of date" : "wrote"} ${path}`);
  if (!checkOnly) await writeFile(path, text);
}
const extra = (await readdir("public/docs")).filter((file) => !files.has(`docs/${file}`));
for (const file of extra) console.log(`public/docs/${file} has no source in docs/. Delete it.`);
if (!outdated && !extra.length) console.log("Everything is up to date");
process.exit(extra.length || (checkOnly && outdated) ? 1 : 0);
