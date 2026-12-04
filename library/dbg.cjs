const fs=require("fs"),zlib=require("zlib");
const raw=fs.readFileSync("../out/villa.schematic");
console.log("file bytes:",raw.length,"first2:",raw[0].toString(16),raw[1].toString(16));
try{const g=zlib.gunzipSync(raw);console.log("gunzip ok:",g.length,"root type byte:",g[0]);}catch(e){console.log("gunzip fail",e.message)}
