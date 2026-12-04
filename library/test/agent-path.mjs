// Proves the React-free path works: Builder (code) and Scene JSON (data)
// produce identical schematics for the same build.
import { writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { Builder, runScene, validateScene } from "../dist/index.js";

const W = 9, H = 9, L = 9;
const MARBLE = "chisel:marble@0";
const STAIR = "minecraft:stone_brick_stairs@0";

function code() {
  const b = new Builder([W, H, L], { name: "Test Cottage" });
  b.fill([0, 0, 0], [W - 1, 0, L - 1], "minecraft:cobblestone@0");
  b.hollow([0, 1, 0], [W - 1, 3, L - 1], MARBLE, { noFloor: true, noCeiling: true });
  b.door([4, 1, L - 1], "minecraft:wooden_door@0", "north");
  b.set([2, 2, 0], "minecraft:glass_pane@0");
  b.torch([1, 1, 1], "floor");
  for (let k = 0; k * 2 < L - 1; k++) {
    b.stairs([0, 4 + k, k], STAIR, "south", { to: [W - 1, 4 + k, k] });
    b.stairs([0, 4 + k, L - 1 - k], STAIR, "north", { to: [W - 1, 4 + k, L - 1 - k] });
  }
  return b.build();
}

// The same build as data an agent could emit.
const scene = {
  format: "gtnh-blueprint/2",
  name: "Test Cottage",
  size: [W, H, L],
  ops: [
    { op: "fill", from: [0, 0, 0], to: [W - 1, 0, L - 1], block: "minecraft:cobblestone@0" },
    { op: "hollow", from: [0, 1, 0], to: [W - 1, 3, L - 1], block: MARBLE, noFloor: true, noCeiling: true },
    { op: "door", at: [4, 1, L - 1], block: "minecraft:wooden_door@0", facing: "north" },
    { op: "set", at: [2, 2, 0], block: "minecraft:glass_pane@0" },
    { op: "torch", at: [1, 1, 1], on: "floor" },
    ...[0, 1, 2, 3].flatMap(k => [
      { op: "stairs", from: [0, 4 + k, k], to: [W - 1, 4 + k, k], block: STAIR, facing: "south" },
      { op: "stairs", from: [0, 4 + k, L - 1 - k], to: [W - 1, 4 + k, L - 1 - k], block: STAIR, facing: "north" },
    ]),
  ],
};

const problems = validateScene(scene);
if (problems.length) { console.error("VALIDATE:", problems); process.exit(1); }

const g1 = code();
const { grid: g2, problems: p2 } = runScene(scene);
if (p2.length) { console.error("RUN:", p2); process.exit(1); }

const a = gzipSync(await g1.toSchematic());
const b = gzipSync(await g2.toSchematic());

console.log("builder blocks:", g1.count, "| scene blocks:", g2.count);
console.log("materials equal:", JSON.stringify(g1.materials()) === JSON.stringify(g2.materials()));
console.log("schematic bytes equal:", Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0, `(${a.length} bytes)`);

// Unknown block must be reported, not silently written.
const bad = validateScene({ ...scene, ops: [{ op: "set", at: [0, 0, 0], block: "chisel:not_a_block@0" }] });
console.log("unknown block caught:", bad.length > 0, "->", bad[0]?.message);

mkdirSync("out", { recursive: true });
writeFileSync("out/cottage.schematic", a);
console.log("wrote out/cottage.schematic");
