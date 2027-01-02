import numpy as np,shapely,duckdb,subprocess,os,sys,gzip,time,math,pickle,collections
from shapely import STRtree
from pyproj import Transformer
from wczytaj import *
t0=time.time(); log=lambda *a: print(round(time.time()-t0),*a,flush=True)
S=2000; PROJ="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m"; A=Transformer.from_crs(4326,PROJ,always_xy=True)
KA=kafle(); B=[]; od={}
for i,j in KA:
    L=czytaj(i,j); od[(i,j)]=(len(B),len(L)); B+= [(i,j)+b for b in L]
n=len(B); log('budynki',n)
def glob(i,j,r): return r/10+np.array([(i+.5)*S,(j+.5)*S])
geo=np.empty(n,object); H=np.zeros(n); MH=np.zeros(n); TYP=np.zeros(n,int)
for q,b in enumerate(B):
    H[q]=b[4]/10; MH[q]=b[5]/10; TYP[q]=b[2]&15; r=b[7][0]
    if r is not None and len(r)>=3: geo[q]=shapely.make_valid(shapely.Polygon(glob(b[0],b[1],r)))
ok=np.array([g is not None for g in geo]); pu=shapely.Point(1e7,1e7); geo[~ok]=pu
T=STRtree(geo); AR=shapely.area(geo); CE=shapely.point_on_surface(geo); CX=shapely.get_x(CE); CY=shapely.get_y(CE); log('drzewo')
c=duckdb.connect(); c.execute('LOAD spatial'); R=c.execute("SELECT class,ST_X(ST_PointOnSurface(geometry)),ST_Y(ST_PointOnSurface(geometry)) FROM '/home/claude/geo/bud.parquet' WHERE class IS NOT NULL").fetchnumpy(); k=list(R); x,y=A.transform(np.asarray(R[k[1]]),np.asarray(R[k[2]])); cl=np.array(R[k[0]],object); a,b=T.query(shapely.points(x,y),predicate='within'); KL=np.full(n,'',object); KL[b]=cl[a]; log('klasy',(KL!='').sum())
# czesci budynkow (wieze, kaplice) dziedzicza rodzaj po calosci; do tego najwazniejsze miejsca wskazane recznie
W6=('church','cathedral','chapel','monastery','basilica','synagogue','temple'); W7=('castle','palace','city_gate','fortification','tower','ruins')
R=c.execute("SELECT class,ST_AsWKB(geometry) FROM '/home/claude/geo/bud.parquet' WHERE class IN "+str(W6+W7)).fetchall(); ga=np.array([shapely.make_valid(shapely.transform(shapely.from_wkb(bytes(g)),lambda k: np.column_stack(A.transform(k[:,0],k[:,1])))) for _,g in R],object); tz=STRtree(ga); a,b=tz.query(CE,predicate='within'); ZN=np.zeros(n,int)
for x,y in zip(a,b): ZN[x]=6 if R[y][0] in W6 else 7
RG=[(150,0,48,6),(-64,-32,13,6),(0,0,1,0),(-205,-800,1,0)]
for x,y,r,t in RG: ZN[np.hypot(CX-x,CY-y)<r]=t
suk=shapely.Polygon([(-34,-62),(34,-62),(34,62),(-34,62)]); wzg=shapely.Polygon([(-330,-760),(-230,-985),(-60,-985),(75,-900),(60,-745),(-110,-700),(-250,-700)])
ZN[shapely.within(CE,suk)]=7; w=shapely.within(CE,wzg); ZN[w&(ZN!=6)]=7; ZN[np.hypot(CX+136,CY+778)<34]=6
log('zabytki',np.bincount(ZN))
Z=np.load('/home/claude/sat/T8.npy',mmap_mode='r'); px=np.clip(((CX+40000)/10).astype(int),0,9999); py=np.clip(((38000-CY)/10).astype(int),0,9799); C=np.asarray(Z[py,px,2],float)/255
RO=np.hypot(CX,CY); rng=np.random.default_rng(3); los=rng.random((n,4))
# krawedzie i sasiedzi
E0=[];E1=[];ow=[];rn=[];en=[]
for q,b in enumerate(B):
    if not ok[q]: continue
    for ri,r in enumerate(b[7]):
        if r is None or len(r)<3: continue
        g=glob(b[0],b[1],r); E0.append(g); E1.append(np.roll(g,-1,0)); ow.append(np.full(len(g),q)); rn.append(np.full(len(g),ri)); en.append(np.arange(len(g)))
E0=np.concatenate(E0);E1=np.concatenate(E1);ow=np.concatenate(ow);rn=np.concatenate(rn);en=np.concatenate(en); d=E1-E0; dl=np.hypot(*d.T); nx=d[:,1]/np.maximum(dl,1e-6); ny=-d[:,0]/np.maximum(dl,1e-6); log('krawedzie',len(dl))
sas=np.zeros(len(dl)); 
for f in (.2,.5,.8):
    P=E0+d*f+np.stack([nx,ny],1)*.55; a,b=T.query(shapely.points(P),predicate='within'); m=(b!=ow[a])&(H[b]>H[ow[a]]*.55)&(MH[b]<H[ow[a]]*.8); u=np.unique(a[m]); sas[u]+=1
