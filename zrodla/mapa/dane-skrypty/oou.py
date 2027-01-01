import re,shapely,pickle,json,numpy as np
from shapely.geometry import Polygon,LineString
from pyproj import Transformer
PROJ="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m"
A=Transformer.from_crs(2180,PROJ,always_xy=True)
P=[(int(n),l,float(y),float(x)) for n,l,y,x in re.findall(r'\b(\d{4,5})\s+([A-C]|[a-z]\w*)\s+(5\d{5}\.\d{3})\s+(2\d{5}\.\d{3})',open('z4.txt').read())]
print(len(P)); P.sort(); 
import collections
print(collections.Counter(p[1] for p in P)); 
num=[p[0] for p in P]; print(num[0],num[-1],'braki',[a for a,b in zip(num,num[1:]) if b!=a+1][:20],'duble',len(num)-len(set(num)))
# rozdziel na ciągi: zmiana litery albo skok > 600 m
C=[[P[0]]]
for a,b in zip(P,P[1:]):
    d=np.hypot(a[2]-b[2],a[3]-b[3])
    if a[1]!=b[1] or d>400: C.append([])
    C[-1].append(b)
for c in C:
    g=[(p[2],p[3]) for p in c]; z=np.hypot(g[0][0]-g[-1][0],g[0][1]-g[-1][1]); print(c[0][0],c[-1][0],c[0][1],len(c),'domkniecie m',round(z),'pole km2',round(Polygon(g).area/1e6,2) if len(g)>3 else '')
pickle.dump(C,open('oou.pkl','wb'))
