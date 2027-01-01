import glob,re,shapely,numpy as np,pickle,time
from shapely.geometry import Polygon
from lxml import etree
from pyproj import Transformer
PROJ="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m"
A=Transformer.from_crs(4326,PROJ,always_xy=True)
D=pickle.load(open('/home/claude/geo/granice.pkl','rb')); OB=shapely.union_all(list(D.values())).buffer(3000).simplify(200); shapely.prepare(OB)
X=OB.bounds; box=shapely.box(*X)
GML='{http://www.opengis.net/gml/3.2}'; W={}; T0=time.time()
def ring(el):
    t=np.array(''.join(el.itertext()).split(),float).reshape(-1,2); x,y=A.transform(t[:,1],t[:,0]); return np.column_stack([x,y])
for f in sorted(glob.glob('pow/*.xml')):
    n=0
    for ev,el in etree.iterparse(f,huge_tree=True,recover=True):
        if not isinstance(el.tag,str) or not el.tag.endswith('}HazardArea'): continue
        i=el.get(GML+'id') or el.get('{http://www.opengis.net/gml}id') or ''.join(el.itertext())[:30]
        i=i.split('/')[-1]
        q=[e for e in el.iter() if isinstance(e.tag,str) and e.tag.endswith('qualitativeLikelihood')]
        s=q[0].text if q and q[0].text else 'brak'
        if i in W or i.startswith('ID_Z'): el.clear(); continue
        G=[]
        for p in el.iter():
            if isinstance(p.tag,str) and p.tag.split('}')[-1] in ('Polygon','PolygonPatch'):
                ex=None; ho=[]
                for c in p:
                    k=c.tag.split('}')[-1]
                    if k in('exterior','interior'):
                        r=ring(c)
                        if len(r)>3:
                            if k=='exterior': ex=r
                            else: ho.append(r)
                if ex is not None:
                    b=shapely.box(ex[:,0].min(),ex[:,1].min(),ex[:,0].max(),ex[:,1].max())
                    if not b.intersects(box): continue
                    g=Polygon(ex,[h for h in ho if (h[:,0].max()-h[:,0].min())*(h[:,1].max()-h[:,1].min())>60]).simplify(1.0); g=shapely.make_valid(g); g=shapely.intersection(g,OB)
                    if g.area>50: G.append(g)
        if G: W[i]=(s,shapely.union_all(G)); n+=1
        else: W[i]=(s,None)
        el.clear()
    print(f,n,round(time.time()-T0),flush=True)
S={}
for i,(s,g) in W.items():
    if g is None: continue
    k='q10' if '10%' in s else 'q02' if '0,2%' in s else 'wal' if 'walu' in s else 'q1' if '1%' in s else s
    S.setdefault(k,[]).append(g)
R={}
for k,L in S.items(): R[k]=shapely.union_all(L); print(k,len(L),round(R[k].area/1e6,1),'km2; Kraków',round(R[k].intersection(D['Kraków']).area/1e6,1))
pickle.dump(R,open('pow.pkl','wb'))
