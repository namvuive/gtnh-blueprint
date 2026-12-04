# scenes/ — one file per building

This is where **your** builds live. One file per structure, tracked in git:

```
scenes/marble-villa.json        a scene (data)
scenes/reactor-tower.mjs        a Builder script, when the build is procedural
```

The JSON scene is the usual choice. Use a `.mjs` script that imports
`Builder` from `../library/dist/node.js` only when the build needs loops
(windows every N blocks, a tower of floors, a parametric roof) — the two forms
produce identical schematics.

```bash
node library/bin/blueprint.mjs new marble-villa   # scaffolds scenes/marble-villa.json
node library/bin/blueprint.mjs validate scenes/marble-villa.json
node library/bin/blueprint.mjs build    scenes/marble-villa.json    # -> out/marble-villa.schematic
node library/bin/blueprint.mjs preview  scenes/marble-villa.json    # -> out/marble-villa.html
```

## What goes where

| Path | Who writes it | Tracked |
|---|---|---|
| `scenes/` | you / your agent — **the design source** | yes |
| `out/` | the CLI — schematics, preview pages, screenshots | no |
| `examples/` | the repo authors — reference only | yes |

Rules:

- **Never write into `examples/`.** Those files ship with the repo and are the
  reference for how a good build looks. Copy one into `scenes/` to start from it.
- **Never write into the repo root or `library/`.** A build output belongs in
  `out/`; the CLI already defaults there.
- Scratch scripts, one-off experiments and half-finished ideas go in `out/` too
  (it is ignored) — or just delete them. Do not leave them beside the scenes.

## Starting from an example

```bash
cp examples/arch-cottage.json scenes/my-cottage.json
# edit scenes/my-cottage.json, then build it
```

`examples/villa.json` (stairs roof, plain) and `examples/arch-cottage.json`
(ArchitectureCraft tiles, ridge, gable ends, window frame, microblock trim) are
the two worked references.