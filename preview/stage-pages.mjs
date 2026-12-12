// Run only against a dedicated gh-pages checkout. Leave previous assets in
// place so a cached document can still import its original module graph.
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
const [source, target] = process.argv.slice(2);
if (!source || !target)
  throw new Error("Specify built output and gh-pages checkout");
const dist = resolve(source),
  pages = resolve(target);
const git = (...args) =>
  execFileSync("git", args, { cwd: pages, encoding: "utf8" }).trim();
if (
  git("branch", "--show-current") !== "gh-pages" ||
  git("status", "--porcelain") ||
  git("rev-parse", "--show-toplevel") !== pages
)
  throw new Error("Use a clean gh-pages checkout");
const entries = ["index.html", "public/explore/index.html"];
const revision = readFileSync(join(dist, "NOTICES.txt"), "utf8").match(
  /github\.com\/jliing\/Roamry\/tree\/([a-f0-9]{40})\b/,
)?.[1];
if (
  !revision ||
  !existsSync(join(dist, ".nojekyll")) ||
  existsSync(join(dist, ".git"))
)
  throw new Error("Invalid build");
const release = "releases/" + revision;
if (existsSync(join(pages, release)))
  throw new Error(
    "Release exists. Restore an earlier deployment using git restore.",
  );
const html = entries.map((file) => {
  const input = readFileSync(join(dist, file), "utf8");
  if (!input.includes(revision) || !input.includes("app.mjs"))
    throw new Error("Invalid entry");
  // Keep the brand link pointing to the canonical project root.
  return input.replace(
    /(src|href)="(\.\/|\.\.\/\.\.\/)(?=[^"])/g,
    '$1="$2' + release + "/",
  );
});
cpSync(dist, join(pages, release), { recursive: true });
entries.forEach((file, index) => writeFileSync(join(pages, file), html[index]));
for (const file of [".nojekyll", "LICENSE.txt", "NOTICES.txt"])
  cpSync(join(dist, file), join(pages, file));
console.log("Staged", revision);
