"""Independent local OpenCV prototype. Never writes inventory or transmits images."""
import argparse, base64, json, hashlib, time
from pathlib import Path
import cv2 as cv
import numpy as np

HERE = Path(__file__).resolve().parent
WIDTH=880
TABS=('Resources','Speedups','Bonuses','Gear','Other')
FIELDS={'Resources':{'Bread','Wood','Stone','Iron','held','gold',*('chest'+str(i) for i in range(6))},'Speedups':{'General','Research','Construction','Training'}}

def load_catalog(path=HERE/'catalog.json'):
    cfg=json.loads(Path(path).read_text())
    entries=cfg['catalog']; return entries

def normalize(path):
    path=Path(path)
    if path.stat().st_size>20*1024*1024: raise ValueError('Image exceeds 20 MB')
    # Inspect dimensions before OpenCV allocates decoded image.
    from PIL import Image
    with Image.open(path) as im:
        if im.width*im.height>32_000_000: raise ValueError('Image exceeds 32 megapixels')
        rgb=np.array(im.convert('RGB'))
    h,w=rgb.shape[:2]
    if w<400 or h<400: raise ValueError('Screenshot too small')
    return rgb if 800<=w<=1000 else cv.resize(rgb,(WIDTH,round(h*WIDTH/w)),interpolation=cv.INTER_CUBIC if w<WIDTH else cv.INTER_AREA)

def active_tab(a):
    h,w=a.shape[:2]; a=a[:int(w*.30)]; white=(a.min(2)>220)&(np.ptp(a,axis=2)<36)
    scores=[int(np.sum(white[:,int(w*c)-int(w*.0625):int(w*c)+int(w*.0625)].mean(1)>.8)) for c in (.12,.31,.5,.69,.88)]
    order=np.argsort(scores)[::-1]
    return TABS[order[0]] if scores[order[0]]>=35 and scores[order[0]]-scores[order[1]]>=25 else None

def find_slots(a):
    h,w=a.shape[:2];bg=np.median(a[int(h*.30)::4,int(w*.26):int(w*.27):2],axis=(0,1))
    if not(bg[0]>160 and bg[1]>130 and bg[2]>100 and bg[0]>bg[1]>bg[2]):return []
    m=(np.max(np.abs(a.astype(np.int16)-bg),axis=2)>24).astype('uint8')*255
    m=cv.morphologyEx(m,cv.MORPH_CLOSE,np.ones((3,3),np.uint8));m[:int(w*.08)]=0;m[(a.max(2)<55).mean(1)>.90]=0;m[:,:int(w*.027)]=0;m[:,int(w*.985):]=0
    contours,_=cv.findContours(m,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)
    boxes=[]
    for c in contours:
        x,y,ww,hh=cv.boundingRect(c)
        if not(.16*w<ww<.23*w and .16*w<hh<.23*w and cv.contourArea(c)/(ww*hh)>.70):continue
        if min(abs((x+ww/2)/w-v) for v in (.146,.388,.63,.872))>.045:continue
        boxes.append((x,y,ww,hh))
    # Group neighboring y positions, then sort by column.
    return sorted(boxes,key=lambda b:(round(b[1]/12),b[0]))

def features(a,b):
    x,y,w,h=b
    u=(np.arange(16)+.5)/16;v=u.copy()
    xs=np.floor(x+u*w).astype(int);ys=np.floor(y+v*h).astype(int)
    if xs.min()<0 or ys.min()<0 or xs.max()>=a.shape[1] or ys.max()>=a.shape[0]:return None
    out=a[np.ix_(ys,xs)].copy();mask=((v[:,None]>.75)&(u[None,:]>.36))|((v[:,None]<.18)&(u[None,:]>.80));out[mask]=128
    return out.astype(np.float32).reshape(-1)

class Matcher:
    def __init__(self,entries):
        self.entries=entries; self.v=np.array([e['features'] for e in entries],np.float32);self.ids=list(dict.fromkeys(e['id'] for e in entries));self.groups=[np.array([i for i,e in enumerate(entries) if e['id']==k]) for k in self.ids]
    def match(self,a,b):
        x,y,w,h=b; ds=np.full(len(self.entries),np.inf)
        # Compare several offsets and scale corrections, no new item training.
        for dx,dy,dw,dh in [(0,0,0,0),(-2,0,0,0),(2,0,0,0),(0,-2,0,0),(0,2,0,0),(-2,-2,4,4),(2,2,-4,-4),(-2,2,4,-4),(2,-2,-4,4),(0,-3,0,6),(0,3,0,-6)]:
            f=features(a,(x+dx,y+dy,w+dw,h+dh))
            if f is not None:ds=np.minimum(ds,np.mean(np.abs(self.v-f),axis=1)/255)
        best=[g[np.argmin(ds[g])] for g in self.groups];order=sorted(best,key=lambda i:ds[i]);i,j=order[:2];d=float(ds[i]);margin=float(ds[j]-ds[i]);e=self.entries[i]
        return (e if d<=.04 and margin>=.012 else None),d,margin,e

