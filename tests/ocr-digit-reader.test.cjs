const A=require('node:assert/strict'),F=require('../ocr-digit-reader.js');
A.equal(F.templates.length,50);
for(const t of F.templates){A.equal(t.shape.length,320);A.equal(F.classify(t.shape,t.ratio),t.digit)}
A.equal(F.classify(new Uint8Array(320),1),null);
const p={w:200,h:200,data:new Uint8ClampedArray(200*200*4)};A.equal(F.read(p,{x:0,y:0,w:170,h:170}),null);
console.log('PASS: 50 font templates, blank rejection, and empty tile rejection');
