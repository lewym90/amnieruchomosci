import re,shapely,json,numpy as np,pickle
from shapely.geometry import Polygon
from pyproj import Transformer
PROJ="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m"
A=Transformer.from_crs(2180,PROJ,always_xy=True)
W=[(int(n),l,float(y),float(x)) for n,l,y,x in re.findall(r'\b(\d{4,5})\s+([ABCL])\s+(5\d{5}\.\d{3})\s+(2\d{5}\.\d{3})',open('z4.txt').read())]
R={}
for l in 'ABCL':
    q=[w for w in W if w[1]==l]; q.sort(key=lambda w:w[0]); R[l]=q; print(l,len(q),q[0][0],q[-1][0],'domkn.',round(np.hypot(q[0][2]-q[-1][2],q[0][3]-q[-1][3])))
P={l:shapely.make_valid(Polygon([A.transform(w[2],w[3]) for w in R[l]])) for l in R}
for l,p in P.items(): print(l,p.geom_type,round(p.area/1e6,2))
def duze(g): return shapely.union_all([x for x in (g.geoms if hasattr(g,'geoms') else [g]) if x.geom_type=='Polygon' and x.area>3000])
SA=duze(P['A']-P['L']); SB=duze(P['B']-P['A']-P['L']); SC=duze(P['C']-P['B']-P['A']-P['L'])
S=dict(A=SA,B=SB,C=SC,lotnisko=P['L'])
for k,g in S.items(): print(k,g.geom_type,round(g.area/1e6,2),[round(b) for b in g.bounds])
pickle.dump(S,open('oou_strefy.pkl','wb'))
D=pickle.load(open('/home/claude/geo/granice.pkl','rb'))
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as p
f,a=p.subplots(figsize=(18,7))
for k,c in dict(lotnisko='#bbb',C='#e6b',B='#9e9',A='#fb8').items():
    g=S[k]
    for q in (g.geoms if hasattr(g,'geoms') else [g]):
        if q.geom_type=='Polygon': a.fill(*q.exterior.xy,color=c); [a.fill(*r.xy,color='w') for r in q.interiors]
a.plot(*D['Kraków'].exterior.xy,'k-',lw=1); a.set_xlim(-16000,1500); a.set_ylim(-1500,6500); a.set_aspect('equal'); p.savefig('oou.png',dpi=70)
