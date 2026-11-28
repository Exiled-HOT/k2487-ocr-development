/* Isolated, calibrated screenshot recognition. Never writes inventory. */
(function(root){
'use strict';
const key='k2487-ocr-dev-calibration-v1', N=16, featureSize=N*N*3;
const R=typeof module!=='undefined'&&module.exports?require('./ocr-review.js'):root.K2487Review;
function parseQuantity(text){
 const s=String(text??'').trim().replace(/[\u00a0\u202f ]/g,'');
 // No character substitutions or ambiguous decimal grouping.
 const m=/^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d+))?([kmb])?$/i.exec(s);
 if(!m)return null;const [,whole,fraction='',suffix='']=m,p={k:3,m:6,b:9}[suffix.toLowerCase()]??0;
 if(fraction.replace(/0+$/,'').length>p)return null;
 const n=BigInt(whole.replaceAll(',',''))*10n**BigInt(p)+BigInt(fraction.slice(0,p).padEnd(p,'0')||'0');
 return n<=BigInt(Number.MAX_SAFE_INTEGER)?Number(n):null;
}
function validGrid(g){return !!g&&['x','y','w','h','split','aspect'].every(k=>Number.isFinite(g[k]))&&g.x>=0&&g.y>=0&&g.w>0&&g.h>0&&g.x+g.w<=1.000001&&g.y+g.h<=1.000001&&g.split>=.5&&g.split<=.9&&g.aspect>0&&Number.isInteger(g.cols)&&Number.isInteger(g.rows)&&g.cols>=1&&g.cols<=12&&g.rows>=1&&g.rows<=16&&g.cols*g.rows<=100}
function cells(g,width,height){
 if(!validGrid(g)||!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1)throw Error('Invalid grid calibration.');
 if(Math.abs(width/height/g.aspect-1)>.025)throw Error('Screenshot shape differs from calibration. Recalibrate for this device.');
 const out=[];
 for(let row=0;row<g.rows;row++)for(let col=0;col<g.cols;col++){
  const x=(g.x+g.w*col/g.cols)*width,y=(g.y+g.h*row/g.rows)*height,w=g.w/g.cols*width,h=g.h/g.rows*height;
  out.push({x,y,w,h,icon:{x:x+w*.12,y:y+h*.08,w:w*.76,h:h*(g.split-.12)},qty:{x:x+w*.03,y:y+h*g.split,w:w*.94,h:h*(1-g.split)}});
 }
 return out;
}
function descriptor(data){const out=[];for(let i=0;i<data.length;i+=4)out.push(data[i],data[i+1],data[i+2]);return out}
function distance(a,b){if(a?.length!==featureSize||b?.length!==featureSize)return Infinity;let d=0;for(let i=0;i<a.length;i++)d+=Math.abs(a[i]-b[i]);return d/(a.length*255)}
function matchIcon(features,catalog){
 // Best sample per item identity; repeated training examples do not compete with each other.
 const items=new Map();
 for(const entry of catalog){const d=distance(features,entry.features),prev=items.get(entry.id);if(!prev||d<prev.d)items.set(entry.id,{entry,d})}
 const sorted=[...items.values()].sort((a,b)=>a.d-b.d),best=sorted[0],second=sorted[1];
 if(!best||best.d>.085||second&&second.d-best.d<.022)return null;
 return best.entry;
}
function validEntry(e){return !!e&&typeof e.id==='string'&&e.id.length>0&&e.id.length<=80&&Object.hasOwn(R.limits,e.key)&&Number.isSafeInteger(e.multiplier)&&e.multiplier>0&&e.multiplier<=R.limits[e.key]&&Array.isArray(e.features)&&e.features.length===featureSize&&e.features.every(v=>Number.isInteger(v)&&v>=0&&v<=255)}
function validConfig(c){
 if(!c||!validGrid(c.grid)||!Array.isArray(c.catalog)||!c.catalog.length||c.catalog.length>160||!c.catalog.every(validEntry))return false;
 const known=new Map();for(const e of c.catalog){const tag=e.key+':'+e.multiplier;if(known.has(e.id)&&known.get(e.id)!==tag)return false;known.set(e.id,tag)}return true;
}
function aggregate(observations,unknown=0){
 const items=new Map(),blocked=new Set(),results=[];
 for(const o of observations){
  if(!o||!validEntry(o.item)) {unknown++;continue}
  if(!Number.isSafeInteger(o.count)||o.count<0||!Number.isFinite(o.confidence)||o.confidence<45||!R.valid(o.item.key,o.count*o.item.multiplier)){blocked.add(o.item.key);unknown++;continue}
  const prev=items.get(o.item.id);
  if(prev&&(prev.count!==o.count||prev.item.key!==o.item.key||prev.item.multiplier!==o.item.multiplier)){blocked.add(prev.item.key);blocked.add(o.item.key);unknown++;continue}
  if(!prev)items.set(o.item.id,o);
 }
 const totals=new Map();
 for(const o of items.values()){
  const k=o.item.key;if(blocked.has(k))continue;
  const n=(totals.get(k)??0)+o.count*o.item.multiplier;
  if(!R.valid(k,n)){blocked.add(k);unknown++;continue}totals.set(k,n)
 }
 // Every aggregate is a potentially partial total: require explicit confirmation.
 for(const [k,n] of totals)if(!blocked.has(k))results.push({key:k,quantity:n,confidence:.8});
 for(const k of blocked)results.push({key:'Conflict or unreadable: '+k,quantity:null,confidence:0});
 if(unknown)results.push({key:unknown+' unmatched or unreadable cells',quantity:null,confidence:0});
 return results;
}
function crop(image,rect,width,height){
 const c=document.createElement('canvas');c.width=width;c.height=height;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,rect.x,rect.y,rect.w,rect.h,0,0,width,height);return c;
}
function iconFeatures(image,cell){const c=crop(image,cell.icon,N,N);return descriptor(c.getContext('2d').getImageData(0,0,N,N).data)}
function quantityCrop(image,cell){
 // Upscale small labels and surround by a modest white margin.
 const r=cell.qty,h=64,w=Math.max(64,Math.min(512,Math.round(h*r.w/r.h))),src=crop(image,r,w,h),ctx=src.getContext('2d'),data=ctx.getImageData(0,0,w,h),hist=new Uint32Array(256);
 const d=data.data;for(let i=0;i<d.length;i+=4){const v=Math.round(.299*d[i]+.587*d[i+1]+.114*d[i+2]);hist[v]++;d[i]=d[i+1]=d[i+2]=v}
 let acc=0,median=0;for(;median<255;median++){acc+=hist[median];if(acc>=w*h/2)break}
 if(median<128)for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=255-d[i];
 ctx.putImageData(data,0,0);const out=document.createElement('canvas');out.width=w+20;out.height=h+20;const o=out.getContext('2d');o.fillStyle='white';o.fillRect(0,0,out.width,out.height);o.drawImage(src,10,10);return out;
}
async function decode(file){
 if(!file||file.size>20*1024*1024||!/^image\/(png|jpeg|webp)$/.test(file.type))throw Error('Unsupported screenshot.');
 let im;if(typeof createImageBitmap==='function'){im=await createImageBitmap(file);if(im.width*im.height>32000000){im.close();throw Error('Image too large.')}return im}
 const url=URL.createObjectURL(file);try{im=new Image();im.src=url;await im.decode();if(im.naturalWidth*im.naturalHeight>32000000)throw Error('Image too large.');return im}finally{URL.revokeObjectURL(url)}
}
function loadConfig(){let c;try{c=JSON.parse(localStorage.getItem(key)||'null')}catch{}return validConfig(c)?c:null}
function saveConfig(c){if(!validConfig(c))throw Error('Calibrate grid and add at least one valid item first.');localStorage.setItem(key,JSON.stringify(c))}
let running=false;
async function scanBatch(images,{onProgress=()=>{}}={}){
 if(running)throw Error('Recognition already running.');
 const cfg=loadConfig();if(!cfg)throw Error('Open Calibrate backup scanner and train the grid and icon catalog first.');
 if(!root.Tesseract?.createWorker)throw Error('Local OCR files are missing. Follow BACKUP-OCR.md to install them.');
 if(!Array.isArray(images)||!images.length||images.length>8)throw Error('Select up to eight screenshots.');
 running=true;let worker;
 const observations=[];let unknown=0;
 const absolute=p=>new URL(p,location.href).href;
 try{
  worker=await root.Tesseract.createWorker('eng',1,{workerPath:absolute('./node_modules/tesseract.js/dist/worker.min.js'),corePath:absolute('./node_modules/tesseract.js-core/'),langPath:absolute('./node_modules/@tesseract.js-data/eng/4.0.0_best_int/'),workerBlobURL:false,gzip:true});
  await worker.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'0123456789.,KkMmBb',user_defined_dpi:'300'});
  for(let i=0;i<images.length;i++){
   const image=await decode(images[i].file);
   try{
    for(const cell of cells(cfg.grid,image.width||image.naturalWidth,image.height||image.naturalHeight)){
     const item=matchIcon(iconFeatures(image,cell),cfg.catalog);if(!item){unknown++;continue}
     const canvas=quantityCrop(image,cell),result=await worker.recognize(canvas);
     observations.push({item,count:parseQuantity(result.data.text),confidence:result.data.confidence});
    }
   }finally{image.close?.()}
   onProgress(i+1,images.length);
  }
  return aggregate(observations,unknown);
 }finally{try{await worker?.terminate()}finally{running=false}}
}
const api={key,parseQuantity,validGrid,cells,descriptor,distance,matchIcon,validConfig,aggregate,iconFeatures,quantityCrop,decode,loadConfig,saveConfig,scanBatch};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.K2487Recognition=api;
})(globalThis);
