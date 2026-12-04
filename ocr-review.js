/* Browser-only review contract. Engine returns aggregate field totals, not raw OCR cells. */
(function(root){
'use strict';
const speed=['General','Construction','Research','Training'], resources=['Bread','Wood','Stone','Iron'], privateKeys=['dust','tempered','Master','common','advanced','rare','epic','mythic','widgets','mithril','emblems','manuscripts'];
const limits=Object.freeze(Object.fromEntries([...['held','hammers'].map(k=>[k,1000000]),...speed.map(k=>[k,10001*1440]),...resources.concat('gold').map(k=>[k,1000000000000000]),...Array.from({length:6},(_,i)=>['chest'+i,100000000]),...privateKeys.map(k=>[k,1000000000])]));
const valid=(k,n)=>Object.hasOwn(limits,k)&&Number.isSafeInteger(n)&&n>=0&&n<=limits[k];
function profileId(profile){return JSON.stringify([String(profile?.member??'').trim().replace(/\s+/g,' ').toLowerCase(),String(profile?.alliance??'').trim().toUpperCase()])}
function consolidate(candidates){
 const grouped=new Map(),unknown=[];
 for(const c of candidates){
  if(!c||(!valid(c.key,c.quantity)&&!(Object.hasOwn(limits,c.key)&&c.incomplete===true))){unknown.push(String(c?.key??'Unknown item').slice(0,80));continue}
  const group=grouped.get(c.key)??[];group.push(c);grouped.set(c.key,group)
 }
 const rows=[];
 for(const [key,group] of grouped){
  const quantities=[...new Set(group.filter(c=>valid(key,c.quantity)).map(c=>c.quantity))],incomplete=group.some(c=>c.incomplete===true)||quantities.length>1;
  const uncertain=incomplete||group.some(c=>c.needsFullTotal===true||!Number.isFinite(c.confidence)||c.confidence<0.95||c.confidence>1)||quantities[0]===0;
  rows.push({key,quantity:!incomplete&&quantities.length===1?quantities[0]:null,confirmed:!uncertain,incomplete,reason:incomplete?'Enter complete total or skip':group.find(c=>c.reason)?.reason?.slice(0,120)??(uncertain?'Confirm complete total':'Review'),alternatives:quantities});
 }
 return {rows,unknown};
}
function apply(raw,id,values){
 if(!raw||profileId(raw.profile)!==id||!Object.hasOwn(raw.backpacks??{},id))throw Error('Active Backpack changed. Reopen import.');
 const entries=Object.entries(values);if(!entries.length)throw Error('No reviewed items.');
 for(const [k,n] of entries)if(!valid(k,n))throw Error('Invalid quantity for '+k);
 const next=JSON.parse(JSON.stringify(raw)),b=next.backpacks[id];
 for(const [k,n] of entries){
  if(k==='held'||k==='hammers')b[k]=n;
  else if(k==='gold')(next.extraGold??={})[id]=n;
  else if(speed.includes(k))(b.speedups??={})[k]=n/60;
  else if(resources.includes(k))((b.upgrade??={}).resources??={})[k]=n;
  else if(/^chest[0-5]$/.test(k)){const c=(b.upgrade??={}).chests??=Array(6).fill(0);c[Number(k.slice(5))]=n}
  else (b.hogInventory??={})[k]=n;
 }
 return next;
}
const api={limits,valid,profileId,consolidate,apply};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.K2487Review=api;
})(globalThis);
