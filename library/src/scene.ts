// JSON scene format ("gtnh-blueprint/2"): a build expressed as data instead of
// code, so an agent can write or edit a build without running JS.
//
// Scene files are executed by the same Builder used from code, so there is one
// implementation of the placement rules for both paths.
import { Builder, type BlockRef, type Vec3, type Facing } from "./builder";
import type { Grid, ShapeOptions } from "./model";
export type { ShapeOptions } from "./model";
import { lookup, blockKey, AIR } from "./catalog";
import { SHAPES, shapeByKey } from "./core/architecture.js";
import { gradientBlocks } from "./gradient";

export interface SceneOp {
  /** Which placement to perform. */
  op: "set" | "fill" | "air" | "hollow" | "stairs" | "slab" | "pillar" | "door" | "torch" | "shape" | "part" | "gradient";
  at?: Vec3;
  from?: Vec3;
  to?: Vec3;
  /** Material: "name" or "name@meta". */
  block?: BlockRef;
  facing?: Facing;
  upsideDown?: boolean;
  top?: boolean;
  axis?: "x" | "y" | "z";
  hingeRight?: boolean;
  /** Torch support. */
  on?: "floor" | Facing;
  /** Hollow: leave out the floor / ceiling layer. */
  noFloor?: boolean;
  noCeiling?: boolean;
  /** shape op: the ArchitectureCraft shape key, e.g. "roofTile". */
  shape?: string;
  /** shape op: second material (window glass, roof cladding). */
  secondary?: BlockRef;
  offsetX?: number;
  glow?: boolean;
  disconnected?: number;
  side?: number;
  turn?: number;
  /** part op: "edge" (strips) or "corner" (nooks). */
  kind?: "edge" | "corner";
  /** part op: Forge Multipart slot 0..11 (edge) or 0..7 (corner). */
  slot?: number;
  /** part op: thickness in eighths, 1, 2 or 4. */
  size?: number;
  /** gradient op: waypoint blocks, low to high along the axis, e.g. ["minecraft:stonebrick@0","chisel:marble@0"]. */
  blocks?: BlockRef[];
  /** gradient op: direction the colour changes along. Default "y" (bottom to top). */
  // (axis is shared with pillar above)
  /** gradient op: "opaque" (default), "glass" or "cubes". */
  gpool?: "opaque" | "glass" | "cubes";
  /** gradient op: allow busy/speckled textures. Default false. */
  busy?: boolean;
  /** gradient op: allow the same block twice. Default false (unique). */
  gunique?: boolean;
}

export interface Scene {
  format: "gtnh-blueprint/1" | "gtnh-blueprint/2";
  name?: string;
  /** [width, height, length]. Not needed for the flat "blocks" form. */
  size?: Vec3;
  ops?: SceneOp[];
  /** Compact form written by Grid.toBlueprint(): [x, y, z, name, meta]. */
  blocks?: [number, number, number, string, number][];
  /** Compact form: [x, y, z, [[id, material, shape], ...]]. */
  parts?: [number, number, number, [string, string, number][]][];
  /** Compact form: [x, y, z, tile entity]. */
  shapes?: [number, number, number, Record<string, unknown>][];
}

export interface SceneProblem {
  where: string;
  message: string;
}

export interface SceneResult {
  name: string;
  size: Vec3;
  grid: Grid;
  /** The placement ops, for rendering the same build in a <Structure>. */
  ops: readonly unknown[];
  problems: SceneProblem[];
}

const VEC = (v: unknown, where: string): Vec3 => {
  if (!Array.isArray(v) || v.length !== 3 || v.some(n => typeof n !== "number" || !Number.isInteger(n))) {
    throw new Error(`${where}: expected [x, y, z] integers, got ${JSON.stringify(v)}`);
  }
  return v as Vec3;
};

const FACE = new Set(["north", "south", "east", "west"]);

function checkRef(block: string | undefined, where: string, problems: SceneProblem[]) {
  if (!block) { problems.push({ where, message: "missing \"block\"" }); return; }
  const key = blockKey(block);
  if (key === AIR) return;
  if (!lookup(key)) problems.push({ where, message: `unknown block "${block}" (not in the 6,362-variant catalog)` });
}

