"""Mapa świateł (budynki i ulice, 40 m/piksel) oraz przegląd warstw (80 m/piksel) dla widoku z daleka."""
import json,gzip,struct,pickle,numpy as np,shapely,duckdb
from PIL import Image
from scipy.ndimage import gaussian_filter as G
from rasterio.features import rasterize
from rasterio.transform import from_bounds
from pyproj import Transformer
OUT='/home/claude/geo/mapa-dane'
PROJ="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m"
A=Transformer.from_crs(4326,PROJ,always_xy=True)
t=gzip.decompress(open(OUT+'/teren.bin','rb').read()); x0,y0,nx,ny=struct.unpack('<iiii',t[:16]); x1=x0+(nx-1)*250; y1=y0+(ny-1)*250; print(x0,y0,x1,y1)
P=40; w=(x1-x0)//P; h=(y1-y0)//P; B=pickle.load(open('/home/claude/geo/budynki.pkl','rb')); g=np.array([b[0] for b in B],object); c=shapely.centroid(g); a=shapely.area(g); H=np.array([min(b[1],40) for b in B])
X=shapely.get_x(c);Y=shapely.get_y(c); m=np.histogram2d(Y,X,bins=[h,w],range=[[y0,y1],[x0,x1]],weights=a*(H/8)**.4)[0]/(P*P)
R=duckdb.connect(); R.execute('LOAD spatial'); L=[]
for cl,gg in R.execute("SELECT class,ST_AsWKB(geometry) FROM '/home/claude/geo/drogi.parquet' WHERE subtype='road' AND class IN ('motorway','trunk','primary','secondary','tertiary')").fetchall():
    q=shapely.transform(shapely.from_wkb(bytes(gg)),lambda k: np.column_stack(A.transform(k[:,0],k[:,1]))); L.append((q,dict(motorway=1,trunk=.9,primary=.8,secondary=.55,tertiary=.3)[cl]))
T=from_bounds(x0,y0,x1,y1,w,h); L.sort(key=lambda q:q[1]); r=rasterize(L,out_shape=(h,w),transform=T,fill=0,dtype=np.float32,all_touched=True)
m=m[::-1]; s=np.clip(m,0,1)**.62; s=.62*s+.38*G(s,1.6)+.35*G(s,5)*.8; s=s*.95+.55*G(r,.55)+.1*G(r,2)
s=np.clip(s/1.15,0,1); im=Image.fromarray((s*255).astype(np.uint8)); im.save(OUT+'/swiatla.webp',quality=82,method=6); im.save('/tmp/sw.png')
# przegląd warstw
R_=pickle.load(open('/home/claude/warstwy/pow.pkl','rb')); N=np.array(pickle.load(open('/home/claude/warstwy/nid.pkl','rb')),object); O=pickle.load(open('/home/claude/warstwy/oou_strefy.pkl','rb')); D=pickle.load(open('/home/claude/geo/granice.pkl','rb')); OB=shapely.union_all(list(D.values()))
W2,H2=(x1-x0)//50,(y1-y0)//50; T=from_bounds(x0,y0,x1,y1,W2,H2); m=np.zeros((H2,W2),np.uint8)
for b,q in ((1,shapely.union_all([R_['q1'],R_['q10']])),(2,R_['q02']),(4,R_['wal']),(8,shapely.union_all(N[shapely.area(N)>3000])),(16,O['C']),(32,O['B']),(48,O['A'])):
    if b<16: q=shapely.intersection(q,OB)
    m|=rasterize([(p,b) for p in (q.geoms if hasattr(q,'geoms') else [q]) if p.geom_type=='Polygon'],out_shape=(H2,W2),transform=T,fill=0,dtype=np.uint8)
open(OUT+'/przeglad.bin','wb').write(gzip.compress(struct.pack('<II',W2,H2)+m.tobytes(),9,mtime=0))
import os; print({f:os.path.getsize(OUT+'/'+f)//1024 for f in('swiatla.webp','przeglad.bin','teren.bin','indeks.json')})
