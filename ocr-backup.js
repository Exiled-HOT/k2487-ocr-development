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

// Tile-mask-v1: real screenshot training data; preserve shield/subtype and denomination,
// mask notification and quantity. Detect complete four-column tiles, never partial rows.
function autoTilesPixels(data,w,h){
 if(w<200||h<200||data.length!==w*h*4)return [];
 const median=arr=>{arr.sort((a,b)=>a-b);return arr[Math.floor(arr.length/2)]},bg=[];
 for(let k=0;k<3;k++){const a=[];for(let y=Math.floor(h*.30);y<h;y+=4)for(let x=Math.floor(w*.26);x<Math.floor(w*.27);x+=2)a.push(data[(y*w+x)*4+k]);if(!a.length)return [];bg.push(median(a))}
 // Source layout has beige gutters. Reject unrelated screenshot backgrounds.
 if(!(bg[0]>160&&bg[1]>130&&bg[2]>100&&bg[0]>bg[1]&&bg[1]>bg[2]))return [];
 const mask=new Uint8Array(w*h);
 for(let i=0;i<mask.length;i++)mask[i]=Math.max(...bg.map((v,k)=>Math.abs(v-data[i*4+k])))>24?1:0;
 const avg=(y,a,b)=>{a=Math.max(0,a);b=Math.min(w,b);let n=0;for(let x=a;x<b;x++)n+=mask[y*w+x];return b>a?n/(b-a):1};
 const out=[];
 for(const c of [.146,.388,.63,.872]){
  const x=Math.floor(c*w),q=Math.floor(.045*w),q2=Math.floor(.104*w),q3=Math.floor(.119*w);
  for(const gutter of [false,true]){
   let begin=-1,last=-1;const gap=Math.max(3,Math.round((gutter?12:7)*w/880));
   function finish(){if(begin<0)return;const ht=last+1-begin;if(begin>=.075*h&&ht>.16*w&&ht<.23*w){
    const a=Math.floor(begin+ht*.25),b=Math.floor(begin+ht*.75),col=p=>{let n=0;for(let y=a;y<b;y++)n+=mask[y*w+p];return n>(b-a)*.5};
    if(col(x)){let l=x,rr=x;while(l>0&&col(l-1))l--;while(rr<w-1&&col(rr+1))rr++;const wd=rr+1-l;
     if(wd>.16*w&&wd<.23*w&&!out.some(t=>Math.abs(t.x-l)<.012*w&&Math.abs(t.y-begin)<.012*w))out.push({x:l,y:begin,w:wd,h:ht,qty:{x:l+wd*.34,y:begin+ht*.73,w:wd*.64,h:ht*.25}});
    }}begin=-1;last=-1;
   }
   for(let y=0;y<h;y++){const good=avg(y,x-q,x+q)>.55&&(!gutter||avg(y,x-q3,x-q2)<.45&&avg(y,x+q2,x+q3)<.45);
    if(good){if(last>=0&&y-last>gap)finish();if(begin<0)begin=y;last=y}else if(last>=0&&y-last>gap)finish()
   }finish()
  }
 }
 return out.sort((a,b)=>a.y-b.y||a.x-b.x);
}
function imagePixels(image){const w=image.width||image.naturalWidth,h=image.height||image.naturalHeight,c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);return {data:ctx.getImageData(0,0,w,h).data,w,h}}
function autoTiles(image){const p=imagePixels(image);return autoTilesPixels(p.data,p.w,p.h)}
function tileFeaturesPixels(p,box){const out=[];for(let j=0;j<16;j++)for(let i=0;i<16;i++){const u=(i+.5)/16,v=(j+.5)/16;if(v>.75&&u>.36||v<.18&&u>.80){out.push(128,128,128);continue}const x=Math.min(p.w-1,Math.floor(box.x+u*box.w)),y=Math.min(p.h-1,Math.floor(box.y+v*box.h)),k=(y*p.w+x)*4;out.push(p.data[k],p.data[k+1],p.data[k+2])}return out}
function tileFeatures(image,box){return tileFeaturesPixels(imagePixels(image),box)}