/** Check a scene without building it: unknown blocks, shapes, bad coordinates. */
export function validateScene(scene: Scene): SceneProblem[] {
  const problems: SceneProblem[] = [];
  if (!scene || typeof scene !== "object") return [{ where: "scene", message: "not an object" }];

  const size = Array.isArray(scene.size) && scene.size.length === 3 ? scene.size : undefined;
  const outside = (v: Vec3 | undefined, where: string) => {
    if (!v || !size) return;
    const [x, y, z] = v;
    const [w, h, l] = size;
    if (x < 0 || y < 0 || z < 0 || x >= w || y >= h || z >= l) {
      problems.push({ where, message: `[${x}, ${y}, ${z}] is outside the ${w}x${h}x${l} structure` });
    }
  };

  if (scene.ops) {
    scene.size ?? undefined;
    scene.ops.forEach((o, i) => {
      const where = `ops[${i}]${o.op ? ` (${o.op})` : ""}`;
      if (!o.op) { problems.push({ where, message: "missing \"op\"" }); return; }
      // "air" needs no material; "torch" defaults to minecraft:torch;
      // "gradient" names its materials in "blocks".
      const blockOptional = o.op === "air" || (o.op === "torch" && !o.block) || o.op === "gradient";
      if (!blockOptional) checkRef(o.block, where, problems);
      if (o.op === "gradient" && !o.blocks?.length) {
        problems.push({ where, message: "gradient needs \"blocks\" (waypoint block references, low to high)" });
      }

      const boxes = ["fill", "air", "hollow", "stairs", "slab", "pillar", "shape", "gradient"].includes(o.op);
      if (boxes) {
        if (!o.from && !o.at) problems.push({ where, message: "needs \"from\" or \"at\"" });
        outside(o.from ?? o.at, where);
        if (o.to) outside(o.to, where);
      } else if (["set", "door", "torch", "part"].includes(o.op)) {
        if (!o.at) problems.push({ where, message: "needs \"at\"" });
        outside(o.at, where);
      }
      if (o.facing && !FACE.has(o.facing)) problems.push({ where, message: `bad facing "${o.facing}"` });
      if (o.op === "shape") {
        if (!o.shape) problems.push({ where, message: "missing \"shape\"" });
        else if (!shapeByKey(o.shape)) {
          problems.push({ where, message: `unknown shape "${o.shape}" (see ArchShape.md for the ${SHAPES.length} keys)` });
        }
        if (o.secondary) checkRef(o.secondary, where, problems);
      }
      if (o.op === "part") {
        if (o.kind !== "edge" && o.kind !== "corner") problems.push({ where, message: "part needs kind \"edge\" or \"corner\"" });
        const max = o.kind === "edge" ? 11 : 7;
        if (typeof o.slot !== "number" || o.slot < 0 || o.slot > max) {
          problems.push({ where, message: `part slot must be 0..${max} for ${o.kind ?? "edge"}` });
        }
        if (![1, 2, 4].includes(o.size as number)) problems.push({ where, message: "part size must be 1, 2 or 4" });
      }
    });
  }
  return problems;
}

/**
 * Execute a scene into a block grid. Throws on structural errors (missing size,
 * bad coordinates); unknown blocks and shapes come back in `problems` and are
 * rendered as magenta cubes, exactly like the React components.
 */
