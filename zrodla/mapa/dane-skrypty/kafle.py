import json,gzip,os,pickle,shutil,struct,math,re,time,numpy as np,shapely,duckdb
from shapely import STRtree
from shapely.geometry import Polygon,LineString,MultiLineString,Point,box
from shapely.ops import linemerge
from pyproj import Transformer
T0=time.time(); log=lambda *a: print(round(time.time()-T0),*a,flush=True)
PROJ="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m"
A=Transformer.from_crs(4326,PROJ,always_xy=True); I=Transformer.from_crs(PROJ,4326,always_xy=True)
def tr(g): return shapely.transform(g,lambda c: np.column_stack(A.transform(c[:,0],c[:,1])))
S=2000; OUT='/home/claude/geo/mapa-dane'; shutil.rmtree(OUT,ignore_errors=True); os.makedirs(OUT)
D=pickle.load(open('granice.pkl','rb')); OB=shapely.union_all(list(D.values())); KR=D['Kraków']
# ---- teren
Z=[]
for f in ('dem_z14.npz','dem_z12.npz'):
    d=np.load(f); Z.append((d['h'],int(d['x0']),int(d['y0']),int(d['z'])))
def teren(x,y):
    x=np.atleast_1d(np.asarray(x,float)); y=np.atleast_1d(np.asarray(y,float)); lon,lat=I.transform(x,y); out=np.full(len(x),np.nan)
    for H,x0,y0,z in Z:
        n=2**z; px=((lon+180)/360*n-x0)*512-.5; py=((1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n-y0)*512-.5
        k=np.isnan(out)&(px>=0)&(py>=0)&(px<H.shape[1]-1)&(py<H.shape[0]-1)
        if not k.any(): continue
        a=px[k].astype(int); b=py[k].astype(int); u=px[k]-a; v=py[k]-b
        out[k]=(H[b,a]*(1-u)+H[b,a+1]*u)*(1-v)+(H[b+1,a]*(1-u)+H[b+1,a+1]*u)*v
    return out
def teren_f(x,y,r,fn):   # min/max w promieniu r
    x=np.asarray(x,float); y=np.asarray(y,float); M=[teren(x,y)]
    for k in range(8): M.append(teren(x+r*math.cos(k*math.pi/4),y+r*math.sin(k*math.pi/4)))
    return fn(np.array(M),axis=0)
# ---- budynki
W=pickle.load(open('budynki.pkl','rb')); log('budynki',len(W))
num=lambda s: float(re.sub(r'[^0-9.]','',s.replace(',','.')) or 'nan') if s else float('nan')
RT={'gabled':1,'pitched':1,'gambrel':1,'saltbox':1,'double_saltbox':1,'half-hipped':2,'hipped':2,'mansard':5,'pyramidal':3,'dome':4,'onion':4,'round':4,'cone':3}
osm=json.load(open('osm3d.json'))['elements']; CZ=[]; DACH=[]
for e in osm:
    t=e['tags']
    if e['type']=='way': rs=[[(p['lon'],p['lat']) for p in e['geometry']]] if 'geometry' in e else []; ho=[]
    else:
        seg=[LineString([(p['lon'],p['lat']) for p in m['geometry']]) for m in e.get('members',[]) if m.get('role')!='inner' and len(m.get('geometry',[]))>1]
        inn=[LineString([(p['lon'],p['lat']) for p in m['geometry']]) for m in e.get('members',[]) if m.get('role')=='inner' and len(m.get('geometry',[]))>1]
        f=lambda q:[list(l.coords) for l in (lambda u:[u] if u.geom_type=='LineString' else list(u.geoms))(linemerge(q) if len(q)>1 else q[0])] if q else []
        rs=[r for r in f(seg) if len(r)>3 and r[0]==r[-1]]; ho=[r for r in f(inn) if len(r)>3 and r[0]==r[-1]]
    for r in rs:
        if len(r)<4 or r[0]!=r[-1]: continue
        g=tr(Polygon(r,ho)); g=shapely.make_valid(g)
        if g.area<2: continue
        lv=num(t.get('building:levels')); h=num(t.get('height')); mh=num(t.get('min_height')); ml=num(t.get('building:min_level')); rh=num(t.get('roof:height')); rl=num(t.get('roof:levels'))
        if math.isnan(rh) and not math.isnan(rl): rh=rl*2.8
        rt=RT.get(t.get('roof:shape'),0); mh=mh if not math.isnan(mh) else (ml*3.2 if not math.isnan(ml) else 0)
        r=dict(g=g,h=h,lv=lv,mh=mh,rh=rh,rt=rt,n=t.get('name'))
        if 'building:part' in t:
            if t['building:part']!='no': CZ.append(r)
        elif rt or not math.isnan(h): DACH.append(r)
log('czesci',len(CZ),'dachy/wys.',len(DACH))
geo=np.array([w[0] for w in W],object); hh=np.array([w[1] for w in W]); zr=np.array([w[2] for w in W]); n=len(W)
rt=np.zeros(n,int); rh=np.zeros(n); T=STRtree(geo); cen=shapely.centroid(geo); ar=shapely.area(geo)
# jawna wysokość / kształt dachu z OSM dla całego budynku
for r in DACH:
    for i in T.query(r['g'],predicate='intersects'):
        if ar[i]>0 and shapely.intersection(geo[i],r['g']).area>0.7*max(ar[i],0.8*r['g'].area):
            if not math.isnan(r['h']) and r['h']>3 and (zr[i]!=1 or r['h']>1.5*hh[i]): hh[i]=r['h']; zr[i]=2
            if r['rt']: rt[i]=r['rt']; rh[i]=r['rh'] if not math.isnan(r['rh']) else 0
# części 3D zastępują obrys
cg=np.array([r['g'] for r in CZ],object); cu=shapely.union_all(shapely.buffer(cg,0.05)); shapely.prepare(cu)
kand=np.nonzero(shapely.intersects(cu,geo))[0]; ov=np.array([shapely.intersection(geo[i],cu).area/max(ar[i],1) for i in kand]); usun=set(kand[ov>0.55]); log('zastapione czesciami',len(usun))
B=[]
for i in range(n):
    if i in usun or ar[i]<12: continue
    B.append((geo[i],hh[i],0.0,rt[i],rh[i],zr[i]))
for r in CZ:
    h=r['h'] if not math.isnan(r['h']) else (r['lv']*3.3+(r['rh'] if not math.isnan(r['rh']) else 0) if not math.isnan(r['lv']) else float('nan'))
    if math.isnan(h):
        q=[i for i in T.query(r['g'],predicate='intersects') if shapely.intersection(geo[i],r['g']).area>0.3*r['g'].area]
        h=hh[q[0]] if q else 8
    if h<=r['mh']: continue
    B.append((r['g'],h,r['mh'],r['rt'],r['rh'] if not math.isnan(r['rh']) else 0,2))
log('bryly',len(B))
K={}
def kaf(x,y): return K.setdefault((math.floor(x/S),math.floor(y/S)),dict(b=[],d=[],w=[],z=[]))
def cs(g,t): return shapely.simplify(g,t,preserve_topology=True)
NB=pickle.load(open('/home/claude/warstwy/nid_bud.pkl','rb')); NB=NB.buffer(.3); shapely.prepare(NB); _g=np.array([b[0] for b in B],object); _k=shapely.intersects(NB,_g); ZAB=np.zeros(len(B),bool); ZAB[_k]=shapely.area(shapely.intersection(_g[_k],NB))>0.6*shapely.area(_g[_k]); print('zabytki',ZAB.sum()); B=[b+(z,) for b,z in zip(B,ZAB)]
gB=cs(np.array([b[0] for b in B],object),0.25)
baza=[]; 
for g,b in zip(gB,B):
    if g.is_empty: continue
    P=[p for p in (g.geoms if hasattr(g,'geoms') else [g]) if p.geom_type=='Polygon' and p.area>2]
    for p in P:
        rings=[list(p.exterior.coords)[:-1]]+[list(r.coords)[:-1] for r in p.interiors if Polygon(r).area>9]
        if any(len(r)>250 for r in rings): p=p.simplify(1); rings=[list(p.exterior.coords)[:-1]]
        c=p.centroid; baza.append((c.x,c.y,rings,b,p.area))
xs=[];ys=[];ix=[]
for q,(cx,cy,r,b,a) in enumerate(baza):
    e=r[0]; st=max(1,len(e)//8)
    for p in e[::st]: xs.append(p[0]);ys.append(p[1]);ix.append(q)
z=teren(xs,ys); gz=np.full(len(baza),1e9); np.minimum.at(gz,np.array(ix),z)
for q,(cx,cy,r,b,a) in enumerate(baza): kaf(cx,cy)['b'].append((a*b[1],gz[q],r,b,cx,cy))
log('budynki w kaflach')
c=duckdb.connect(); c.execute("LOAD spatial"); OBb=OB.buffer(1500); shapely.prepare(OBb); siatka=lambda g:[(i,j) for i in range(math.floor(g.bounds[0]/S),math.floor(g.bounds[2]/S)+1) for j in range(math.floor(g.bounds[1]/S),math.floor(g.bounds[3]/S)+1)]
# ---- ulice
KL={'motorway':0,'trunk':0,'primary':1,'secondary':2,'tertiary':3,'residential':4,'unclassified':4,'living_street':4,'pedestrian':5}
R=c.execute("SELECT subtype,class,subclass,road_flags,ST_AsWKB(geometry) FROM 'drogi.parquet'").fetchall(); mosty={}; nl=0
def lin(g,kl,zz=None):
    global nl
    for (i,j) in siatka(g):
        bx=box(i*S,j*S,(i+1)*S,(j+1)*S); q=g.intersection(bx) if len(siatka(g))>1 else g
        for l in (q.geoms if hasattr(q,'geoms') else [q]):
            if l.geom_type=='LineString' and l.length>3 and (i,j) in K: K[(i,j)]['d'].append((kl,list(l.coords),zz)); nl+=1
for st,cl,sc,fl,g in R:
    if st=='rail':
        if cl not in ('standard_gauge','light_rail'): continue
        kl=6
    else:
        if cl not in KL or sc in ('driveway','parking_aisle','alley'): continue
        kl=KL[cl]
    g=tr(shapely.from_wkb(bytes(g)))
    if not shapely.intersects(OBb,g): continue
    zak=[]
    tun=False
    for f in (fl or []):
        v=f.get('values') or []; be=f.get('between') or [0,1]
        if 'is_tunnel' in v: tun=True
        if 'is_bridge' in v: zak.append(be)
    if tun: continue
    g=cs(g,0.8 if kl<4 else 1.2); L=g.length; ost=0.0
    for a,b in sorted(zak):
        if a>ost: lin(shapely.ops.substring(g,ost*L,a*L),kl)
        mosty.setdefault(kl,[]).append(shapely.ops.substring(g,a*L,b*L)); ost=max(ost,b)
    if ost<1: lin(shapely.ops.substring(g,ost*L,L) if ost else g,kl)
nm=0
for kl,Lm in mosty.items():
    m=linemerge([l for l in Lm if l.geom_type=='LineString' and l.length>2]); 
    for l in (m.geoms if hasattr(m,'geoms') else [m]):
        C=np.array(l.coords); za,zb=teren_f([C[0][0],C[-1][0]],[C[0][1],C[-1][1]],22,np.max)
        # punkty co 25 m z interpolacją między przyczółkami
        k=max(2,int(l.length/25)+1); pts=[l.interpolate(t,normalized=True) for t in np.linspace(0,1,k)]
        key=(math.floor(pts[k//2].x/S),math.floor(pts[k//2].y/S))
        if key in K and l.length<3000: K[key]['d'].append((kl,[(p.x,p.y) for p in pts],(za+.8,zb+.8))); nm+=1
log('ulice',nl,'mosty',nm)
# ---- woda i zieleń
def pol(sql,rodz,tol,minA,kol):
    cnt=0
    for (g,) in c.execute(sql).fetchall():
        g=shapely.make_valid(shapely.from_wkb(bytes(g)))
        for p in (g.geoms if hasattr(g,'geoms') else [g]):
            if p.geom_type!='Polygon': continue
            p=tr(p)
            if p.area<minA or not shapely.intersects(OBb,p): continue
            p=shapely.make_valid(cs(p,tol))
            for (i,j) in siatka(p):
                if (i,j) not in K: continue
                q=p.intersection(box(i*S,j*S,(i+1)*S,(j+1)*S))
                for r in (q.geoms if hasattr(q,'geoms') else [q]):
                    if r.geom_type=='Polygon' and r.area>minA/4: K[(i,j)][kol].append((rodz,r)); cnt+=1
    log(kol,rodz,cnt)
pol("SELECT ST_AsWKB(geometry) FROM 'woda.parquet' WHERE ST_GeometryType(geometry) IN ('POLYGON','MULTIPOLYGON') AND subtype IN ('river','lake','reservoir','pond','canal','stream','water') ",0,1.2,1500,'w')
pol("SELECT ST_AsWKB(geometry) FROM 'ziemia.parquet' WHERE ST_GeometryType(geometry) IN ('POLYGON','MULTIPOLYGON') AND subtype='forest' ",1,4,4000,'z')
pol("SELECT ST_AsWKB(geometry) FROM 'zielen.parquet' WHERE ST_GeometryType(geometry) IN ('POLYGON','MULTIPOLYGON') AND (class IN ('park','garden','cemetery','grave_yard','common','recreation_ground','golf_course') OR subtype IN ('park','cemetery')) ",2,2,2500,'z')
WU=shapely.union_all([p for v in K.values() for r_,p in v['w'] if r_==0]).buffer(4); shapely.prepare(WU)
for (g,) in c.execute("SELECT ST_AsWKB(geometry) FROM 'woda.parquet' WHERE ST_GeometryType(geometry)='LINESTRING' AND class IN ('river') ").fetchall():
    g=tr(shapely.from_wkb(bytes(g))); 
    if shapely.intersects(OBb,g):
        g=cs(g,2); g=shapely.difference(g,WU) if shapely.intersects(WU,g) else g
        for q in (g.geoms if hasattr(g,'geoms') else [g]):
            if q.geom_type=='LineString' and q.length>40: lin(q,7)
# ---- zapis
i16=lambda a: np.clip(np.round(np.asarray(a,float)),-32768,32767).astype('<i2')
def ring(out,r,ox,oy):
    q=np.round((np.array(r)-[ox,oy])*10).astype(int); k=[q[0]]; 
    for p in q[1:]:
        if (p!=k[-1]).any(): k.append(p)
    k=np.array(k); d=np.diff(k,axis=0,prepend=[[0,0]]); out+= [len(k)]+d.ravel().tolist()
suma=0; idx=[]
for (i,j),v in sorted(K.items()):
    ox,oy=(i+.5)*S,(j+.5)*S; rr=math.hypot(ox,oy); N=81 if rr<5200 else (51 if shapely.intersects(KR,box(i*S,j*S,i*S+S,j*S+S)) else 41)
    kr=S/(N-1); t=np.linspace(-S/2-kr,S/2+kr,N+2); X,Y=np.meshgrid(ox+t,oy+t); h=np.round(teren(X.ravel(),Y.ravel())*10).reshape(N+2,N+2).astype(int)
    dh=np.diff(h,axis=1,prepend=0); dh[:,0]=np.diff(h[:,0],prepend=0)
    b=[]; v['b'].sort(key=lambda q:-q[0]); nb=0
    for (_,g0,r,bb,cx,cy) in v['b']:
        nb+=1; b+=[int(bb[3])|(int(bb[5])<<4)|(64 if bb[6] else 0),len(r),int(round(g0*10)),int(round(min(bb[1],3000)*10)),int(round(bb[2]*10)),int(round(bb[4]*10))]
        for q in r: ring(b,q,ox,oy)
    d=[]
    for kl,co,zz in sorted(v['d'],key=lambda q:q[0]):
        d+=[kl|(16 if zz else 0)]; 
        if zz: d+=[int(zz[0]*10),int(zz[1]*10)]
        ring(d,co,ox,oy)
    w=[]
    for rodz,p in v['w']+v['z']:
        rings=[list(p.exterior.coords)[:-1]]+[list(r.coords)[:-1] for r in p.interiors if Polygon(r).area>400]
        w+=[rodz,len(rings)]
        for q in rings: ring(w,q,ox,oy)
        if rodz==0:
            e=np.array(rings[0]); zz=teren_f(e[::max(1,len(e)//40),0],e[::max(1,len(e)//40),1],18,np.min); w+=[int(np.median(zz)*10)]
    parts=[i16(dh.ravel()),i16(b),i16(d),i16(w)]
    raw=struct.pack('<8I',0x414D3131,N,nb,len(b),len(d),len(w),len(v['d']),len(v['w']+v['z']))+b''.join(p.tobytes() for p in parts)
    gzb=gzip.compress(raw,9,mtime=0); open(f'{OUT}/{i}_{j}.bin','wb').write(gzb); suma+=len(gzb); idx.append([i,j,nb,1 if N>41 else 0,len(gzb)])
log('kafle',len(idx),'MB',round(suma/1e6,1),'Krakow MB',round(sum(q[4] for q in idx if q[3])/1e6,1))
# ---- teren ogólny co 250 m
x0,y0,x1,y1=OB.bounds; m=9000; G=250; x0=math.floor((x0-m)/S)*S; y0=math.floor((y0-m)/S)*S; x1=math.ceil((x1+m)/S)*S; y1=math.ceil((y1+m)/S)*S
gx=np.arange(x0,x1+1,G); gy=np.arange(y0,y1+1,G); X,Y=np.meshgrid(gx,gy); h=teren(X.ravel(),Y.ravel()); print('nan',np.isnan(h).sum()); h=np.nan_to_num(h,nan=220); h=np.round(h*10).reshape(X.shape).astype(int); dh=np.diff(h,axis=1,prepend=0); dh[:,0]=np.diff(h[:,0],prepend=0)
gran=[]
for nn,g in D.items():
    for p in (g.geoms if hasattr(g,'geoms') else [g]):
        if p.area>1e6: gran.append([1 if nn=='Kraków' else 0,[[round(a),round(b)] for a,b in p.simplify(25).exterior.coords]])
# Wisła i drogi główne w tle
tlo=[]
for (g,) in c.execute("SELECT ST_AsWKB(geometry) FROM 'woda.parquet' WHERE ST_GeometryType(geometry)='LINESTRING' AND n IN ('Wisła','Raba','Dunajec','Skawa') ").fetchall():
    g=tr(shapely.from_wkb(bytes(g))).simplify(20); tlo.append([[round(a),round(b)] for a,b in g.coords])
open(f'{OUT}/teren.bin','wb').write(gzip.compress(struct.pack('<iiii',x0,y0,len(gx),len(gy))+i16(dh.ravel()).tobytes(),9,mtime=0))
json.dump(dict(kafel=S,krok=G,kafle=idx,granice=gran,rzeki=tlo),open(f'{OUT}/indeks.json','w'),separators=(',',':'))
log('gotowe'); os.system(f'du -sh {OUT}; ls -la {OUT}/teren.bin {OUT}/indeks.json')
