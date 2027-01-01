import json,subprocess,time,pickle,shapely,numpy as np,gzip,struct,math
from shapely.geometry import LineString,Polygon
from shapely.ops import polygonize,linemerge
from pyproj import Transformer,Geod
PROJ="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m"
A=Transformer.from_crs(4326,PROJ,always_xy=True)
N=json.load(open('/home/claude/amnieruchomosci/zrodla/tresc/pl.json'))['obszar']['grupy'][0]['miejsca']
import os
if not os.path.exists('/home/claude/geo/dzielnice.json'):
    q='[out:json][timeout:120];area["name"="Kraków"]["admin_level"="8"]->.a;relation["boundary"="administrative"]["admin_level"="9"](area.a);out geom;'
    for k in range(5):
        for h in ('https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass.private.coffee/api/interpreter','https://overpass.kumi.systems/api/interpreter'):
            r=subprocess.run(['curl','-s','-m','150',h,'--data-urlencode','data='+q],capture_output=True,text=True).stdout
            try: e=json.loads(r)['elements']; assert len(e)>=18; json.dump(e,open('/home/claude/geo/dzielnice.json','w')); break
            except Exception: time.sleep(4)
        else: continue
        break
E=json.load(open('/home/claude/geo/dzielnice.json')); D={}
for e in E:
    n=e['tags']['name']
    if n not in N: continue
    L=[LineString([A.transform(p['lon'],p['lat']) for p in m['geometry']]) for m in e['members'] if m['type']=='way' and m.get('role')!='inner']
    P=list(polygonize(shapely.unary_union(L))); D[n]=max(P,key=lambda p:p.area) if len(P)==1 else shapely.union_all(P)
print(len(D),set(N)-set(D)); K=pickle.load(open('/home/claude/geo/granice.pkl','rb'))['Kraków']; print('suma km2',round(sum(d.area for d in D.values())/1e6,1),'miasto',round(K.area/1e6,1))
R=pickle.load(open('/home/claude/warstwy/pow.pkl','rb')); q1=shapely.union_all([R['q1'],R['q10']]); G=np.array(pickle.load(open('/home/claude/warstwy/nid.pkl','rb')),object); O=pickle.load(open('/home/claude/warstwy/oou_strefy.pkl','rb')); Zn=shapely.union_all(G[shapely.area(G)>3000])
B=pickle.load(open('/home/claude/geo/budynki.pkl','rb')); g=np.array([b[0] for b in B],object); H=np.array([b[1] for b in B]); zr=np.array([b[2] for b in B]); c=shapely.centroid(g); ar=shapely.area(g); NB=pickle.load(open('/home/claude/warstwy/nid_bud.pkl','rb')).buffer(.3); shapely.prepare(NB)
k=np.nonzero(shapely.intersects(NB,g))[0]; zab=np.zeros(len(g),bool); zab[k]=shapely.area(shapely.intersection(g[k],NB))>0.6*ar[k]
import sys; sys.path.insert(0,'/home/claude/geo')
Z=[]
for f in ('dem_z14.npz','dem_z12.npz'): d=np.load('/home/claude/geo/'+f); Z.append((d['h'],int(d['x0']),int(d['y0']),int(d['z'])))
I=Transformer.from_crs(PROJ,4326,always_xy=True)
def teren(x,y):
    lon,lat=I.transform(x,y); out=np.full(len(x),np.nan)
    for Hh,x0,y0,z in Z:
        n=2**z; px=((lon+180)/360*n-x0)*512-.5; py=((1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n-y0)*512-.5; m=np.isnan(out)&(px>=0)&(py>=0)&(px<Hh.shape[1]-1)&(py<Hh.shape[0]-1); out[m]=Hh[py[m].astype(int),px[m].astype(int)]
    return out
W={}
for n,d in D.items():
    shapely.prepare(d); m=shapely.contains(d,c); a=d.area; pr=lambda q: round(shapely.intersection(q,d).area/a*100,1)
    x0,y0,x1,y1=d.bounds; X,Y=np.meshgrid(np.arange(x0,x1,60),np.arange(y0,y1,60)); s=shapely.contains_xy(d,X.ravel(),Y.ravel()); h=teren(X.ravel()[s],Y.ravel()[s]); bw=(ar>60)&m
    W[n]=dict(km2=round(a/1e6,2),bud=int((m&(ar>35)).sum()),p1=pr(q1),p02=pr(shapely.union_all([q1,R['q02']])),wal=pr(R['wal']),zab=int((m&zab).sum()),ter=pr(Zn),A=pr(O['A']),B=pr(O['B']),C=pr(O['C']),hmin=int(np.nanpercentile(h,.5)),hmax=int(np.nanmax(h)),wys=round(float(np.median(H[bw])),1),pietrowe=round(float((ar[bw&(H>14)].sum())/ar[bw].sum()*100)),x=round(d.representative_point().x),y=round(d.representative_point().y),r=round(math.sqrt(a/math.pi)))
    print(n,W[n])
json.dump(W,open('/home/claude/geo/dzielnice-dane.json','w'),ensure_ascii=False,indent=1); pickle.dump(D,open('/home/claude/geo/dzielnice.pkl','wb'))