export function runScene(scene: Scene): SceneResult {
  const problems = validateScene(scene);

  // Compact form (written by Grid.toBlueprint): no size, infer from blocks.
  if (!scene.ops && scene.blocks) {
    const [w, h, l]: Vec3 = [
      Math.max(...scene.blocks.map(b => b[0])) + 1,
      Math.max(...scene.blocks.map(b => b[1])) + 1,
      Math.max(...scene.blocks.map(b => b[2])) + 1,
    ];
    const size: Vec3 = scene.size ?? [w, h, l];
    const b = new Builder(size, { name: scene.name });
    for (const [x, y, z, name, meta] of scene.blocks) b.set([x, y, z], meta ? `${name}@${meta}` : name);
    for (const [x, y, z, list] of scene.parts ?? []) {
      for (const [id, material, shape] of list) {
        b.part([x, y, z], id === "mcr_edge" ? "edge" : "corner", shape & 15, shape >> 4, material);
      }
    }
    return { name: scene.name ?? "blueprint", size, grid: b.build(), ops: b.getOps(), problems };
  }

  if (!scene.size) throw new Error('scene needs "size": [width, height, length]');
  const size = VEC(scene.size, "size");
  const b = new Builder(size, { name: scene.name });

  (scene.ops ?? []).forEach((o, i) => {
    const where = `ops[${i}]`;
    const block = o.block as string;
    const at = o.at ? VEC(o.at, where) : undefined;
    const from = o.from ? VEC(o.from, where) : at;
    const to = o.to ? VEC(o.to, where) : from;
    const opts = {
      facing: o.facing, upsideDown: o.upsideDown, top: o.top, axis: o.axis, hingeRight: o.hingeRight, on: o.on,
    };
    // Builder throws on out-of-bounds coordinates; a scene should report them
    // like any other problem (validateScene already lists them) instead of
    // aborting the whole build on the first bad op.
    try {
      switch (o.op) {
        case "set": b.set(at!, block, opts); break;
        case "fill": b.fill(from!, to!, block, opts); break;
        case "air": b.air(from!, to!); break;
        case "hollow": b.hollow(from!, to!, block, { ...opts, noFloor: o.noFloor, noCeiling: o.noCeiling }); break;
        case "stairs": b.stairs(from!, block, o.facing ?? "north", { to, upsideDown: o.upsideDown }); break;
        case "slab": b.slab(from!, block, { to, top: o.top }); break;
        case "pillar": b.pillar(from!, block, { to, axis: o.axis }); break;
        case "door": b.door(at!, block, o.facing ?? "north", { hingeRight: o.hingeRight }); break;
        case "torch": b.torch(at!, o.on ?? "floor", block); break;
        case "shape": {
          const shapeOpts: ShapeOptions = {
            shape: o.shape!, facing: o.facing, upsideDown: o.upsideDown, secondary: o.secondary,
            offsetX: o.offsetX, glow: o.glow, disconnected: o.disconnected, side: o.side, turn: o.turn,
          };
          b.shape(from!, block, shapeOpts, o.to ? to : undefined);
          break;
      }
      case "part":
        b.part(at!, o.kind!, o.slot!, o.size!, block);
        break;
      case "gradient": {
        if (!o.blocks?.length) { problems.push({ where, message: "gradient needs \"blocks\" (waypoints)" }); break; }
        const axis = o.axis ?? "y";
        const steps = (axis === "x" ? to![0] - from![0] : axis === "z" ? to![2] - from![2] : to![1] - from![1]) + 1;
        const { strip, problems: gp } = gradientBlocks(o.blocks, Math.max(1, steps), {
          pool: o.gpool ?? "opaque", busy: o.busy, unique: o.gunique ?? true,
        });
        for (const msg of gp) problems.push({ where, message: msg });
        for (let i = 0; i < steps; i++) {
          const ref = strip[Math.min(i, strip.length - 1)];
          if (!ref) continue;
          const p: Vec3 = axis === "x" ? [from![0] + i, from![1], from![2]]
            : axis === "z" ? [from![0], from![1], from![2] + i]
            : [from![0], from![1] + i, from![2]];
          // Slab across the whole perpendicular face of the box.
          const q: Vec3 = axis === "x" ? [p[0], to![1], to![2]]
            : axis === "z" ? [to![0], to![1], p[2]]
            : [to![0], p[1], to![2]];
          b.fill(p, q, ref);
        }
        break;
      }
      default:
        problems.push({ where, message: `unknown op "${(o as SceneOp).op}"` });
      }
    } catch (e) {
      // Out-of-bounds or malformed coordinates: report and keep going so the
      // rest of the scene still builds and the user sees every problem.
      problems.push({ where, message: String((e as Error)?.message ?? e) });
    }
  });

  const grid = b.build();
  // validateScene runs first and reports most faults with a precise op index.
  // The Builder reports some of the same faults in different words ("unknown
  // ArchitectureCraft shape" vs "unknown shape") and some validateScene cannot
  // see (e.g. a non-cube used as microblock material). Match on the quoted
  // identifiers so a fault already reported is not printed twice.
  const quoted = (s: string) => s.match(/"([^"]*)"/g) ?? [];
  for (const message of b.problems) {
    const names = quoted(message);
    const duplicate = names.length > 0
      && problems.some(p => names.every(n => p.message.includes(n)));
    if (!duplicate) problems.push({ where: "build", message });
  }
  const unique = new Map<string, SceneProblem>();
  for (const p of problems) if (!unique.has(p.message)) unique.set(p.message, p);
  return { name: scene.name ?? "blueprint", size, grid, ops: b.getOps(), problems: [...unique.values()] };
}




