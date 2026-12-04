# AGENTS.md - building GTNH structures with an AI coding agent

This repo builds **Minecraft buildings for GregTech: New Horizons 2.9** out of
real pack blocks and exports Schematica / WorldEdit schematics. You do not need
Claude Design, an account, or a web UI. Write a scene file, run the CLI, look at
the preview, repeat.

```bash
cd library
npm ci && npm run build          # once; node 22+
node bin/blueprint.mjs --help
```

## Where your files go — read before writing anything

| Path | What belongs there | In git |
|---|---|---|
| `scenes/` | **your builds** — one `name.json` (or `name.mjs` Builder script) per structure | no, local only |
| `out/` | **everything the CLI writes** — schematics, preview pages, viewer copy, screenshots | no |
| `examples/` | reference shipped with the repo | yes |
| `library/`, `tools/`, `dumper/` | repo source | yes |

Rules:

1. **Start every building with `blueprint new <name>`.** It creates
   `scenes/<name>.json` and prints the next commands. Do not invent paths.
2. **Never write into `examples/`.** Those are curated references; copy one into
   `scenes/` if you want to build on it. Do not edit or add files there.
3. **Never write into the repo root or `library/`.** `build` and `preview`
   default to `out/` already — do not pass `-o` unless the user asked for a
   specific path.
4. **Scratch work goes in `out/`** (ignored), and gets deleted before you finish.
   Do not leave helper scripts, notes or half-finished scenes beside the build.
5. **One file per building.** Do not append several houses to one scene file.
6. **Do not commit `scenes/`.** It is gitignored on purpose — a build is the
   user's local work, not repo content. Never `git add -f` a scene unless the
   user explicitly asks to publish that one file, and never commit `out/`.

```bash
node bin/blueprint.mjs new marble-villa          # -> scenes/marble-villa.json
node bin/blueprint.mjs validate scenes/marble-villa.json
node bin/blueprint.mjs build    scenes/marble-villa.json   # -> out/marble-villa.schematic
node bin/blueprint.mjs preview  scenes/marble-villa.json   # -> out/marble-villa.html
```

## The loop

```bash
# 1. find real block references (6,362 variants). Run one search per material
#    you need - stone, trim, roof, glass, wood. Five to ten is normal, not waste.
node bin/blueprint.mjs search marble --shape cube --limit 8
node bin/blueprint.mjs search "" --tag stone --limit 20
node bin/blueprint.mjs search glass --shape pane --limit 8

# 2. scaffold it in scenes/, then check it
node bin/blueprint.mjs new marble-villa
node bin/blueprint.mjs validate scenes/marble-villa.json

# 3. build it; the schematic lands in out/
node bin/blueprint.mjs build scenes/marble-villa.json

# 4. look at it before trusting it
node bin/blueprint.mjs preview scenes/marble-villa.json
```

`validate` and `build` exit non-zero when a block reference or shape does not
exist, so you can self-correct without a human in the loop. **Always run
`validate` before `build`** - an unknown reference is silently rendered magenta
and written into the schematic as a broken name otherwise.

## Scene format (`gtnh-blueprint/2`)

```json
{
  "format": "gtnh-blueprint/2",
  "name": "Marble Villa",
  "size": [13, 11, 11],
  "ops": [
    { "op": "fill",   "from": [0,0,0], "to": [12,0,10], "block": "minecraft:cobblestone@0" },
    { "op": "hollow", "from": [0,1,0], "to": [12,4,10], "block": "chisel:marble@0",
      "noFloor": true, "noCeiling": true },
    { "op": "door",   "at": [6,1,10], "block": "minecraft:wooden_door@0", "facing": "north" },
    { "op": "stairs", "from": [0,5,0], "to": [12,5,0], "block": "minecraft:stone_brick_stairs@0", "facing": "south" }
  ]
}
```

- **Coordinates** `[x, y, z]`: x west→east, y up, z north→south. `y = 0` is the
  bottom layer. Everything must be inside `size` = `[width, height, length]`.
