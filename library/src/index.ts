export { Structure, BlockIcon, type StructureProps } from "./Structure";
export {
  Block, Fill, Air, Hollow, Stairs, Slab, Pillar, Door, Torch, Strip, Corner, ArchShape, Gradient, GradientStrip,
  type BlockRef, type Edge, type CornerName, type StripProps, type CornerProps, type BlockProps, type FillProps, type HollowProps, type StairsProps,
  type SlabProps, type ArchShapeProps, type ShapeKey, type GradientProps, type GradientStripProps, type GradientMode, type PillarProps, type DoorProps, type TorchProps,
} from "./components";
export { Palette, type PaletteProps } from "./Palette";
export { BLOCKS, search, lookup, blockKey, type CatalogBlock, type Shape } from "./catalog";
export type { Vec3, Facing } from "./model";
export { gradientBlocks, type GradientPool } from "./gradient";

// Agent-facing surface: no React, usable from Node, opencode, DSH, scripts.
export { Builder, build, box, type BuildOptions, type Grid } from "./builder";
export {
  runScene, validateScene,
  type Scene, type SceneOp, type SceneProblem, type SceneResult, type ShapeOptions,
} from "./scene";
