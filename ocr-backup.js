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

function recoverTiles(p){
 const {data,w,h}=p,bs=autoTilesPixels(data,w,h);if(!bs.length)return bs;
 const median=a=>{const b=[...a].sort((x,y)=>x-y),i=Math.floor(b.length/2);return b.length%2?b[i]:(b[i-1]+b[i])/2},groups=[];
 for(const b of bs){let g=groups.find(g=>Math.abs(median(g.map(t=>t.y))-b.y)<.025*w);if(!g){g=[];groups.push(g)}g.push(b)}
 const ys=groups.map(g=>Math.round(median(g.map(t=>t.y)))),sz=Math.round(median(bs.map(t=>t.w))),ht=Math.round(median(bs.map(t=>t.h))),steps=ys.slice(1).map((v,i)=>v-ys[i]).filter(d=>d>.20*w&&d<.26*w),step=steps.length?median(steps):0;
 if(step)for(let i=1;i<ys.length;i++){const d=ys[i]-ys[i-1];if(d>1.85*step&&d<2.15*step)groups.push([{x:0,y:Math.round((ys[i]+ys[i-1])/2),w:sz,h:ht}])}
 const bg=[];for(let k=0;k<3;k++){const a=[];for(let y=Math.floor(h*.30);y<h;y+=4)for(let x=Math.floor(w*.26);x<Math.floor(w*.27);x+=2)a.push(data[(y*w+x)*4+k]);bg.push(median(a))}
 const occupied=(x0,y0,x1,y1)=>{let n=0,total=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const k=(y*w+x)*4;if(Math.max(Math.abs(bg[0]-data[k]),Math.abs(bg[1]-data[k+1]),Math.abs(bg[2]-data[k+2]))>24)n++;total++}return total?n/total:1};
 const out=[...bs];for(const g of groups){const y=Math.round(median(g.map(b=>b.y))),hh=Math.round(median(g.map(b=>b.h)));if(y+hh>h||y<.075*h)continue;
  for(const c of [.146,.388,.63,.872]){const center=c*w;if(out.some(b=>Math.abs(b.y-y)<.025*w&&Math.abs(b.x+b.w/2-center)<.09*w))continue;const other=bs.filter(b=>Math.abs(b.x+b.w/2-center)<.09*w),x=Math.round(other.length?median(other.map(b=>b.x)):center-sz/2),ww=Math.round(other.length?median(other.map(b=>b.w)):sz);if(x<0||x+ww>w)continue;
   if(occupied(x+Math.round(.15*ww),y+Math.round(.15*hh),x+Math.round(.85*ww),y+Math.round(.85*hh))>.85&&occupied(Math.max(0,x-Math.round(.08*ww)),y+Math.round(.2*hh),x,y+Math.round(.8*hh))<.4)out.push({x,y,w:ww,h:hh,qty:{x:x+ww*.34,y:y+hh*.73,w:ww*.64,h:hh*.25}})
  }
 }return out.sort((a,b)=>a.y-b.y||a.x-b.x)
}
function matchAligned(p,box,catalog){
 const direct=matchIcon(tileFeaturesPixels(p,box),catalog,'tile-mask-v1');if(direct)return direct;
 const best=new Map();for(const dx of [-2,0,2])for(const dy of [-2,0,2]){const x=box.x+dx,y=box.y+dy;if(x<0||y<0||x+box.w>p.w||y+box.h>p.h)continue;const f=tileFeaturesPixels(p,{...box,x,y});for(const entry of catalog){const d=distance(f,entry.features),prev=best.get(entry.id);if(!prev||d<prev.d)best.set(entry.id,{entry,d})}}
 const ranked=[...best.values()].sort((a,b)=>a.d-b.d);return ranked.length&&ranked[0].d<=.028&&(!ranked[1]||ranked[1].d-ranked[0].d>=.012)?ranked[0].entry:null
}