- **Order matters.** Ops apply in order and later ones overwrite earlier ones.
  Build big shapes first, then openings (`air`), then detail (doors, windows, trim).
- **`block`** is `"registry:name@meta"`. `meta` is the *item variant* only
  (wood type, colour, Chisel pattern) - **never add direction bits**, the ops
  derive those. Unknown names are reported by `validate`.

### Ops

Common tags for `search --tag` (combinable, comma-separated):
`stone`, `wood`, `planks`, `brick`, `glass`, `metal`, `concrete`, `cloth`,
`lamp`, `light-source`, `earth`, `rough`, `mid`, `dark`, `light`,
plus colours `gray`, `orange`, `brown`, `yellow`, `red`, `blue`, `green`,
`pink`, `purple`, `cyan`.

| op | fields | meaning |
|---|---|---|
| `set` | `at`, `block` | one block |
| `fill` | `from`, `to`, `block` | solid box, corners inclusive |
| `hollow` | `from`, `to`, `block`, `noFloor?`, `noCeiling?` | box shell |
| `air` | `from`, `to` | clear to air (doorways, window holes) |
| `stairs` | `from`, `to?`, `block`, `facing`, `upsideDown?` | `facing` = side the tall back is on |
| `slab` | `from`, `to?`, `block`, `top?` | `top` = upper half |
| `pillar` | `from`, `to?`, `block`, `axis?` | logs/beams; `axis` y (default), x, z |
| `door` | `at`, `block`, `facing`, `hingeRight?` | two blocks tall; `at` is the lower half |
| `torch` | `at`, `on?`, `block?` | `on`: `floor` (default) or the wall direction |
| `shape` | `from`, `to?`, `block`, `shape`, `facing?`, `secondary?`, `offsetX?`, `glow?`, `upsideDown?` | ArchitectureCraft |
| `part` | `at`, `kind`, `slot`, `size`, `block` | Forge Multipart microblock |
| `gradient` | `from`, `to`, `blocks[]`, `axis?`, `gpool?`, `busy?` | fill a box with blocks stepping in colour between waypoints (`blocks` are refs, low→high) |

### Recipes

**Gable roof, ridge along x** (walls up to `y = top`, building `W` wide, `L`
long). Each slope climbs one block per row; the ridge sits above the top tiles:

```json
{ "op": "stairs", "from": [0,6,0], "to": [12,6,0], "block": "minecraft:stone_brick_stairs@0", "facing": "south" },
{ "op": "stairs", "from": [0,7,1], "to": [12,7,1], "block": "minecraft:stone_brick_stairs@0", "facing": "south" },
{ "op": "stairs", "from": [0,6,10],"to": [12,6,10],"block": "minecraft:stone_brick_stairs@0", "facing": "north" },
{ "op": "stairs", "from": [0,7,9], "to": [12,7,9], "block": "minecraft:stone_brick_stairs@0", "facing": "north" }
```

Fill the triangular gable ends with wall blocks. For a ridge along z, swap the
axes. **Overhang:** make `size` one bigger each side and start the roof at 0
while the walls start at 1.

**ArchitectureCraft gable roof** (better looking, joins neighbours): see
`library/docs/ArchShape.md` for all 106 shape keys and the worked example.
Shapes take `secondary` for window glass or roof cladding.

## Rules that bite

1. **Direction bits are never yours.** `meta` in a `block` string is the item
   variant. `facing`/`axis`/`top`/`on` set the direction. If you hand-write
   `minecraft:torch@5`, that means "torch item variant 5", which does not exist
   - use `{"op":"torch","at":[...],"on":"floor"}`.
2. **255 distinct block types per schematic.** A build with many Chisel variants
   can exceed it; `build` throws. Consolidate materials if it does.
3. **Known catalog only.** The catalog is GTNH **2.9.0-beta-3**. A block from a
   newer or different pack will not resolve. `search` is the source of truth.
