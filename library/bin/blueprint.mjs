#!/usr/bin/env node
// blueprint - command line for building GTNH schematics without Claude Design.
//
//   blueprint build <scene.json> [-o out.schematic] [--worldedit]
//   blueprint validate <scene.json>
//   blueprint preview <scene.json> [-o preview.html]
//   blueprint search <text> [--tag stone] [--shape stairs] [--limit 20]
//   blueprint info <file.schematic>
//
// Every command prints human-readable output and exits non-zero on failure,
// so an agent can drive it in a loop: write scene.json, validate, build.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from "node:fs";
import { dirname, basename, resolve } from "node:path";
import { gunzipSync } from "node:zlib";

const here = dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const pkgRoot = resolve(here, "..");
/** The repository root; scenes/ and out/ are resolved against it so the CLI
 *  behaves the same whatever directory it is run from. */
const repoRoot = resolve(pkgRoot, "..");
const libDist = resolve(pkgRoot, "dist", "node.js");

const USAGE = `blueprint - build GTNH 2.9 schematics from JSON, no Claude Design

  blueprint new      <name>
  blueprint build    <scene.json> [-o out/file.schematic] [--worldedit]
  blueprint validate <scene.json>
  blueprint preview  <scene.json> [-o out/file.html]
  blueprint search   <text...> [--tag <tag>] [--shape <shape>] [--limit N]
  blueprint info     <file.schematic>
  blueprint clean    [--dir out] [--keep-preview]

Where files go:
  scenes/<name>.json   what you write (tracked; one file per building)
  out/                 what the CLI writes (ignored; schematics, previews)
  examples/            read-only reference shipped with the repo - do not add
  Both paths resolve against the repo root, not the current directory.

Scene format (gtnh-blueprint/2):
  {
    "format": "gtnh-blueprint/2",
    "name": "Marble Villa",
    "size": [13, 11, 11],
    "ops": [
      { "op": "fill",   "from": [0,0,0], "to": [12,0,10], "block": "chisel:marble@0" },
      { "op": "hollow", "from": [0,1,0], "to": [12,4,10], "block": "minecraft:stonebrick@0",
        "noFloor": true, "noCeiling": true },
      { "op": "door",   "at": [6,1,10], "block": "minecraft:wooden_door@0", "facing": "north" },
      { "op": "stairs", "from": [0,5,0], "to": [12,5,0], "block": "minecraft:stone_brick_stairs@0", "facing": "south" }
    ]
  }

Coordinates: [x, y, z], x west->east, y up, z north->south. y=0 is the bottom.
Run \`blueprint search stone\` to find real block references.`;

function die(msg, code = 1) {
  console.error(msg);
  process.exit(code);
}

async function loadLib() {
  if (!existsSync(libDist)) {
    die(`Library not built. Run:  cd library && npm run build\n(missing ${libDist})`);
  }
  return await import(`file://${libDist.replace(/\\/g, "/")}`);
}

function readScene(path) {
  if (!existsSync(path)) die(`No such file: ${path}`);
  let text = readFileSync(path, "utf8");
  try {
    return JSON.parse(text);
  } catch (e) {
    die(`${path} is not valid JSON: ${e.message}`);
  }
}

function flag(args, name, short) {
  const i = args.findIndex(a => a === name || (short && a === short));
  if (i < 0) return undefined;
  return args[i + 1];
}

function has(args, name) {
  return args.includes(name);
}

function positional(args) {
  const withValue = new Set(["-o", "--tag", "--shape", "--limit"]);
  const out = [];
  for (let i = 0; i < args.length; i++) {
    if (withValue.has(args[i])) { i++; continue; }
    if (args[i].startsWith("-")) continue;
    out.push(args[i]);
  }
  return out;
}

const [cmd, ...rest] = process.argv.slice(2);

if (!cmd || cmd === "-h" || cmd === "--help" || cmd === "help") {
  console.log(USAGE);
  process.exit(cmd ? 0 : 1);
}

const lib = await loadLib();

// ---------------------------------------------------------------- validate
if (cmd === "validate") {
  const file = positional(rest)[0] ?? die("validate needs a scene file");
  const scene = readScene(file);
  const problems = lib.validateScene(scene);
  console.log(`${file}: ${problems.length ? `${problems.length} problem(s)` : "valid"}`);
  for (const p of problems) console.log(`  ${p.where}: ${p.message}`);
  process.exit(problems.length ? 1 : 0);
}

