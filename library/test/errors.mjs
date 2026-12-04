// Guards the error-reporting contract. These were real bugs: the Builder
// silently swallowed unknown blocks/shapes, and an out-of-bounds op threw out
// of runScene instead of being reported. Both meant a broken block name could
// reach the .schematic with no warning.
import { Builder, runScene } from "../dist/node.js";

let failed = 0;
function check(name, ok, detail = "") {
  if (ok) console.log(`OK   ${name}`);
  else { console.log(`FAIL ${name}${detail ? ` — ${detail}` : ""}`); failed++; }
}

// 1. Builder must report unknown blocks, like the JSON path does.
{
  const b = new Builder([4, 4, 4], { name: "t" });
  b.set([0, 0, 0], "chisel:definitely_not_real@0");
  const g = b.build();
  check("builder reports unknown block", g.problems.length === 1, JSON.stringify(g.problems));
}

// 2. Builder must report unknown ArchitectureCraft shapes.
{
  const b = new Builder([4, 4, 4], { name: "t" });
  b.shape([0, 0, 0], "minecraft:stonebrick@0", { shape: "notARealShape" });
  check("builder reports unknown shape", b.build().problems.length === 1);
}

// 3. Builder must report an unknown microblock material.
{
  const b = new Builder([4, 4, 4], { name: "t" });
  b.part([0, 0, 0], "edge", 0, 1, "chisel:definitely_not_real@0");
  check("builder reports unknown part material", b.build().problems.length === 1);
}

// 4. A microblock cut from a non-cube must be reported (validateScene cannot
//    see this one; only the Builder knows the block's shape).
{
  const r = runScene({ size: [3, 3, 3], ops: [
    { op: "part", at: [0, 0, 0], kind: "edge", slot: 0, size: 1, block: "minecraft:glass_pane@0" },
  ] });
  check("non-cube microblock reported", r.problems.some(p => /microblocks are cut from full blocks/.test(p.message)));
}

// 5. Out-of-bounds must be reported, not thrown, and must not stop the build.
{
  let threw = false, r;
  try {
    r = runScene({ size: [3, 3, 3], ops: [
      { op: "set", at: [-1, 0, 0], block: "minecraft:stonebrick@0" },
      { op: "set", at: [1, 1, 1], block: "minecraft:stonebrick@0" },
    ] });
  } catch { threw = true; }
  check("out-of-bounds does not throw", !threw);
  check("out-of-bounds is reported", !!r && r.problems.length > 0);
  check("valid op after a bad one still applies", !!r && r.grid.count === 1, r && String(r.grid.count));
}

// 6. A clean scene reports nothing.
{
  const r = runScene({ size: [4, 4, 4], ops: [
    { op: "fill", from: [0, 0, 0], to: [3, 0, 3], block: "minecraft:cobblestone@0" },
    { op: "door", at: [1, 1, 3], block: "minecraft:wooden_door@0", facing: "north" },
  ] });
  check("clean scene has no problems", r.problems.length === 0, JSON.stringify(r.problems));
}

// 7. No duplicate messages when both validateScene and the Builder see a fault.
{
  const r = runScene({ size: [4, 4, 4], ops: [
    { op: "set", at: [0, 0, 0], block: "chisel:nope@0" },
    { op: "shape", at: [1, 0, 0], block: "minecraft:stonebrick@0", shape: "notAshape" },
  ] });
  const msgs = r.problems.map(p => p.message);
  check("no duplicate problem messages", new Set(msgs).size === msgs.length, JSON.stringify(msgs));
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
