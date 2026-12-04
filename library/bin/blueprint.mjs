#!/usr/bin/env node
// blueprint Ã¢â‚¬â€ command line for building GTNH schematics without Claude Design.
//
//   blueprint build <scene.json> [-o out.schematic] [--worldedit]
//   blueprint validate <scene.json>
//   blueprint preview <scene.json> [-o preview.html]
//   blueprint search <text> [--tag stone] [--shape stairs] [--limit 20]
//   blueprint info <file.schematic>
//
// Every command prints human-readable output and exits non-zero on failure,
// so an agent can drive it in a loop: write scene.json, validate, build.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, basename, resolve } from "node:path";
import { gunzipSync } from "node:zlib";

const here = dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const pkgRoot = resolve(here, "..");
const libDist = resolve(pkgRoot, "dist", "node.js");

const USAGE = `blueprint Ã¢â‚¬â€ build GTNH 2.9 schematics from JSON, no Claude Design

  blueprint build    <scene.json> [-o out.schematic] [--worldedit]
  blueprint validate <scene.json>
  blueprint preview  <scene.json> [-o preview.html]
  blueprint search   <text...> [--tag <tag>] [--shape <shape>] [--limit N]
  blueprint info     <file.schematic>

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
  const out = flag(rest, "--output", "-o") ?? `${name.replace(/[^\w-]+/g, "_")}${worldedit ? "_worldedit" : ""}.schematic`;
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
  const result = lib.runScene(scene);
  const out = flag(rest, "--output", "-o") ?? "preview.html";
  const bp = result.grid.toBlueprint(result.name);
  const html = renderPreview(bp, result.problems);
  writeFileSync(out, html);
  console.log(`${result.name}: ${result.grid.count} blocks -> ${out}`);
  console.log("Open it in a browser to see the 3D view and export from there.");
  process.exit(0);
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

die(`Unknown command "${cmd}". Try: blueprint --help`);

// --------------------------------------------------------------------------
// A self-contained preview page. It loads the built library from the same
// folder if present (dist/index.js), otherwise shows the block list only, so
// the file is still useful without a server.
function renderPreview(blueprint, problems) {
  const data = JSON.stringify(blueprint);
  const warn = problems.length
    ? `<div class="warn">${problems.map(p => `${p.where}: ${p.message}`).join("<br>")}</div>`
    : "";
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>${escapeHtml(blueprint.name)} Ã¢â‚¬â€ GTNH Blueprint preview</title>
<style>
  body { margin:0; background:#0d0f13; color:#e6e8ec; font:14px/1.5 system-ui, sans-serif; }
  header { padding:16px 20px; border-bottom:1px solid #23262d; }
  h1 { margin:0; font-size:16px; font-weight:600; }
  .sub { color:#8b93a1; font-size:12px; margin-top:4px; }
  .warn { margin:12px 20px; padding:10px 12px; border-left:3px solid #e0b341; background:#241f12; color:#e8d9a8; font-size:12px; }
  #list { padding:12px 20px; columns:3; font-size:12px; color:#b9c0cb; }
  #list div { break-inside:avoid; padding:2px 0; }
  .foot { padding:12px 20px 40px; color:#6d7684; font-size:12px; }
</style></head>
<body>
<header>
  <h1>${escapeHtml(blueprint.name)}</h1>
  <div class="sub">${blueprint.size.join(" Ãƒâ€” ")} (W Ãƒâ€” H Ãƒâ€” L) Ã‚Â· ${blueprint.blocks.length} blocks</div>
</header>
${warn}
<div id="list"></div>
<div class="foot">
  This is the standalone preview. For the interactive 3D viewer (layer slider,
  material list, Export buttons) open <code>library/demo/preview.html</code>
  after <code>npm run build</code>, or use the React <code>&lt;Structure&gt;</code>.
</div>
<script id="blueprint" type="application/json">${data.replace(/</g, "\\u003c")}</script>
<script type="module">
  const bp = JSON.parse(document.getElementById("blueprint").textContent);
  const counts = new Map();
  for (const [x, y, z, name, meta] of bp.blocks) {
    const k = name + "@" + meta;
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  document.getElementById("list").innerHTML = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => '<div>' + String(n).padStart(5) + "  " + k + "</div>").join("");
  // If the built library is reachable (served next to this file), upgrade to
  // the real 3D viewer.
  try {
    const lib = await import("./dist/index.js");
    if (lib.Structure) {
      document.querySelector(".foot").textContent = "Interactive viewer available Ã¢â‚¬â€ this file cannot mount React by itself; integrate <Structure> in your page.";
    }
  } catch {}
</script>
</body></html>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}