// ------------------------------------------------------------------- build
if (cmd === "build") {
  const file = positional(rest)[0] ?? die("build needs a scene file");
  const scene = readScene(file);
  let result;
  try {
    result = lib.runScene(scene);
  } catch (e) {
    die(`Cannot run ${file}: ${e.message}`);
  }
  const { name, size, grid, problems } = result;
  if (problems.length) {
    console.error("Problems:");
    for (const p of problems) console.error(`  ${p.where}: ${p.message}`);
  }

  const worldedit = has(rest, "--worldedit");
  // Default output goes to <repo>/out/, never the current directory, so a build
  // cannot leave stray files beside the scene or in library/.
  const out = flag(rest, "--output", "-o")
    ?? resolve(repoRoot, "out", `${name.replace(/[^\w-]+/g, "_")}${worldedit ? "_worldedit" : ""}.schematic`);
  // Grid.toSchematic() already returns gzipped .schematic bytes.
  const bytes = Buffer.from(await grid.toSchematic({ worldedit }));
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(out, bytes);

  console.log(`${name}: ${size[0]}x${size[1]}x${size[2]}, ${grid.count} blocks` +
    (grid.partCount ? `, ${grid.partCount} microblock parts` : ""));
  for (const m of grid.materials()) {
    console.log(`  ${String(m.count).padStart(5)}  ${m.display}${m.microblock ? " (hand-place)" : ""}`);
    if (m.sawbench) console.log(`         ${m.sawbench}`);
  }
  console.log(`\nWrote ${out} (${bytes.length} bytes, ${worldedit ? "WorldEdit" : "Schematica"})`);
  if (!worldedit) console.log(`Load it in game:  copy to .minecraft/schematics/ then load in Schematica`);
  else console.log(`Load it in game:  copy to config/worldedit/schematics/ then //schem load ${basename(out, ".schematic")} && //paste`);
  process.exit(problems.length ? 2 : 0);
}

// ----------------------------------------------------------------- preview
if (cmd === "preview") {
  const file = positional(rest)[0] ?? die("preview needs a scene file");
  const scene = readScene(file);
  const out = flag(rest, "--output", "-o")
    ?? resolve(repoRoot, "out", `${(scene.name ?? "preview").replace(/[^\w-]+/g, "_")}.html`);

  // Validate up front so problems show in the page and on the console.
  const problems = lib.validateScene(scene);
  let name = scene.name ?? "blueprint";
  let size = scene.size;
  let count = 0;
  try {
    const r = lib.runScene(scene);
    name = r.name;
    size = r.size;
    count = r.grid.count;
  } catch (e) {
    die(`Cannot run ${file}: ${e.message}`);
  }

  const bundlePath = resolve(pkgRoot, "demo", "viewer.js");
  if (!existsSync(bundlePath)) {
    die(`Viewer bundle missing. Run:  cd library && npm run build\n(missing ${bundlePath})`);
  }

  // Reference the viewer as a sibling file instead of inlining it: the bundle
  // is ~9 MB, so embedding it in every preview page wasted ~9 MB per build.
  // A classic <script src> works from file:// with no server.
  const outDir = dirname(resolve(out));
  mkdirSync(outDir, { recursive: true });
  const viewerName = "gtnh-viewer.js";
  const viewerDst = resolve(outDir, viewerName);
  const srcBytes = readFileSync(bundlePath);
  let copied = false;
  if (!existsSync(viewerDst) || readFileSync(viewerDst).length !== srcBytes.length) {
    writeFileSync(viewerDst, srcBytes);
    copied = true;
  }

  writeFileSync(out, renderPreview({ scene, problems, name, size, count, viewerName }));

  console.log(`${name}: ${size.join("x")}, ${count} blocks -> ${out}`);
  if (copied) console.log(`wrote ${viewerName} next to it (viewer bundle, reused by later previews)`);
  if (problems.length) {
    console.log(`${problems.length} problem(s):`);
    for (const p of problems) console.log(`  ${p.where}: ${p.message}`);
  }
  console.log("Open the file in a browser: 3D view, layer slider, material list, Export buttons.");
  process.exit(problems.length ? 2 : 0);
}

// ------------------------------------------------------------------ search
if (cmd === "search") {
  const text = positional(rest).join(" ") || "";
  const limit = Number(flag(rest, "--limit") ?? 40);
  const tag = flag(rest, "--tag");
  const shape = flag(rest, "--shape");
  const hits = lib.search({
    text: text || undefined,
    tags: tag ? tag.split(",") : undefined,
    shape: shape || undefined,
    limit,
  });
  console.log(`${hits.length} block(s)` + (hits.length === limit ? ` (capped at ${limit}; raise with --limit)` : ""));
  for (const [key, b] of hits) {
    console.log(`  ${key.padEnd(38)} ${b.shape.padEnd(10)} ${b.display}${b.tags.length ? `  [${b.tags.slice(0, 4).join(", ")}]` : ""}`);
  }
  process.exit(hits.length ? 0 : 1);
}

