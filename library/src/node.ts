// Node/agent entry point: the build API without React.
//
// `gtnh-blueprint` (dist/index.js) is the React component library and imports
// react/three. Agents that only need to *make* a schematic should import this
// file instead, which pulls in nothing but the catalog and the core writers.
export { Builder, build, box, type BuildOptions, type Grid } from "./builder";
export {
  runScene, validateScene,
  type Scene, type SceneOp, type SceneProblem, type SceneResult, type ShapeOptions,
} from "./scene";
export { BLOCKS, search, lookup, blockKey, AIR, type CatalogBlock, type Shape } from "./catalog";
export type { Vec3, Facing } from "./model";
export { gradientBlocks, type GradientPool } from "./gradient";

// Low-level writers, for tools that build schematics by hand.
export { Structure as SchematicWriter } from "./core/schematic.js";
export { stairs, pillar, slab, door, torch, STONE_SLAB } from "./core/blocks.js";
export { edgeSlot, cornerSlot, edgeBox, cornerBox, materialName, part } from "./core/microblocks.js";
export { SHAPES, shapeByKey, shapeById, orientShape } from "./core/architecture.js";
