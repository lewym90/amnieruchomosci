# x_i_j.bin: rodzaj dachu i typ kazdego budynku, siatki dachow, alejki. Kolejnosc budynkow jak w kaflu.
import numpy as np,pickle,gzip,struct,os,time,math,shapely,duckdb,collections,sys
from shapely.geometry import box
from pyproj import Transformer
from wczytaj import *
t0=time.time(); P=pickle.load(open('plan.pkl','rb')); od,typ,dach,wzn=P['od'],P['typ'],P['dach'],P['wzn']
M={}
for l in open('wy.txt'):
    a=l.split(); q=int(a[0]); nv,nf=int(a[1]),int(a[2])
    if nf: M[q]=(np.array(a[3:3+nv*3],float).reshape(nv,3),np.array(a[3+nv*3:3+nv*3+nf*3],int).reshape(nf,3))
print(round(time.time()-t0),'siatki',len(M),flush=True)
S=2000; PROJ="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m"; A=Transformer.from_crs(4326,PROJ,always_xy=True)
SC=collections.defaultdict(list); c=duckdb.connect(); c.execute('LOAD spatial'); KA=set(od)
for cl,sc,rf,g in c.execute("SELECT class,subclass,road_flags,ST_AsWKB(geometry) FROM 'sciezki.parquet' WHERE class NOT IN ('track','steps')").fetchall():
    if sc in('sidewalk','cycle_crossing') or any('is_tunnel' in (f.get('values') or []) or 'is_bridge' in (f.get('values') or []) or 'is_indoor' in (f.get('values') or []) for f in (rf or [])): continue
    g=shapely.from_wkb(bytes(g)); g=shapely.transform(g,lambda k: np.column_stack(A.transform(k[:,0],k[:,1])))
    if g.length<(3 if sc=='crosswalk' else 14): continue
    kl=10 if sc=='crosswalk' else 9 if cl=='cycleway' else 8; g=g.simplify(.5)
    for i in range(math.floor(g.bounds[0]/S),math.floor(g.bounds[2]/S)+1):
        for j in range(math.floor(g.bounds[1]/S),math.floor(g.bounds[3]/S)+1):
            if (i,j) not in KA: continue
            k=g.intersection(box(i*S,j*S,(i+1)*S,(j+1)*S))
            for s in (k.geoms if hasattr(k,'geoms') else [k]):
                if s.geom_type=='LineString' and s.length>3: SC[(i,j)].append((kl,np.array(s.coords)))
print('alejki',sum(map(len,SC.values())),flush=True)
OUT='x'; os.makedirs(OUT,exist_ok=True); suma=0; zle=0; naj=0
i16=lambda a: np.clip(np.round(np.asarray(a,float)),-32768,32767).astype('<i2')
for (i,j),(p,nb) in od.items():
    L=czytaj(i,j); kod=np.zeros(nb,np.uint8); rz=np.zeros(nb,np.uint8); ILE=[];X=[];Y=[];Zz=[];F=[]; ox=oy=0
    for b in range(nb):
        q=p+b; d=int(dach[q]); R=[r for r in L[b][5] if r is not None and len(r)>=3]
        if d==4:
            m=M.get(q); base=np.concatenate(R) if R else None
            if m is None or len(R)==0: d=1
            else:
                V,f=m; V=V*10; n=len(base); mp=-np.ones(len(V),int)
                for v in np.nonzero(V[:,2]<.5)[0]:
                    dd=np.abs(base-V[v,:2]).sum(1); z=int(dd.argmin())
                    if dd[z]<1.5: mp[v]=z
                wn=np.nonzero(mp<0)[0]; mp[wn]=n+np.arange(len(wn)); f=mp[f]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
                # pionowe sciany szczytow zostaja, usuwamy tylko zdegenerowane
                v=np.round(V[wn]).astype(int); x=v[:,0]; y=v[:,1]; x0,y0=base[0]; X+=(x-x0).tolist(); Y+=(y-y0).tolist(); Zz+=v[:,2].tolist(); F+=f.ravel().tolist(); ILE+=[len(wn),len(f)]; rz[b]=min(255,int(v[:,2].max()) if len(v) else 0); naj=max(naj,len(base)+len(wn))
        if d in(2,3): rz[b]=min(255,int(round(wzn[q]*10)))
        kod[b]=d|(int(typ[q])<<4)
    sc=[]
    for kl,co in SC.get((i,j),[]):
        q=np.round((co-[(i+.5)*S,(j+.5)*S])*10).astype(int); sc+=[kl,len(q)]+np.diff(q,axis=0,prepend=[[0,0]]).ravel().tolist()
    cz=[i16(ILE),i16(X),i16(Y),i16(Zz),i16(F),i16(sc)]; h=struct.pack('<8I',0x414D3232,nb,*[len(z) for z in cz]); ciało=kod.tobytes()+rz.tobytes(); 
    raw=h+ciało+b''.join(z.tobytes() for z in cz); g=gzip.compress(raw,9,mtime=0); open(f'{OUT}/x_{i}_{j}.bin','wb').write(g); suma+=len(g)
print(round(time.time()-t0),'MB',round(suma/1e6,1),'najwiecej wierzcholkow',naj,'srodek KB',os.path.getsize('x/x_0_0.bin')//1024)