// -------------------------------------------------------------------- info
if (cmd === "info") {
  const file = positional(rest)[0] ?? die("info needs a .schematic file");
  if (!existsSync(file)) die(`No such file: ${file}`);
  const raw = readFileSync(file);
  let nbt;
  try { nbt = gunzipSync(raw); } catch { nbt = raw; }
  const { Structure } = await import(`file://${resolve(pkgRoot, "src", "core", "schematic.js").replace(/\\/g, "/")}`);
  const s = Structure.fromNBT(nbt);
  console.log(`${file}: ${s.width}x${s.height}x${s.length}, ${s.names.length - 1} block type(s)`);
  for (const [key, n] of s.materials()) console.log(`  ${String(n).padStart(5)}  ${key}`);
  process.exit(0);
}

// ------------------------------------------------------------------- clean
if (cmd === "clean") {
  // Housekeeping for the working folder. Nothing here is required: the build
  // commands overwrite their own output and git ignores out/.
  const dir = flag(rest, "--dir", "-d") ?? resolve(pkgRoot, "..", "out");
  if (!existsSync(dir)) {
    console.log(`Nothing to clean (${dir} does not exist).`);
    process.exit(0);
  }
  const keep = has(rest, "--keep-preview");
  const removed = [];
  for (const f of readdirSync(dir)) {
    const full = resolve(dir, f);
    const isPreview = f.endsWith(".html") || f === "gtnh-viewer.js";
    const isShot = f.endsWith(".png");
    if (keep && isPreview) continue;
    if (!isPreview && !isShot) continue;
    unlinkSync(full);
    removed.push(f);
  }
  if (!removed.length) console.log(`Nothing to clean in ${dir}.`);
  else {
    console.log(`Removed ${removed.length} file(s) from ${dir}:`);
    for (const f of removed) console.log(`  ${f}`);
    console.log("\nSchematic files were kept. Preview pages regenerate with `blueprint preview`.");
  }
  process.exit(0);
}

// -------------------------------------------------------------------- new
if (cmd === "new") {
  // Scaffold a scene in scenes/ so a build starts (and stays) in the right
  // place. This is the only place an authored file belongs.
  const given = positional(rest)[0];
  if (!given) die("new needs a name, e.g. blueprint new marble-villa");
  const slug = given.replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase();
  if (!slug) die(`"${given}" has no usable characters for a file name`);
  const title = given.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();

  const dir = resolve(repoRoot, "scenes");
  mkdirSync(dir, { recursive: true });
  const file = resolve(dir, `${slug}.json`);
  if (existsSync(file)) die(`${file} already exists - edit it, or pick another name`);

  const skeleton = {
    format: "gtnh-blueprint/2",
    name: title.replace(/\b\w/g, c => c.toUpperCase()),
    size: [9, 6, 9],
    ops: [
      { op: "fill", from: [0, 0, 0], to: [8, 0, 8], block: "minecraft:cobblestone@0" },
      { op: "hollow", from: [0, 1, 0], to: [8, 3, 8], block: "minecraft:stonebrick@0", noFloor: true, noCeiling: true },
    ],
  };
  writeFileSync(file, `${JSON.stringify(skeleton, null, 2)}\n`);

  console.log(`Created ${file}`);
  console.log("");
  console.log("Next:");
  console.log(`  node library/bin/blueprint.mjs build    scenes/${slug}.json`);
  console.log(`  node library/bin/blueprint.mjs preview  scenes/${slug}.json`);
  console.log("");
  console.log("Build outputs default to out/. Add real detail: trim, depth, window");
  console.log("reveals, an overhang, a 3-6 material palette.");
  process.exit(0);
}

die(`Unknown command "${cmd}". Try: blueprint --help`);

// --------------------------------------------------------------------------
// Preview page: the scene is embedded as JSON and the viewer is loaded from a
// sibling file (gtnh-viewer.js, ~9 MB, written once per output folder), so
// each page stays a few KB and still opens from file:// with no server.
function renderPreview({ scene, problems, name, size, count, viewerName }) {
  const data = JSON.stringify(scene).replace(/</g, "\\u003c");
  const probs = JSON.stringify(problems).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${escapeHtml(name)} - GTNH Blueprint</title>
<style>
  html, body { margin:0; background:#0d0f13; color:#e6e8ec; }
  #root { min-height:100vh; }
  .boot { padding:24px; font:14px system-ui, sans-serif; color:#8b93a1; }
</style></head>
<body>
<div id="root"><div class="boot">Loading ${escapeHtml(name)} (${size.join(" x ")}, ${count} blocks)...</div></div>
<script id="gtnh-blueprint-scene" type="application/json">${data}</script>
<script id="gtnh-blueprint-problems" type="application/json">${probs}</script>
<script>
  window.__BLUEPRINT__ = JSON.parse(document.getElementById("gtnh-blueprint-scene").textContent);
  window.__PROBLEMS__ = JSON.parse(document.getElementById("gtnh-blueprint-problems").textContent);
</script>
<script src="${viewerName}"></script>
</body></html>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}


