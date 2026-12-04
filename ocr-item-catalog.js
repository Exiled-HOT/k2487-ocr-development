/* Catalog identities only. A catalog entry is not a trained image template. */
(function(root){
'use strict';
const items=[];
const add=(id,key,multiplier,label,category,evidence='candidate',note='')=>items.push(Object.freeze({id,key,multiplier,label,category,evidence,note}));
const pretty=n=>n===100000?'100K':n===10000?'10K':n===1000?'1K':String(n);
for(const key of ['Bread','Wood','Stone','Iron']){
 for(const n of [100,1000,10000,100000])for(const secured of [false,true]){
  const observed=(key==='Stone'&&[[100,false],[1000,false],[1000,true],[10000,true],[100000,false]].some(([a,b])=>n===a&&secured===b))||(key==='Iron'&&[[100,false],[1000,false],[1000,true],[10000,false],[10000,true],[100000,false]].some(([a,b])=>n===a&&secured===b));
  add(key.toLowerCase()+'-'+n+(secured?'-secured':'-ordinary'),key,n,pretty(n)+' '+key+(secured?' (Secured)':''),'Resource packs',observed?'observed-preview':'candidate','Identify from the actual item detail; only same denomination and security variant share an identity.');
 }
}
for(const key of ['General','Construction','Research','Training','Master']){
 for(const n of [1,5,15,30,60,180,480,1440]){
  const label=n===1440?'24h':n>=60?n/60+'h':n+'m';
  const documented=(key==='General'&&[5,60,180].includes(n))||(['Construction','Research','Training'].includes(key)&&[5,60].includes(n));
  add(key.toLowerCase()+'-'+n+'m',key,n,label+' '+key+' Speedup','Speedups',documented?'documented':'candidate','Train only after verifying item type and duration; units are minutes.');
 }
}
for(let i=0;i<6;i++){const secured=i>=3,lv=i%3+1;add('custom-'+(secured?'secured-':'')+'resource-chest-lv'+lv,'chest'+i,1,'Lv. '+lv+' Custom '+(secured?'Secured ':'')+'Resource Chest','Selectable resource chests','observed-detail','Count unopened guaranteed selectable chests. Do not count random or fixed-resource packs as these chests.')}
for(const [id,key,label,category] of [
 ['truegold','held','Truegold','Truegold and gear'],['forgehammer','hammers','Forgehammer','Truegold and gear'],['truegold-dust','dust','Truegold Dust','Truegold and gear'],['tempered-truegold','tempered','Tempered Truegold','Truegold and gear'],['mithril','mithril','Mithril','Truegold and gear'],
 ['rare-general-shard','rare','Rare General Hero Shard','Hero materials'],['epic-general-shard','epic','Epic General Hero Shard','Hero materials'],['mythic-general-shard','mythic','Mythic General Hero Shard','Hero materials'],
 ['common-taming-mark','common','Common Taming Mark','Pet materials'],['advanced-taming-mark','advanced','Advanced Taming Mark','Pet materials'],
 ['gold-total','gold','Gold (explicit total only)','Resources']
])add(id,key,1,label,category,key==='gold'?'candidate':'documented',key==='gold'?'Do not import gold pack counts as gold unless denomination is explicitly known.':'Verify original icon against item name before training.');
const dynamic=Object.freeze([
 {key:'widgets',category:'Hero materials',label:'Hero-specific widget',note:'Use a unique identity for each hero-specific widget; verify eligibility.'},
 {key:'emblems',category:'Master materials',label:'Non-general Master Emblem',note:'Distinct identity per Master. Exclude General Master Emblems.'},
 {key:'manuscripts',category:'Master materials',label:'Master manuscript',note:'Use exact item name and distinguish variants.'},
 {key:'rare',category:'Hero materials',label:'Rare hero-specific shard',note:'Use unique hero identity; verify scoring eligibility.'},
 {key:'epic',category:'Hero materials',label:'Epic hero-specific shard',note:'Use unique hero identity; verify scoring eligibility.'},
 {key:'mythic',category:'Hero materials',label:'Mythic hero-specific shard',note:'Use unique hero identity; verify scoring eligibility.'}
]);
const unsupported=Object.freeze(['Charm Guide','Charm Design','Artisan’s Vision','Satin','Gilded Threads','Pet Food','Growth Manual','Nutrient Potion','Promotion Medallion','Enhancement XP Part','Gems','Healing Speedup','Random resource chest','General Master Emblem']);
const api={version:1,items:Object.freeze(items),dynamic,unsupported};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.K2487ItemCatalog=api;
})(globalThis);
