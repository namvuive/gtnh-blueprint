const t0=Date.now();
const lib=await import("./dist/node.js");
console.log("loaded in", Date.now()-t0, "ms");
console.log("exports:", Object.keys(lib).sort().join(",").slice(0,200));
const r=lib.runScene({format:"gtnh-blueprint/2",name:"t",size:[3,3,3],ops:[{op:"fill",from:[0,0,0],to:[2,0,2],block:"chisel:marble@0"}]});
console.log("blocks:",r.grid.count,"problems:",r.problems.length);