4. **Microblocks need hand placement.** Schematica shows them in the hologram
   but its printer skips them; `build` marks them `(hand-place)`.
5. **No block entities / machines.** Scope is buildings and decoration.

## Checking your work

`preview` writes an HTML page with the scene embedded and the viewer loaded from
a `gtnh-viewer.js` next to it (written once, reused by later previews): 3D view,
layer slider, grid toggle, material list with texture swatches, and Export
buttons. Open it in a browser - no server needed. Use this instead of guessing
whether the geometry is right. **Refer to the path; do not read the HTML** - it
carries the full scene JSON and buys you nothing.

Programmatic checks, if you want them in a script:

```js
import { runScene, validateScene } from "./library/dist/node.js";
const problems = validateScene(scene);        // unknown blocks/shapes/bounds
const { grid, size } = runScene(scene);
grid.count;                                    // full blocks placed
grid.partCount;                                // microblock parts
grid.materials();                              // [{display, count, sawbench}]
```

## Prefer code over JSON when the build is procedural

For anything with loops (windows every 3 blocks, a pyramid roof, a tower of N
floors) a scene file gets unwieldy. Use the builder instead:

```js
import { Builder } from "./library/dist/node.js";
const b = new Builder([13, 11, 11], { name: "Villa" });
for (let k = 0; k * 2 < 10; k++) {
  b.stairs([0, 5 + k, k], "minecraft:stone_brick_stairs@0", "south", { to: [12, 5 + k, k] });
}
const grid = b.build();                        // .toSchematic({worldedit})
```

Both paths produce identical output (asserted by `library/test/agent-path.mjs`).

## Token budget - read this before `read`ing anything

**This budget is about what you READ, never about how detailed the build is.**
Do not simplify a design to save tokens; simplify your reading. A well-made
building uses 5-10 material families and a few hundred blocks, and finding them
costs several `search` calls - that is cheap and expected. Reading the source,
or `cat`ing a build you already made, is what wastes context.

For scale: this file is ~2,700 tokens and `build`'s material list ~220, so a
whole building lands in the low thousands. That is the normal, correct cost.

**Never `read` these.** They are data files meant for the program, not for you:

| File | Cost if read | Use instead |
|---|---|---|
| `library/src/generated/catalog.json` | ~459,000 tok | `blueprint search <text>` |
| `library/src/generated/architecture.json` | ~365,000 tok | `library/docs/ArchShape.md` (~1,300 tok) |
| `library/src/generated/atlas.png` | ~887,000 tok | nothing - it is textures |
| `library/dist/node.js`, `dist/index.js` | >3,800,000 tok | import it, don't read it |
| `out/*.html`, any `*.schematic` | scene dump / binary | open in a browser, or `blueprint info` |

Rules that follow from this:

- **Look blocks up with `search`, never by reading the catalog.** One `search`
  is ~290 tokens and returns real references; the catalog is 1,600x that.
- **Do not read the file you just wrote.** You know what is in it.
- **Do not `cat` a schematic or a preview page.** They are binary or a scene
  dump. Run `blueprint info` (~250 tok) or `blueprint build` (material list,
  ~220 tok) instead.
- **Do not read `library/src/**` to learn the API.** This file and
  `library/docs/` describe it; the source is ~40,000 tokens you do not need.
- When a command fails, read its **stderr** - the exit code and message are the
  whole signal. Do not go reading source to debug a bad block name; `validate`
  already names it.

## Where the truth lives

| What | Where |
|---|---|
| Op list, coordinates, recipes | this file |
| Token limits, files not to read | this file, "Token budget" above |
| All ArchitectureCraft shape keys + example | `library/docs/ArchShape.md` |
| Microblock edges/slots | `library/docs/Strip.md`, `library/docs/Corner.md` |
| Every op, mapped from the React components | `library/docs/README.md` |
| Per-component semantics (React) | `library/docs/*.md` |
| Block catalog | `blueprint search` - **never read the JSON** |
| Schematic format details | `library/src/core/schematic.js` header, `DESIGN.md` |