function matchIcon(features,catalog,descriptor='legacy'){
 // Best sample per item identity; repeated training examples do not compete with each other.
 const items=new Map();
 for(const entry of catalog){const d=distance(features,entry.features),prev=items.get(entry.id);if(!prev||d<prev.d)items.set(entry.id,{entry,d})}
 const sorted=[...items.values()].sort((a,b)=>a.d-b.d),best=sorted[0],second=sorted[1];
 const threshold=descriptor==='tile-mask-v1'?.04:.085,margin=descriptor==='tile-mask-v1'?.012:.022;
 if(!best||best.d>threshold||second&&second.d-best.d<margin)return null;
 return best.entry;
}
function validEntry(e){return !!e&&typeof e.id==='string'&&e.id.length>0&&e.id.length<=80&&Object.hasOwn(R.limits,e.key)&&Number.isSafeInteger(e.multiplier)&&e.multiplier>0&&e.multiplier<=R.limits[e.key]&&Array.isArray(e.features)&&e.features.length===featureSize&&e.features.every(v=>Number.isInteger(v)&&v>=0&&v<=255)}
function validConfig(c){
 if(!c||!['legacy','tile-mask-v1'].includes(c.descriptor??'legacy')||!validGrid(c.grid)||!Array.isArray(c.catalog)||!c.catalog.length||c.catalog.length>160||!c.catalog.every(validEntry))return false;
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

// Two independent preprocessing variants. White outlined digits on the
// colored item tiles are more legible as black glyphs on white.
function whiteQuantityCrop(image,box,variant=0){
 const ty=variant?.70:.73,th=variant?.27:.24,threshold=variant?225:210;
 const x=Math.round(box.x+box.w*.28),y=Math.round(box.y+box.h*ty),r=Math.round(box.x+box.w*.98),b=Math.round(box.y+box.h*(ty+th));
 const w=Math.max(1,r-x),h=Math.max(1,b-y),src=crop(image,{x,y,w,h},w,h),ctx=src.getContext('2d'),data=ctx.getImageData(0,0,w,h),d=data.data;
 for(let i=0;i<d.length;i+=4){const min=Math.min(d[i],d[i+1],d[i+2]),max=Math.max(d[i],d[i+1],d[i+2]);const v=min>=threshold&&max-min<45?0:255;d[i]=d[i+1]=d[i+2]=v;d[i+3]=255}
 ctx.putImageData(data,0,0);
 const out=document.createElement('canvas');out.width=w*3+24;out.height=h*3+24;const o=out.getContext('2d');o.fillStyle='white';o.fillRect(0,0,out.width,out.height);o.imageSmoothingEnabled=false;o.drawImage(src,12,12,w*3,h*3);return out;
}
function readInteger(text){
 const s=String(text??'').trim().replace(/[\u00a0\u202f ]/g,'');
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s))return null;
 const n=Number(s.replaceAll(',',''));return Number.isSafeInteger(n)?n:null;
}
function quantityConsensus(a,b){
 const x=readInteger(a?.text),y=readInteger(b?.text),confidence=Math.max(Number(a?.confidence),Number(b?.confidence));
 if(x===null||x!==y||!Number.isFinite(confidence)||confidence<45)return {count:null,confidence:0};
 return {count:x,confidence};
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
    const automatic=cfg.descriptor==='tile-mask-v1',pixels=automatic?imagePixels(image):null,regions=automatic?autoTilesPixels(pixels.data,pixels.w,pixels.h):cells(cfg.grid,image.width||image.naturalWidth,image.height||image.naturalHeight);
    if(!regions.length){unknown++;continue}
    for(const cell of regions){
     const item=matchIcon(automatic?tileFeaturesPixels(pixels,cell):iconFeatures(image,cell),cfg.catalog,cfg.descriptor);if(!item){unknown++;continue}
     if(automatic){
      const a=await worker.recognize(whiteQuantityCrop(image,cell,0)),b=await worker.recognize(whiteQuantityCrop(image,cell,1));
      observations.push({item,...quantityConsensus(a.data,b.data)});
     }else{
      const result=await worker.recognize(quantityCrop(image,cell));observations.push({item,count:parseQuantity(result.data.text),confidence:result.data.confidence});
     }
    }
   }finally{image.close?.()}
   onProgress(i+1,images.length);
  }
  return aggregate(observations,unknown);
 }finally{try{await worker?.terminate()}finally{running=false}}
}
const api={key,readInteger,quantityConsensus,whiteQuantityCrop,autoTilesPixels,autoTiles,tileFeaturesPixels,tileFeatures,parseQuantity,validGrid,cells,descriptor,distance,matchIcon,validConfig,aggregate,iconFeatures,quantityCrop,decode,loadConfig,saveConfig,scanBatch};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.K2487Recognition=api;
})(globalThis);
