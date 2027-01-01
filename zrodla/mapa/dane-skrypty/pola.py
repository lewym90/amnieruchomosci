"""Warstwy mapy jako pola odległości: każdy punkt siatki zna odległość od granicy strefy (dodatnia w środku).
Dzięki temu brzeg jest gładki przy każdym powiększeniu. Jeden plik na warstwę i kafel: 257 x 257 x kanały, bajty, różnice, gzip."""
import pickle,json,gzip,shapely,numpy as np,os,sys,math,glob
from shapely import STRtree
from rasterio.features import rasterize
from rasterio.transform import from_bounds
from scipy.ndimage import distance_transform_edt as edt, map_coordinates
S=2000; N=257; RZ=64.0; PX=2.0; OUT='/home/claude/geo/mapa-dane2'; os.makedirs(OUT,exist_ok=True)
D=pickle.load(open('/home/claude/geo/granice.pkl','rb')); OB=shapely.union_all(list(D.values()))
def wczytaj():
    R=pickle.load(open('pow.pkl','rb')); G=np.array(pickle.load(open('nid.pkl','rb')),object); O=pickle.load(open('oou_strefy.pkl','rb')); W=pickle.load(open('sopo.pkl','rb'))
    a=shapely.area(G); b=shapely.box(6000,-10000,11000,-7800); q=sorted([i for i in range(len(G)) if G[i].intersects(b)],key=lambda i:-a[i]); kop=[q[0],q[2]]
    K=shapely.union_all(G[kop]); assert 230e4<K.area<240e4
    duze=np.array([i for i in range(len(G)) if a[i]>3000 and i not in kop]); Zn=shapely.union_all(G[duze])
    q1=shapely.union_all([R['q1'],R['q10']]) if 'q10' in R else R['q1']
    cz=lambda g:shapely.intersection(g,OB)
    os_=shapely.union_all(list(W['ObservedEvent'].values())); za=shapely.union_all(list(W['HazardArea'].values()))
    return {'powodz':[cz(q1),cz(R['q02']),cz(R['wal'])],'zabytki':[cz(Zn),pickle.load(open('nid_bud.pkl','rb'))],'lotnisko':[O['C'],O['B'],O['A']],'grunt':[cz(os_),cz(za),K]}
def czesci(g): return np.array([p for p in (g.geoms if hasattr(g,'geoms') else [g]) if p.geom_type=='Polygon' and p.area>12],object)
def pole(P,T,x0,y0,bok,n,px,rz):
    """odległości w siatce n x n węzłów od (x0,y0), zapas rz po bokach"""
    m=int(math.ceil(rz/px))+2; w=int(round(bok/px))+2*m; X0=x0-m*px; Y0=y0-m*px; bx=shapely.box(X0,Y0,X0+w*px,Y0+w*px)
    i=T.query(bx,predicate='intersects')
    if not len(i): return None
    r=rasterize([(p,1) for p in P[i]],out_shape=(w,w),transform=from_bounds(X0,Y0,X0+w*px,Y0+w*px,w,w),fill=0,dtype=np.uint8)[::-1]
    if not r.any(): return None
    d=np.where(r,edt(r)-.5,-(edt(1-r)-.5) if not r.all() else 1e3)*px if not r.all() else np.full(r.shape,1e3)
    t=(np.linspace(0,bok,n)/px+m-.5); yy,xx=np.meshgrid(t,t,indexing='ij')
    return map_coordinates(d.astype(np.float32),[yy,xx],order=1,mode='nearest')
def bajty(d,rz): return np.clip(np.round(128+d/rz*127),1,255).astype(np.uint8)
def pakuj(A):  # różnice w poziomie i pionie, dużo lepiej się ściska
    out=b''
    for a in A:
        x=a.astype(np.int16); x[:,1:]-=a[:,:-1]; y=x.copy(); y[1:]-=x[:-1]; out+=(y&255).astype(np.uint8).tobytes()
    return gzip.compress(out,9,mtime=0)
if __name__=='__main__':
    L=wczytaj(); pickle.dump(L,open('warstwy.pkl','wb')); idx=json.load(open('/home/claude/geo/mapa-dane/indeks.json')); spis={}; 
    TYLKO=sys.argv[1:] or list(L); spis=json.load(open(OUT+'/spis.json')) if sys.argv[1:] else {}
    for f in glob.glob(OUT+'/*_*_*.bin'):
        if os.path.basename(f).split('_')[0] in TYLKO: os.remove(f)
    for nz,gs in L.items():
        if nz not in TYLKO: continue
        PT=[(lambda P:(P,STRtree(P)))(czesci(g)) for g in gs]; spis[nz]=[]; sm=0
        for (i,j,*_) in idx['kafle']:
            A=[pole(P,T,i*S,j*S,S,N,PX,RZ) for P,T in PT]
            if all(a is None for a in A) or all(a is None or a.max()<-RZ+1 for a in A): continue
            z=pakuj([bajty(a,RZ) if a is not None else np.ones((N,N),np.uint8) for a in A]); open(f'{OUT}/{nz}_{i}_{j}.bin','wb').write(z); sm+=len(z); spis[nz].append([i,j])
        print(nz,len(spis[nz]),'kafli',sm//1024,'KB',flush=True)
    json.dump(spis,open(OUT+'/spis.json','w'),separators=(',',':'))
