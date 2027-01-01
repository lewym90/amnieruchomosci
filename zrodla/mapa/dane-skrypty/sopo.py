"""Osuwiska i tereny zagrożone ruchami masowymi: PIG-PIB, SOPO, oficjalna usługa pobierania INSPIRE (WFS)."""
import subprocess,re,pickle,shapely,numpy as np,os,concurrent.futures as cf
from pyproj import Transformer
B="https://inspire.pgi.gov.pl/ows/services/org.2.2cdb57ed-6490-4a04-af42-a030bb52cc2c_wfs?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature"
P="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +ellps=GRS80"; A=Transformer.from_crs(4258,P,always_xy=True); Z=Transformer.from_crs(P,4258,always_xy=True)
D=pickle.load(open('/home/claude/geo/granice.pkl','rb')); G=shapely.union_all(list(D.values())); x0,y0,x1,y1=G.bounds; lo0,la0=Z.transform(x0,y0); lo1,la1=Z.transform(x1,y1)
K=[]; s=.1; import math
for a in np.arange(math.floor(la0*10)/10,la1,s):
    for o in np.arange(math.floor(lo0*10)/10,lo1,s):
        xs,ys=A.transform([o,o+s,o+s,o],[a,a,a+s,a+s]); 
        if shapely.Polygon(zip(xs,ys)).intersects(G):
            for t in ('ObservedEvent','HazardArea'): K.append((t,round(float(a),3),round(float(o),3)))
def f(k):
    t,a,o=k; n=f'sopo/{t}_{a}_{o}.xml'
    for p in range(5):
        if os.path.exists(n) and '</wfs:FeatureCollection>' in open(n,errors='ignore').read()[-200:]: return k,'ok'
        subprocess.run(['curl','-s','-m','180','-o',n,f"{B}&TYPENAMES=nz-core:{t}&BBOX={a},{o},{a+s:.3f},{o+s:.3f},urn:ogc:def:crs:EPSG::4258&COUNT=20000"])
    return k,'BLAD'
if __name__=='__main__':
    print(len(K),flush=True)
    with cf.ThreadPoolExecutor(3) as ex: R=list(ex.map(f,K)); print([r for r in R if r[1]!='ok'])
    W={}
    for t in ('ObservedEvent','HazardArea'):
        M={}
        for k in K:
            if k[0]!=t: continue
            s_=open(f'sopo/{t}_{k[1]}_{k[2]}.xml').read()
            for m in re.split(r'<wfs:member>',s_)[1:]:
                i=re.search(r'gml:id="([^"]+)"',m)[1]
                if i in M: continue
                g=[]
                for pp in re.split(r'<gml:(?:PolygonPatch|Polygon)[ >]',m)[1:]:
                    e=re.search(r'<gml:exterior>.*?<gml:posList[^>]*>(.*?)</gml:posList>',pp,re.S)
                    if not e: continue
                    def r(q): v=np.array(q.split(),float).reshape(-1,2); x,y=A.transform(v[:,1],v[:,0]); return list(zip(x,y))
                    h=[r(q) for q in re.findall(r'<gml:interior>.*?<gml:posList[^>]*>(.*?)</gml:posList>',pp,re.S)]
                    g.append(shapely.make_valid(shapely.Polygon(r(e[1]),h)))
                if g: M[i]=shapely.union_all(g)
        W[t]=M; a=np.array([g.area for g in M.values()]); print(t,len(M),'ha',round(a.sum()/1e4),np.percentile(a,[5,50,95]).round() if len(a) else '')
    pickle.dump(W,open('sopo.pkl','wb'))
