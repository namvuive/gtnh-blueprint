// Blueprint builder: a plain-JS/TS scene API with no React dependency, so any
// coding agent (DeepSeek Harness, opencode, Claude Code, Cursor...) can author
// a build by writing code instead of driving Claude Design.
//
// It does not re-implement the placement rules: it produces the same `Op[]`
// the React components emit and hands them to the same `buildGrid`, so
// block/stairs/slab/door/torch/ArchitectureCraft/microblock logic is shared
// with the components and cannot drift.
import {
  buildGrid, cellsFor, partFor, shapeCellFor,
  type Grid, type Op, type Vec3, type Facing, type PlaceOptions, type ShapeOptions,
} from "./model";

export type { Vec3, Facing, Grid, ShapeOptions };

/** A block reference: "name" or "name@meta". */
export type BlockRef = string;

export interface BuildOptions {
  /** Structure name, used for the .schematic file name. */
  name?: string;
}

/**
 * A build under construction. Coordinates are [x, y, z]: x west->east,
 * y up, z north->south; y = 0 is the bottom layer.
 *
 * Later calls overwrite earlier ones, so big shapes go first and details
 * (windows, doors, trim) after.
 */
export class Builder {
  readonly size: Vec3;
  readonly name: string;
  private ops: Op[] = [];
  /** Problems collected while authoring (unknown blocks/shapes, bad refs). */
  readonly problems: string[] = [];

  constructor(size: Vec3, opts: BuildOptions = {}) {
    this.size = size;
    this.name = opts.name ?? "blueprint";
  }

  private check({ 0: x, 1: y, 2: z }: Vec3) {
    const [w, h, l] = this.size;
    if (x < 0 || y < 0 || z < 0 || x >= w || y >= h || z >= l) {
      throw new RangeError(`[${x}, ${y}, ${z}] is outside the ${w}x${h}x${l} structure`);
    }
  }

  private note(problem: string | undefined) {
    if (problem) this.problems.push(problem);
  }

  /** One block. */
  set(at: Vec3, block: BlockRef, opts?: PlaceOptions): this {
    this.check(at);
    const { cells, problem } = cellsFor(block, opts);
    this.note(problem);
    cells.forEach((cell, i) => this.ops.push({ at: [at[0], at[1] + i, at[2]], cell }));
    return this;
  }

  /** Solid box, corners inclusive. */
  fill(from: Vec3, to: Vec3, block: BlockRef, opts?: PlaceOptions): this {
    for (const at of box(from, to)) this.set(at, block, opts);
    return this;
  }

  /** Clears a box back to air. */
  air(from: Vec3, to: Vec3 = from): this {
    for (const at of box(from, to)) this.set(at, "minecraft:air");
    return this;
  }

  /** The shell of a box: walls plus floor and ceiling unless turned off. */
  hollow(
    from: Vec3, to: Vec3, block: BlockRef,
    { noFloor, noCeiling, ...opts }: PlaceOptions & { noFloor?: boolean; noCeiling?: boolean } = {},
  ): this {
    const lo: Vec3 = [Math.min(from[0], to[0]), Math.min(from[1], to[1]), Math.min(from[2], to[2])];
    const hi: Vec3 = [Math.max(from[0], to[0]), Math.max(from[1], to[1]), Math.max(from[2], to[2])];
    for (const [x, y, z] of box(lo, hi)) {
      const wall = x === lo[0] || x === hi[0] || z === lo[2] || z === hi[2];
      const floor = y === lo[1] && !noFloor;
      const ceil = y === hi[1] && !noCeiling;
      if (wall || floor || ceil) this.set([x, y, z], block, opts);
    }
    return this;
  }

  /** Stairs, one or a straight run. `facing` is the side the tall back is on. */
  stairs(at: Vec3, block: BlockRef, facing: Facing, { to = at, upsideDown = false }: { to?: Vec3; upsideDown?: boolean } = {}): this {
    for (const p of box(at, to)) this.set(p, block, { facing, upsideDown });
    return this;
  }

  /** Half slabs; `top` puts them in the upper half. */
  slab(at: Vec3, block: BlockRef, { to = at, top = false }: { to?: Vec3; top?: boolean } = {}): this {
    for (const p of box(at, to)) this.set(p, block, { top });
    return this;
  }

  /** Logs and pillars. `axis` is the direction it runs. */
  pillar(at: Vec3, block: BlockRef, { to = at, axis = "y" }: { to?: Vec3; axis?: "x" | "y" | "z" } = {}): this {
    for (const p of box(at, to)) this.set(p, block, { axis });
    return this;
  }

  /** Two-tall door; `at` is the lower half, `facing` = direction you walk in. */
  door(at: Vec3, block: BlockRef, facing: Facing, { hingeRight = false }: { hingeRight?: boolean } = {}): this {
    return this.set(at, block, { facing, hingeRight });
  }

  /** Torch on the floor or on a wall ("north" = the wall is north of it). */
  torch(at: Vec3, on: "floor" | Facing = "floor", block: BlockRef = "minecraft:torch"): this {
    return this.set(at, block, { on });
  }

  /** A Forge Multipart microblock part. Several can share one block space. */
  part(at: Vec3, kind: "edge" | "corner", slot: number, size: number, block: BlockRef): this {
    this.check(at);
    const { part, problem } = partFor(block, kind, slot, size);
    this.note(problem);
    this.ops.push({ at, part });
    return this;
  }

  /** An ArchitectureCraft shape block, one or a run to `to`. */
  shape(at: Vec3, block: BlockRef, opts: ShapeOptions, to?: Vec3): this {
    for (const p of to ? box(at, to) : [at]) {
      this.check(p);
      const { cell, problem } = shapeCellFor(block, opts);
      this.note(problem);
      this.ops.push({ at: p, cell });
    }
    return this;
  }

  /** Resolve the recorded ops into a block grid. */
  build(): Grid {
    const g = buildGrid(this.size, this.ops);
    // Carry authoring problems (unknown blocks/shapes) into the grid's
    // problems so callers that only inspect the Grid still see them.
    for (const message of this.problems) g.problems.push({ message });
    return g;
  }

  /** The raw placement ops, for handing to a <Structure> or inspecting. */
  getOps(): readonly Op[] {
    return this.ops;
  }
}

/** Every [x, y, z] in a box, corners inclusive. */
export function* box(from: Vec3, to: Vec3): Generator<Vec3> {
  const [x0, x1] = [Math.min(from[0], to[0]), Math.max(from[0], to[0])];
  const [y0, y1] = [Math.min(from[1], to[1]), Math.max(from[1], to[1])];
  const [z0, z1] = [Math.min(from[2], to[2]), Math.max(from[2], to[2])];
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) yield [x, y, z];
}

/** Start a build. */
export function build(size: Vec3, opts?: BuildOptions): Builder {
  return new Builder(size, opts);
}