class Digits:
    def __init__(self,path=HERE/'digits.json'):
        packed=json.loads(Path(path).read_text());rows=[(int(k),r,np.unpackbits(np.frombuffer(base64.b64decode(s),dtype=np.uint8))) for k,items in packed.items() for r,s in items];self.labels=np.array([i for i,r,s in rows]);self.ratios=np.array([r for i,r,s in rows]);self.shapes=np.array([s for i,r,s in rows],np.int16)
    def classify(self,shape,ratio):
        scores=np.mean(np.abs(self.shapes-shape),axis=1)+.2*np.abs(self.ratios-ratio);best=[float(scores[self.labels==i].min()) for i in range(10)];o=np.argsort(best);return str(o[0]) if best[o[0]]<=.14 and best[o[1]]-best[o[0]]>=.03 else None
    def read(self,a,b,t):
        x,y,w,h=b;x0=round(x+w*.25);x1=round(x+w*.98);y0=round(y+h*.71);y1=round(y+h*.98);p=a[y0:y1,x0:x1];mask=((p.min(2)>=t)&(np.ptp(p,axis=2)<45)).astype('uint8');n,labels,stats,_=cv.connectedComponentsWithStats(mask,8);out=[]
        for i,(l,top,cw,ch,area) in enumerate(stats[1:],1):
            bottom=top+ch-1
            if not(h*.083<=ch<h*.20 and w*.023<=cw<w*.15 and area>12 and bottom+1>=h*.15):continue
            g=(labels[top:top+ch,l:l+cw]==i).astype(np.int16);ys=np.minimum(ch-1,np.floor((np.arange(20)+.5)*ch/20).astype(int));xs=np.minimum(cw-1,np.floor((np.arange(16)+.5)*cw/16).astype(int));digit=self.classify(g[np.ix_(ys,xs)].reshape(-1),cw/ch);out.append((l,l+cw-1,bottom,digit))
        out.sort()
        if not out or len(out)>8 or any(v[-1] is None for v in out):return None
        end=(out[-1][1]+1+x0-x)/w
        if not .89<=end<=.96:return None
        for u,v in zip(out,out[1:]):
            if not 0<=v[0]-u[1]-1<=w*.10 or abs(v[2]-u[2])>h*.035:return None
        s=''.join(v[-1] for v in out);return int(s) if len(s)==1 or s[0]!='0' else None

def scan(paths,matcher,digits):
    records=[];pages=[];seen=set()
    for path in paths:
        digest=hashlib.sha256(Path(path).read_bytes()).digest()
        if digest in seen:continue
        seen.add(digest);a=normalize(path);tab=active_tab(a);page=len(pages)+1
        if tab not in FIELDS:pages.append({'page':page,'tab':tab,'status':'unsupported or uncertain tab'});continue
        slots=find_slots(a);pages.append({'page':page,'tab':tab,'slots':len(slots),'status':'review'})
        for b in slots:
            e,d,m,closest=matcher.match(a,b);first=second=None
            if e and e['key'] in FIELDS[tab]:
                first=digits.read(a,b,210);second=digits.read(a,b,205)
                if first is None or second is None:
                    x,y,w,h=b; alternatives=[]
                    for dy,dh in [(1,-2),(-1,2),(2,-4),(-2,4),(0,-2),(0,2)]:
                        bb=(x,y+dy,w,h+dh);v=digits.read(a,bb,210);z=digits.read(a,bb,205)
                        if v is not None and v==z:alternatives.append(v)
                    vset=set(alternatives+[v for v in (first,second) if v is not None])
                    if len(vset)==1 and alternatives:first=second=alternatives[0]
            else:e=None
            count=first if first is not None and first==second else None
            records.append({'page':page,'tab':tab,'box':[int(v) for v in b],'id':e['id'] if e else None,'key':e['key'] if e else None,'multiplier':e['multiplier'] if e else None,'closest_id':closest['id'],'closest_key':closest['key'],'distance':round(d,5),'margin':round(m,5),'count':count,'readings':[first,second],'status':'review' if e and count is not None else 'uncertain'})
    return pages,records

def aggregate(records):
    groups={};blocked=set();totals={}
    for r in records:
        if not r['id']:
            # Conservative: suspicious unsupported lookalikes within the same tab.
            if r['distance']<=.045 and r['closest_key'] in FIELDS[r['tab']]:blocked.add(r['closest_key'])
            continue
        groups.setdefault(r['id'],[]).append(r)
    for g in groups.values():
        k=g[0]['key'];valid={r['count'] for r in g if r['count'] is not None};possible={n for r in g for n in r['readings'] if n is not None}
        if len(valid)!=1 or len(possible)>1:blocked.add(k);continue
        # Identity is unique per denomination and secured state in the catalog.
        totals[k]=totals.get(k,0)+next(iter(valid))*g[0]['multiplier']
    return [{'key':k,'quantity':None if k in blocked else totals[k],'needsFullTotal':True,'incomplete':k in blocked} for k in sorted(set(totals)|blocked)]

def main():
    p=argparse.ArgumentParser();p.add_argument('screenshots',nargs='+');p.add_argument('--out',type=Path);p.add_argument('--catalog',type=Path,default=HERE/'catalog.json');args=p.parse_args()
    if len(args.screenshots)>12: p.error('maximum 12 screenshots')
    if sum(Path(f).stat().st_size for f in args.screenshots)>100*1024*1024:p.error('maximum 100 MB total')
    start=time.perf_counter();pages,records=scan(args.screenshots,Matcher(load_catalog(args.catalog)),Digits());result={'pages':pages,'records':records,'review':aggregate(records),'seconds':round(time.perf_counter()-start,3),'warning':'Candidate totals only. Missing pages/slots cannot be proven absent. Check full inventory before using any total.'};out=json.dumps(result,indent=2);args.out.write_text(out) if args.out else print(out)

if __name__=='__main__':main()
