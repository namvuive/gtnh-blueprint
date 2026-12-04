# GTNH Blueprint

Design GregTech: New Horizons 2.9 buildings out of **real pack blocks** -
6,362 block variants, Forge Multipart microblocks and all 106 ArchitectureCraft
shapes - then export a `.schematic` for Schematica or WorldEdit.

**No Claude Design or account required.** Describe the building to any coding
agent (DeepSeek Harness, opencode, Claude Code, Cursor...), or write the scene
yourself. The agent writes a small JSON file or a script; the CLI validates it,
renders a 3D preview, and writes the schematic.

```bash
cd library && npm ci && npm run build

node bin/blueprint.mjs search marble --shape cube      # find real block refs
node bin/blueprint.mjs validate ../examples/villa.json # catch bad refs
node bin/blueprint.mjs build    ../examples/villa.json -o ../out/villa.schematic
node bin/blueprint.mjs preview  ../examples/villa.json -o ../out/preview.html
```

![The marble villa from examples/villa.json in the standalone preview](https://philipxjm.github.io/gtnh-blueprint/img/cottage.jpg)

Screenshots and a walkthrough: **https://philipxjm.github.io/gtnh-blueprint/**

## Two ways to build

Both produce **byte-identical** schematics (asserted by `library/test/agent-path.mjs`).

**1. Scene JSON** - a build as data. Best when an agent edits it, or for
anything hand-authored.

```json
{
  "format": "gtnh-blueprint/2",
  "name": "Marble Villa",
  "size": [13, 11, 11],
  "ops": [
    { "op": "fill",   "from": [0,0,0], "to": [12,0,10], "block": "minecraft:cobblestone@0" },
    { "op": "hollow", "from": [0,1,0], "to": [12,4,10], "block": "chisel:marble@0",
      "noFloor": true, "noCeiling": true },
    { "op": "door",   "at": [6,1,10], "block": "minecraft:wooden_door@0", "facing": "north" }
  ]
}
```

**2. Code** - a chainable builder, for procedural builds (loops of windows,
towers of N floors, parametric roofs).

```js
import { Builder } from "gtnh-blueprint/dist/node.js";
const b = new Builder([13, 11, 11], { name: "Villa" });
for (let k = 0; k * 2 < 10; k++) {
  b.stairs([0, 5 + k, k], "minecraft:stone_brick_stairs@0", "south", { to: [12, 5 + k, k] });
}
const bytes = await b.build().toSchematic();   // ready to write
```

See **[AGENTS.md](AGENTS.md)** for the full op list, coordinates, roof recipes
and the mistakes that bite. `library/docs/` has a page per op.

## What's in it

- **6,362 building blocks** dumped from GTNH 2.9.0-beta-3, including stone,
  wood, glass, chisel variants, stairs, slabs, logs, fences, panes, doors and
  torches. Direction metadata is handled for you.
- **Forge Multipart microblocks:** strips, posts and pillars, plus nooks,
  corners and notches. Several can share one block space.
- **All 106 ArchitectureCraft shapes:** roof tiles, ridges, valleys, slopes,
  cornices, columns, capitals, arches, windows with glass, banisters and
  balustrades. Drawn the way the mod draws them, including roof pieces that join
  their neighbours, with sawbench recipes in the material list.
- **Colour gradients:** fill a box or hollow wall with blocks stepping in colour
  between waypoints, matched in CIELAB. Modes: bands, dither, noise, map - all
  seeded so they repeat exactly.
- **A standalone 3D preview:** `blueprint preview` writes one self-contained
  HTML file (scene embedded, viewer inlined) - layer slider, grid toggle,
  material list with texture swatches, and Export buttons. Opens from `file://`
  with no server.
- **A React component library**, if you want to build a page: `<Structure>`,
  `<Fill>`, `<Stairs>`, `<ArchShape>`, `<Gradient>`... It also accepts `ops`, so a
  JSON scene renders in the same viewer.

## Getting it into the game

- **Schematica:** `blueprint build`, put the file in `.minecraft/schematics/`,
  then load it with Schematica (GTNH ships it). Stock Schematica shows the
  whole build as a hologram, but its printer places normal blocks only.
  [philipxjm/Schematica](https://github.com/philipxjm/Schematica/tree/microblock-printer)
  (branch `microblock-printer`) also prints Forge Multipart microblocks and
  ArchitectureCraft shapes. It's client-side only: download the jar from its
  [releases](https://github.com/philipxjm/Schematica/releases) and replace
  Schematica in your mods folder. Microblock printing is tested in game;
  ArchitectureCraft printing is new and not yet tested in game.
- **WorldEdit:** `blueprint build scene.json --worldedit`, put the file in the
  server's `config/worldedit/schematics/`, then `//schem load <name>_worldedit`
  and `//paste`. The build's low north-west corner goes at your feet.
- **Matter Manipulator:**
  [philipxjm/MatterManipulator](https://github.com/philipxjm/MatterManipulator/tree/schematic-import)
  (branch `schematic-import`) imports a `.schematic` as the copy source, then
  pastes it like a copied region, microblocks and ArchitectureCraft shapes
  included. It runs on the server and works with stock clients: they use
  `/mmschematic`, and players with the fork also get a file picker. The jar is
  on its [releases](https://github.com/philipxjm/MatterManipulator/releases).

## Using an agent - cheaply

You need **one** coding agent (DSH, opencode, Claude Code, Cursor - any of them);
no subagents, no design service. The knowledge lives in the CLI, not in the
model, so a modest model with a tight loop beats a strong model without one.

A finished building costs a few thousand tokens of context - normal, and worth
it. The trap is data files, not detail: `library/src/generated/catalog.json` is
~459,000 tokens, 140x a whole build. Keep the agent away from *that*, and tell it
the budget never justifies a simpler design.

Copy this into the agent to start:

```
Read AGENTS.md and follow its "Token budget" section.
Build: a two-storey marble villa, 13x9, ArchitectureCraft brick gable roof,
dark oak window frames with glass.
Look blocks up with `blueprint search` - do NOT read catalog.json,
architecture.json, atlas.png or anything under dist/.
Validate, then preview, then build. Add real detail - trim, depth, window
reveals, an overhang, a deliberate palette; do not simplify to save tokens.
In your reply, give the output path instead of pasting the scene.
```

Why this works: `validate` exits non-zero on a bad block name, so the agent
corrects itself instead of you checking by hand; `preview` gives you a 3D view
before anything reaches the game. Quality comes from that loop, not from the
model.

## Optional: Claude Design

The repo still ships a Claude Design design system (`.design-sync/`), for people
who prefer prompting a design agent over writing scenes. You need
[Claude Code](https://claude.com/claude-code) signed in with a claude.ai account
that has Claude Design, plus Node 22 and git.

1. Open `library/.design-sync/config.json` and **delete the `"projectId"` line**
   (it points at the upstream author's project, which you can't access).
2. Start Claude Code in `library/` (`claude`) and run **`/design-sync`**.
   If it asks you to sign in, run `/design-login` first.
3. Confirm the project name (e.g. "GTNH Blueprint") and approve the upload.
4. In Claude Design, start a design, pick that design system, and prompt, e.g.:
   > A two-storey marble villa, 13x9, ArchitectureCraft brick gable roof
   > with a ridge, dark-oak window frames with glass, black glass windows on
   > the ground floor outlined in white Lapis Caelestis strips.

## Repo layout

| Path | What |
|---|---|
| `AGENTS.md` | Instructions for a coding agent: where files go, ops, coordinates, recipes, pitfalls |
| `scenes/` | **Your builds** — one JSON (or Builder script) per structure, local only (gitignored) |
| `out/` | Everything the CLI writes: schematics, preview pages (ignored) |
| `library/bin/blueprint.mjs` | The CLI: new, build, validate, preview, search, info, clean |
| `library/src/builder.ts`, `scene.ts` | React-free build API and scene JSON runner |
| `library/src/node.ts` | Node entry point (`dist/node.js`), no React |
| `library/src/` | React components, three.js viewer, catalog, core writers |
| `library/docs/` | One page per op, mapped from the React components |
| `library/.design-sync/` | Optional Claude Design config, docs and preview cards |
| `library/src/generated/` | Block catalog, texture atlas and ArchitectureCraft models |
| `dumper/` | BlueprintDump client mod: `/blueprintdump` writes every block and texture |
| `tools/` | Schematica -> WorldEdit converter, schematic splitter, basement filler |
| `test/` | Round-trip tests for the schematic writer, microblocks, ArchitectureCraft |
| `examples/` | Closed reference set: `villa.json`, `arch-cottage.json`, a test hut |

### Another pack version

The catalog is GTNH 2.9.0-beta-3. For another version:

1. Build `dumper/` (`./gradlew build`) and drop the jar into that instance.
2. Run `/blueprintdump` in a world and unzip `blueprint-dump.zip`.
3. Run `node scripts/build-catalog.mjs <dump dir>` in `library/`.
4. For ArchitectureCraft, run `node scripts/build-architecture.mjs`, then
   `npm run build`.

## Tests

```bash
node library/test/agent-path.mjs   # code path vs JSON path, block validation
npm test                            # at the repo root: schematic round-trip,
                                    # microblocks, ArchitectureCraft, gradients
```

## Textures

The texture atlas and block data in `library/src/generated/` come from the
mods in GT New Horizons and belong to their authors under each mod's own
licence. They're included so the library renders blocks as they look in game.
This project isn't affiliated with the GTNH team or any mod author.

