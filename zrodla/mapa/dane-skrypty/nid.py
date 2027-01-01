import subprocess,concurrent.futures as cf,pickle,shapely,os
from pyproj import Transformer
N="https://usluga.zabytek.gov.pl/INSPIRE_IMD/service.svc/get"
D=pickle.load(open('/home/claude/geo/granice.pkl','rb')); A=Transformer.from_crs(2180,"+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +ellps=GRS80",always_xy=True)
print(list(D))
G=shapely.union_all([g for g in D.values()])
T=Transformer.from_crs("+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +ellps=GRS80",2180,always_xy=True)
x0,y0,x1,y1=G.bounds; p=[T.transform(x,y) for x in(x0,x1) for y in(y0,y1)]
E0=int(min(q[0] for q in p)//4000*4000);E1=int(max(q[0] for q in p));N0=int(min(q[1] for q in p)//4000*4000);N1=int(max(q[1] for q in p))
K=[]
for e in range(E0,E1,4000):
    for n in range(N0,N1,4000):
        b=shapely.Polygon([A.transform(*c) for c in((e,n),(e+4000,n),(e+4000,n+4000),(e,n+4000))])
        if b.intersects(G): K.append((e,n))
print(len(K))
def f(k):
    e,n=k; o=f'nid/{e}_{n}.svg'
    for p in range(6):
        if os.path.exists(o) and open(o,errors='ignore').read().rstrip().endswith('</svg>'): return k,os.path.getsize(o)
        subprocess.run(['curl','-s','-m','150','-o',o,f"{N}?service=WMS&version=1.3.0&request=GetMap&layers=Immovable_Monuments&styles=&crs=EPSG:2180&bbox={n},{e},{n+4000},{e+4000}&width=2000&height=2000&format=image/svg%2Bxml&transparent=true"])
    return k,'BLAD'
with cf.ThreadPoolExecutor(4) as ex:
    for r in ex.map(f,K): print(r,flush=True)