party=sas>=2; log('sciany wspolne',party.mean())
obw=np.bincount(ow[rn==0],dl[rn==0],n); obp=np.bincount(ow[rn==0],(dl*party)[rn==0],n); PF=obp/np.maximum(obw,1); nv=np.bincount(ow,minlength=n)
KOSC={'church','cathedral','chapel','monastery','basilica','synagogue','temple'}; PRZEM={'industrial','warehouse','greenhouse','hangar','supermarket','stadium','grandstand','sports_hall','sports_centre','transportation','train_station','parking','factory'}; BIUR={'office','commercial','hotel','hospital','university','civic','public','government'}; SZOP={'garage','garages','shed','outbuilding','carport','kiosk','roof','hut','service','shelter','allotment_house','bunker','guardhouse','farm_auxiliary','greenhouse'}
typ=np.zeros(n,int); dach=np.zeros(n,int); wzn=np.zeros(n); kat=np.zeros(n)
for q in range(n):
    if not ok[q]: continue
    h,ar,w,r,k=H[q]-MH[q],AR[q],C[q],RO[q],KL[q]; cieply=w>.555
    if ZN[q]: t=ZN[q]
    elif k in KOSC: t=6
    elif k in PRZEM or ar>1500 and h<16: t=5
    elif h<4.6 and ar<60 or k in SZOP and ar<90: t=4
    elif PF[q]>.16 and h>=7.5 and (r<4200 or ar<700): t=1
    elif h>=10.5 and ar>170 and PF[q]<.5: t=3 if k in BIUR or ar>1100 and h>12 or h>42 else 2
    elif h<13 and ar<460: t=0
    else: t=3 if k in BIUR else 5 if h<9 else 2
    typ[q]=t; u=los[q]
    if MH[q]>1: dach[q]=0 if TYP[q]==0 else 5; continue
    if TYP[q]: dach[q]=5; continue
    if t==6: dach[q]=4; kat[q]=48 if h>9 else 42; wzn[q]=min(.55*h,11)
    elif t==7: dach[q]=4 if ar>30 else 1; kat[q]=33; wzn[q]=min(.5*h,7.5)
    elif t==1:
        if not cieply and u[0]<(.05 if r<1500 else .14): dach[q]=1
        else: stare=r<1500 or u[3]<.35; dach[q]=4; kat[q]=35+8*u[1] if cieply else 27+9*u[1] if stare else 17+9*u[1]; wzn[q]=4.6+1.8*u[2] if cieply else 3.8+1.6*u[2] if stare else 2.6+1.2*u[2]
    elif t==0:
        if w<.50 and u[0]<.28 and ar>90: dach[q]=1
        else: dach[q]=4; kat[q]=34+9*u[1]; wzn[q]=min(4.8,.62*h+.6)
    elif t==4: dach[q]=4 if ar>13 and ar<400 else 0; kat[q]=20+8*u[1]; wzn[q]=1.7
    elif t==2:
        if w>.585 and h<19: dach[q]=4; kat[q]=27; wzn[q]=3.6
        else: dach[q]=1
    else: dach[q]=1 if ar>40 else 0
    if dach[q]==4 and nv[q]>(420 if t>=6 else 140): dach[q]=1
log('typy',collections.Counter(typ.tolist()),'dachy',collections.Counter(dach.tolist()))
# prostokatne domy i budynki: dach liczy przegladarka; reszta CGAL
RK=np.zeros(n,int); pocz=np.searchsorted(ow,np.arange(n)); W=[]
for q in np.nonzero(dach==4)[0]:
    r=B[q][7]; m=nv[q]; e=slice(pocz[q],pocz[q]+m)
    if m==4 and len(r)==1 and typ[q] in (0,4) and PF[q]<.1:
        l=dl[e]; kr=min(l[0]+l[2],l[1]+l[3])/2; al=max(l[0]+l[2],l[1]+l[3])/2
        if min(l)>.6*max(1,kr) and kr>2.2: dach[q]=3 if los[q,3]<(.34 if al/kr<1.5 else .2) else 2; wzn[q]=min(wzn[q],kr/2*math.tan(math.radians(kat[q]))); continue
    pa=party[e].copy(); 
    if pa.all(): pa[:]=False
    g=np.full(m,kat[q]); g[pa]=90
    # domy: krotkie, wolne boki prostych bryl czesto sa szczytem
    if typ[q]==0 and m<=8 and los[q,3]<.5 and not pa.any():
        l=dl[e]; 
        for z in range(m):
            if rn[e][z]==0 and l[z]>3 and l[z]<l.max()*.72 and l[(z-1)%m]>l[z]*.5 and l[(z+1)%m]>l[z]*.5 and abs(np.dot(d[e][z],d[e][(z-1)%m])/(l[z]*l[(z-1)%m]))<.2 and abs(np.dot(d[e][z],d[e][(z+1)%m])/(l[z]*l[(z+1)%m]))<.2 and los[q,2]<.8:
                v0=d[e][(z-1)%m]; v1=d[e][(z+1)%m]
                if np.dot(v0,v1)<0: g[z]=90
        if (g<90).sum()<2: g[:]=kat[q]
    s=[str(q),f'{wzn[q]:.2f}',str(sum(1 for x in r if x is not None and len(x)>=3))]; p=0
    for x in r:
        if x is None or len(x)<3: continue
        s.append(str(len(x)))
        for z in range(len(x)): s.append(f'{x[z,0]/10:.1f} {x[z,1]/10:.1f} {g[p]:.0f}'); p+=1
    W.append(' '.join(s))
log('do policzenia',len(W),collections.Counter(dach.tolist()))
pickle.dump(dict(od=od,typ=typ,dach=dach,wzn=wzn,KL=KL,party=party,pocz=pocz,nv=nv),open('plan.pkl','wb')); open('we.txt','w').write('\n'.join(W)+'\n'); log('zapisane')
