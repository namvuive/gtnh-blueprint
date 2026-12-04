# scenes/ — one file per building

This is where **your** builds live. One file per structure:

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

| Path | Who writes it | In git |
|---|---|---|
| `scenes/` | you / your agent — **the design source** | **no**, ignored (only this README ships) |
| `out/` | the CLI — schematics, preview pages, screenshots | no |
| `examples/` | the repo authors — reference only | yes |

Rules:

- **Never write into `examples/`.** Those files ship with the repo and are the
  reference for how a good build looks. Copy one into `scenes/` to start from it.
- **Never write into the repo root or `library/`.** A build output belongs in
  `out/`; the CLI already defaults there.
- Scratch scripts, one-off experiments and half-finished ideas go in `out/` too
  (it is ignored) — or just delete them. Do not leave them beside the scenes.
- **Do not commit your scenes.** Everything under `scenes/` except this README
  is gitignored on purpose: a building is your work, not repo content. To
  publish one deliberately, name it explicitly:
  `git add -f scenes/marble-villa.json`.

## The catch: local means no history

Because `scenes/` is not in git, your builds have **no version history and no
offline backup**. If the folder is lost or you overwrite a file, the earlier
version is gone — `out/` does not keep it either.

Two ways to keep a safety net:

- Publish a finished design on purpose (`git add -f scenes/<name>.json`), so at
  least the released version is in the fork.
- Or keep a private copy of the folder somewhere outside git.

## Starting from an example

```bash
cp examples/arch-cottage.json scenes/my-cottage.json
# edit scenes/my-cottage.json, then build it
```

`examples/villa.json` (stairs roof, plain) and `examples/arch-cottage.json`
(ArchitectureCraft tiles, ridge, gable ends, window frame, microblock trim) are
the two worked references.