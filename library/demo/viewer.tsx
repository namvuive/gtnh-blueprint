// Standalone viewer: shows a scene JSON in the real <Structure> viewer (layer
// slider, material list, Export buttons). This replaces the Claude Design
// preview page — no account, no upload, no design system.
import { createRoot } from "react-dom/client";
import { useMemo } from "react";
import { Structure } from "../src/index";
import { runScene, type Scene, type SceneProblem } from "../src/scene";
import type { Op } from "../src/model";

declare global {
  interface Window {
    /** Injected by `blueprint preview`. */
    __BLUEPRINT__?: Scene;
    /** Problems found while validating the scene, if any. */
    __PROBLEMS__?: SceneProblem[];
  }
}

const NOTE = { color: "#8b93a1", fontSize: 13, margin: "0 0 12px" } as const;
const BAD = { ...NOTE, color: "#f3c46b" } as const;

function App() {
  const scene = window.__BLUEPRINT__;
  const problems = window.__PROBLEMS__ ?? [];

  const result = useMemo(() => {
    if (!scene) return null;
    try { return runScene(scene); } catch { return null; }
  }, [scene]);

  if (!scene) {
    return (
      <div style={wrap}>
        <p style={BAD}>
          No blueprint embedded. Generate this page with{" "}
          <code>blueprint preview scene.json</code>.
        </p>
      </div>
    );
  }

  if (!result) {
    return (
      <div style={wrap}>
        <p style={BAD}>This scene could not be built. Run <code>blueprint validate</code> for details.</p>
      </div>
    );
  }

  return (
    <div style={wrap}>
      {problems.length > 0 && (
        <div style={warnBox}>
          <strong>{problems.length} problem(s)</strong> — blocks below render as magenta.
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            {problems.slice(0, 8).map((p, i) => (
              <li key={i}>{p.where}: {p.message}</li>
            ))}
          </ul>
        </div>
      )}
      <Structure
        name={result.name}
        size={result.size}
        showGrid
        viewHeight={560}
        ops={result.ops as Op[]}
      />
      <p style={NOTE}>
        Same viewer and export path as the React components. Export .schematic → put the file in{" "}
        <code>.minecraft/schematics/</code> and load it in Schematica.
      </p>
    </div>
  );
}

const wrap = {
  background: "#0d0f13", minHeight: "100vh", padding: 20,
  fontFamily: "ui-sans-serif, system-ui, sans-serif",
} as const;

const warnBox = {
  background: "#241f12", color: "#e8d9a8", borderLeft: "3px solid #e0b341",
  padding: "10px 12px", marginBottom: 14, fontSize: 13, borderRadius: 4,
} as const;

createRoot(document.getElementById("root")!).render(<App />);
