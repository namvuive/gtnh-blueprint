const fs=require("fs"),zlib=require("zlib");
(async()=>{
 const lib=await import("./dist/index.js");
 const {grid}=lib.runScene(JSON.parse(fs.readFileSync("../examples/villa.json","utf8")));
 const b=await grid.toSchematic();
 console.log("toSchematic returns",b.length,"bytes, first2:",Buffer.from(b).subarray(0,2).toString("hex"));
})().catch(e=>console.error(e));
