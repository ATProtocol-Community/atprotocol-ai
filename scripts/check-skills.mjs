// Checks that each skill download matches its published ai.atprotocol.skill record. It only reads.
// Usage: node scripts/check-skills.mjs [folder]
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

const [folder = "public"] = process.argv.slice(2);
const collection = "ai.atprotocol.skill";

let failures = 0;
const check = (ok, message) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${message}`);
  if (!ok) failures++;
};
const getJson = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`${response.status} from ${new URL(url).hostname}`);
  return response.json();
};

// The CID of a file's bytes: CIDv1, raw, SHA-256, in base32.
const cidOf = (bytes) => {
  const digest = createHash("sha256").update(bytes).digest();
  const bits = [0x01, 0x55, 0x12, 0x20, ...digest].map((byte) => byte.toString(2).padStart(8, "0")).join("");
  const letters = bits.match(/.{1,5}/g).map((five) => "abcdefghijklmnopqrstuvwxyz234567"[parseInt(five.padEnd(5, "0"), 2)]);
  return `b${letters.join("")}`;
};

const unzip = async (file) => {
  const into = await mkdtemp(join(tmpdir(), "skill-"));
  try {
    execFileSync("unzip", ["-q", file, "-d", into]);
    const entries = await readdir(into, { recursive: true, withFileTypes: true });
    const files = entries.filter((entry) => !entry.isDirectory());
    if (files.some((entry) => !entry.isFile())) throw new Error("it holds a link or special file");
    return await Promise.all(
      files.map(async (entry) => {
        const path = join(entry.parentPath, entry.name);
        const bytes = await readFile(path);
        return `${relative(into, path)} ${bytes.length} ${cidOf(bytes)}`;
      }),
    );
  } finally {
    await rm(into, { recursive: true, force: true });
  }
};

const downloads = (await readdir(folder)).filter((file) => file.endsWith(".skill")).sort();
if (!downloads.length) {
  console.log("No skill downloads to check");
  process.exit(0);
}

const text = await readFile(join(folder, "llms.txt"), "utf8");
const records = [...text.matchAll(new RegExp(`\`at://(did:plc:[a-z2-7]{24})/${collection}/([a-z0-9-]+)\``, "g"))];
check(
  records.map(([, , name]) => `${name}.skill`).sort().join() === downloads.join(),
  "llms.txt lists every download's record once",
);

for (const [address, did, name] of records) {
  const uri = address.slice(1, -1);
  try {
    const page = await readFile(join(folder, `docs/${name}.html`), "utf8");
    check(page.includes(`>${uri}<`) && page.includes(`href="/${name}.skill"`), `${name} is on its docs page`);
    const { service } = await getJson(`https://plc.directory/${did}`);
    const server = service.find(({ id }) => id.endsWith("#atproto_pds")).serviceEndpoint;
    const query = new URLSearchParams({ repo: did, collection, rkey: name });
    const { value } = await getJson(`${server}/xrpc/com.atproto.repo.getRecord?${query}`);
    const published = value.resources.files.map(({ path, src }) => `${name}/${path} ${src.size} ${src.ref.$link}`);
    const zipped = await unzip(join(folder, `${name}.skill`));
    check(
      zipped.sort().join("\n") === published.sort().join("\n"),
      `${name}.skill matches its record (${zipped.length} files)`,
    );
  } catch (error) {
    check(false, `${name}.skill couldn't be checked: ${error.message}`);
  }
}

console.log(failures ? `${failures} failed` : "All checks passed");
process.exit(failures ? 1 : 0);
