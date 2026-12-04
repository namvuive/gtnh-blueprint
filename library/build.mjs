// Bundles the library to dist/ (ESM, React external) and a standalone demo,
// plus dist/node.js: the same API for agents/tools, with no React and no
// texture atlas (the atlas is only needed to draw, not to write schematics).
import { build } from "esbuild";

const common = { bundle: true, jsx: "automatic", loader: { ".png": "dataurl" }, logLevel: "warning", target: "es2020" };

await build({
  ...common,
  entryPoints: ["src/index.ts"],
  format: "esm",
  outfile: "dist/index.js",
  external: ["react", "react-dom", "react/jsx-runtime"],
});

// Agent/tool entry: platform node, PNG import stubbed to a tiny placeholder so
// the bundle stays ~catalog-sized instead of inlining a 3.2 MB atlas.
await build({
  ...common,
  entryPoints: ["src/node.ts"],
  format: "esm",
  platform: "node",
  outfile: "dist/node.js",
  loader: { ".png": "text" },
  banner: { js: "// Agent/tool entry: no React. See src/node.ts." },
});

await build({ ...common, entryPoints: ["demo/demo.tsx"], format: "iife", outfile: "demo/demo.js" });

console.log("built dist/index.js, dist/node.js and demo/demo.js");
