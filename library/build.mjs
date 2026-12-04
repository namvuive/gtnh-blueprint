// Builds viewer.js: the standalone preview app (React + three + catalog),
// used by `blueprint preview` to write a self-contained HTML page.
import { build } from "esbuild";

const common = { bundle: true, jsx: "automatic", loader: { ".png": "dataurl" }, logLevel: "warning", target: "es2020" };

await build({
  ...common,
  entryPoints: ["src/index.ts"],
  format: "esm",
  outfile: "dist/index.js",
  external: ["react", "react-dom", "react/jsx-runtime"],
});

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

// The viewer bundle is inlined into the preview HTML, so it must be an IIFE
// with everything (React, three, atlas) included.
await build({ ...common, entryPoints: ["demo/viewer.tsx"], format: "iife", outfile: "demo/viewer.js" });

console.log("built dist/index.js, dist/node.js, demo/demo.js and demo/viewer.js");