// Preserve original training-sized captures. Upsample narrower phone captures
// to the training width without distorting aspect ratio or changing matcher thresholds.
function normalizedTileDimensions(w,h){
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<400||w>=800||h<=0)return {w,h};
 const nh=Math.round(h*880/w);
 return 880*nh<=32000000?{w:880,h:nh}:{w,h};
}
function normalizeTileImage(image){
 const w=image.width||image.naturalWidth,h=image.height||image.naturalHeight,d=normalizedTileDimensions(w,h);
 if(d.w===w&&d.h===h)return image;
 const c=document.createElement('canvas');c.width=d.w;c.height=d.h;const ctx=c.getContext('2d');
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,c.width,c.height);return c;
}
// A near-match that cannot be disambiguated is not silently discarded when
// its closest identities belong to one calculator field.
function suspectField(p,box,catalog){
 const f=tileFeaturesPixels(p,box),ds=catalog.map(entry=>({entry,d:distance(f,entry.features)})).sort((a,b)=>a.d-b.d);
 if(!ds.length||ds[0].d>.055)return null;
 const keys=new Set(ds.filter(x=>x.d<=ds[0].d+.012).map(x=>x.entry.key));
 return keys.size===1?[...keys][0]:null;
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
function aggregate(observations,unknown=0,suspectFields=[]){
 const items=new Map(),blocked=new Set(suspectFields.filter(k=>Object.hasOwn(R.limits,k))),results=[],deferred=new Map();
 for(const o of observations){
  if(!o||!validEntry(o.item)){unknown++;continue}
  const {id,key,multiplier}=o.item;
  if(!items.has(id))items.set(id,{item:o.item,counts:new Set(),uncertain:new Set(),unreadable:0,conflict:false});
  const group=items.get(id);
  if(group.item.key!==key||group.item.multiplier!==multiplier){blocked.add(group.item.key);blocked.add(key);continue}
  if(o.conflict)group.conflict=true;
  if(!Number.isSafeInteger(o.count)||o.count<0||!Number.isFinite(o.confidence)||o.confidence<45||!R.valid(key,o.count*multiplier)){
   group.unreadable++;for(const q of o.possibleCounts??[])if(Number.isSafeInteger(q)&&q>=0)group.uncertain.add(q);continue;
  }
  group.counts.add(o.count);
 }
 const totals=new Map();
 for(const group of items.values()){
  const {key,multiplier}=group.item,count=[...group.counts][0];
  if(group.conflict||group.counts.size!==1||[...group.uncertain].some(n=>n!==count)){
   blocked.add(key);continue;
  }
  const n=(totals.get(key)??0)+count*multiplier;
  if(!R.valid(key,n)){blocked.add(key);continue}totals.set(key,n);
  if(group.unreadable)deferred.set(key,(deferred.get(key)??0)+group.unreadable);
 }
 for(const [k,n] of totals)if(!blocked.has(k))results.push({key:k,quantity:n,confidence:.8,needsFullTotal:true,reason:deferred.has(k)?'Unreadable duplicate resolved; confirm full total':'Confirm complete field total'});
 for(const k of blocked)results.push({key:k,quantity:null,confidence:0,incomplete:true,reason:'Incomplete or conflicting stacks. Enter the complete total manually or skip.'});
 if(unknown)results.push({key:unknown+' unmatched cells (may include unsupported items)',quantity:null,confidence:0});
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
 if(cfg.descriptor!=='tile-mask-v1'&&!root.Tesseract?.createWorker)throw Error('Local OCR files are missing. Follow BACKUP-OCR.md to install them.');
 if(!Array.isArray(images)||!images.length||images.length>12||images.reduce((n,x)=>n+(x.file?.size??0),0)>100*1024*1024)throw Error('Select up to 12 screenshots, 100 MB total.');
 running=true;let worker;
 const observations=[],suspects=new Set();let unknown=0,ocrUnavailable=false;
 const absolute=p=>new URL(p,location.href).href;
 try{
  async function getWorker(){if(worker)return worker;if(!root.Tesseract?.createWorker)return null;
  worker=await root.Tesseract.createWorker('eng',1,{workerPath:absolute('./node_modules/tesseract.js/dist/worker.min.js'),corePath:absolute('./node_modules/tesseract.js-core/'),langPath:absolute('./node_modules/@tesseract.js-data/eng/4.0.0_best_int/'),workerBlobURL:false,gzip:true});
  await worker.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'0123456789.,KkMmBb',user_defined_dpi:'300'});
return worker;}
  for(let i=0;i<images.length;i++){
   const image=await decode(images[i].file);
   try{
    const automatic=cfg.descriptor==='tile-mask-v1',scanImage=automatic?normalizeTileImage(image):image,pixels=automatic?imagePixels(scanImage):null,regions=automatic?recoverTiles(pixels):cells(cfg.grid,image.width||image.naturalWidth,image.height||image.naturalHeight);
    if(!regions.length){unknown++;continue}
    for(const cell of regions){
     const item=automatic?matchAligned(pixels,cell,cfg.catalog):matchIcon(iconFeatures(image,cell),cfg.catalog,cfg.descriptor);if(!item){unknown++;if(automatic){const k=suspectField(pixels,cell,cfg.catalog);if(k)suspects.add(k)}continue}
     if(automatic){
      const reader=root.K2487DigitReader,first=reader?.digits(pixels,cell,210)??null,second=reader?.digits(pixels,cell,205)??null;
      if(first!==null&&first===second){observations.push({item,count:first,confidence:80});continue}
      const possibleCounts=[first,second].filter(x=>x!==null);
      if(first!==null&&second!==null&&first!==second){observations.push({item,count:null,confidence:0,conflict:true,possibleCounts});continue}
      try{
       const ocr=ocrUnavailable?null:await getWorker();if(!ocr){observations.push({item,count:null,confidence:0,possibleCounts});continue}
       const a=await ocr.recognize(whiteQuantityCrop(scanImage,cell,0)),b=await ocr.recognize(whiteQuantityCrop(scanImage,cell,1)),x=readInteger(a.data.text),y=readInteger(b.data.text),q=quantityConsensus(a.data,b.data);
       const alternatives=[...possibleCounts,x,y].filter(n=>n!==null);
       const conflict=new Set(alternatives).size>1;
       observations.push({item,...(conflict?{count:null,confidence:0}:q),conflict,possibleCounts:alternatives});
      }catch{ocrUnavailable=true;observations.push({item,count:null,confidence:0,possibleCounts})}
     }else{
      const ocr=await getWorker();if(!ocr)throw Error('Local OCR dependency unavailable.');const result=await ocr.recognize(quantityCrop(image,cell));observations.push({item,count:parseQuantity(result.data.text),confidence:result.data.confidence});
     }
    }
   }finally{image.close?.()}
   onProgress(i+1,images.length);
  }
  return aggregate(observations,unknown,[...suspects]);
 }finally{try{await worker?.terminate()}finally{running=false}}
}
const api={key,suspectField,normalizedTileDimensions,normalizeTileImage,recoverTiles,matchAligned,readInteger,quantityConsensus,whiteQuantityCrop,autoTilesPixels,autoTiles,tileFeaturesPixels,tileFeatures,parseQuantity,validGrid,cells,descriptor,distance,matchIcon,validConfig,aggregate,iconFeatures,quantityCrop,decode,loadConfig,saveConfig,scanBatch};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.K2487Recognition=api;
})(globalThis);
