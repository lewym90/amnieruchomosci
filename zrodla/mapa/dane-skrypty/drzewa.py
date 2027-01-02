# Drzewa w miescie tam, gdzie zdjecie satelitarne widzi korony: poza lasami i parkami z OSM (te maja juz swoje), poza budynkami, woda i ulicami
import numpy as np,pickle,shapely,duckdb,json,gzip,os,struct
from shapely import STRtree
from rasterio.features import rasterize; from rasterio.transform import from_origin
from pyproj import Transformer
PROJ="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m"; A=Transformer.from_crs(4326,PROJ,always_xy=True)
tr=lambda g: shapely.transform(g,lambda c: np.column_stack(A.transform(c[:,0],c[:,1])))
x0,x1,y0,y1=-16000,18000,-16000,14000; c0=(x0+40000)//10; r0=(38000-y1)//10; W=(x1-x0)//10; H=(y1-y0)//10
R,G,N=[np.load(f'm_{b}.npy',mmap_mode='r')[r0:r0+H,c0:c0+W].astype(np.float32) for b in('B04','B03','B08')]
nd=(N-R)/(N+R+1); t=np.clip((nd-.58)/.22,0,1)*np.clip((760-G)/240,0,1)
TR=from_origin(x0,y1,10,10); D=duckdb.connect(); D.execute('LOAD spatial'); g='/home/claude/geo/'
def wez(sql): 
    o=[]
    for (q,) in D.execute(sql).fetchall():
        q=shapely.make_valid(tr(shapely.from_wkb(bytes(q))))
        if q.bounds[0]<x1 and q.bounds[2]>x0 and q.bounds[1]<y1 and q.bounds[3]>y0: o.append(q)
    return o
P="ST_GeometryType(geometry) IN ('POLYGON','MULTIPOLYGON')"
ziel=wez(f"SELECT ST_AsWKB(geometry) FROM '{g}ziemia.parquet' WHERE {P} AND subtype='forest'")+wez(f"SELECT ST_AsWKB(geometry) FROM '{g}zielen.parquet' WHERE {P} AND (class IN ('park','garden','cemetery','grave_yard','common','recreation_ground','golf_course') OR subtype IN ('park','cemetery'))")
woda=wez(f"SELECT ST_AsWKB(geometry) FROM '{g}woda.parquet' WHERE {P}")
dr=[q.buffer(7) for q in wez(f"SELECT ST_AsWKB(geometry) FROM '{g}drogi.parquet' WHERE subtype='road' AND class IN ('motorway','trunk','primary','secondary')")]
m=rasterize([(q,1) for q in ziel if q.area>2500]+[(q,1) for q in woda],out_shape=(H,W),transform=TR,fill=0,dtype=np.uint8); t[m>0]=0
print('korony w miescie',(t>.3).mean(),flush=True)
B=[b[0] for b in pickle.load(open(g+'budynki.pkl','rb'))]; B=np.array(B,object); cx=shapely.get_x(shapely.centroid(B)); cy=shapely.get_y(shapely.centroid(B)); B=B[(cx>x0)&(cx<x1)&(cy>y0)&(cy<y1)]; T=STRtree(B); Td=STRtree(dr)
rng=np.random.default_rng(7); rr,cc=np.nonzero(rng.random(t.shape)<t*.62); X=x0+(cc+rng.random(len(cc)))*10; Y=y1-(rr+rng.random(len(rr)))*10; V=t[rr,cc]
pt=shapely.points(X,Y); bad=np.zeros(len(X),bool); bad[T.query(pt,predicate='dwithin',distance=2.6)[0]]=True; bad[Td.query(pt,predicate='intersects')[0]]=True; X,Y,V=X[~bad],Y[~bad],V[~bad]; print('drzew',len(X),'odrzuconych',bad.sum(),flush=True)
sz=np.clip(58+V*34+rng.normal(0,13,len(X)),40,125); os.makedirs('d',exist_ok=True); L=[]; s=0
idx={(k[0],k[1]) for k in json.load(open('/home/claude/amnieruchomosci/zrodla/statyczne/strona/mapa/dane/indeks.json'))['kafle']}
ki=np.floor(X/2000).astype(int); kj=np.floor(Y/2000).astype(int)
for i,j in sorted(set(zip(ki,kj))):
    if (i,j) not in idx: continue
    q=np.nonzero((ki==i)&(kj==j))[0]
    if len(q)<30: continue
    if len(q)>2800: q=rng.choice(q,2800,replace=False)
    else: q=rng.permutation(q)
    a=np.empty((len(q),3),'<i2'); a[:,0]=np.round((X[q]-(i+.5)*2000)*10); a[:,1]=np.round((Y[q]-(j+.5)*2000)*10); a[:,2]=np.round(sz[q]); open(f'd/d_{i}_{j}.bin','wb').write(gzip.compress(a.T.tobytes(),9,mtime=0)); L.append([int(i),int(j)]); s+=os.path.getsize(f'd/d_{i}_{j}.bin')
json.dump(L,open('d/lista.json','w')); print(len(L),'kafli',s//1024,'KB')
