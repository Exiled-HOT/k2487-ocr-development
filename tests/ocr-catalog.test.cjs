const A=require('node:assert/strict'),C=require('../ocr-item-catalog.js'),R=require('../ocr-review.js');
A.equal(new Set(C.items.map(x=>x.id)).size,C.items.length);
for(const x of C.items){A.ok(Object.hasOwn(R.limits,x.key));A.ok(R.valid(x.key,x.multiplier));A.ok(x.multiplier>0);A.ok(['candidate','documented','observed-preview','observed-detail'].includes(x.evidence));A.equal('features' in x,false)}
A.equal(C.items.find(x=>x.id==='stone-1000-secured').multiplier,1000);
A.equal(C.items.find(x=>x.id==='research-60m').multiplier,60);
A.equal(C.items.find(x=>x.id==='custom-secured-resource-chest-lv3').key,'chest5');
A.equal(C.items.find(x=>x.id==='forgehammer').key,'hammers');
A.ok(C.unsupported.includes('Healing Speedup'));
console.log('PASS: '+C.items.length+' unique catalog identities, exact denomination mappings, allowed fields, unsupported item exclusions, no fabricated image templates');
