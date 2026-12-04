# Component and op reference

These pages describe each placement in the library. They are written from the
React components (`<Fill>`, `<Stairs>`, ...), but every one has a direct JSON
equivalent, so they apply to `blueprint` scene files too:

| React component | JSON `op` |
|---|---|
| `<Block>` | `set` |
| `<Fill>` | `fill` |
| `<Air>` | `air` |
| `<Hollow>` | `hollow` |
| `<Stairs>` | `stairs` |
| `<Slab>` | `slab` |
| `<Pillar>` | `pillar` |
| `<Door>` | `door` |
| `<Torch>` | `torch` |
| `<ArchShape>` | `shape` |
| `<Strip>`, `<Corner>` | `part` |
| `<Gradient>` | `gradient` |
| `<GradientStrip>` | (code only - no JSON op) |
| `<Structure>` | the scene itself (`size`, `name`, `ops`) |

Props map to fields one to one: `block` → `block`, `at` → `at`, `from`/`to` →
`from`/`to`, `facing` → `facing`, `upsideDown` → `upsideDown`, `top` → `top`,
`axis` → `axis`, `on` → `on`, `secondary` → `secondary`, `offsetX` → `offsetX`.

Where a page shows JSX, read it as the equivalent of the JSON op. The
`<Structure>`-only props (`viewHeight`, `hideMaterials`, `showGrid`, `ops`) have
no JSON form; they belong to the viewer.

For gradients use the `gradient` op; `<GradientStrip>` (the swatch strip) has no
JSON form and is only for showing the palette in a page.

Start with `../../AGENTS.md` for the op list, coordinates and recipes.

**Read only the page you need.** Each is 250-1,300 tokens; loading all 18 costs
~5,000 for reference you will not use. `ArchShape.md` (~1,300) is the big one -
open it only when the build actually uses ArchitectureCraft shapes.
