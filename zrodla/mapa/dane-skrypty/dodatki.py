import pickle,json,shapely,numpy as np,duckdb,math
from shapely.ops import linemerge
from pyproj import Transformer
from pola import OUT,OB
A=Transformer.from_crs(4326,"+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +ellps=GRS80",always_xy=True); tr=lambda g: shapely.transform(g,lambda c: np.column_stack(A.transform(c[:,0],c[:,1])))
L=pickle.load(open('warstwy.pkl','rb')); c=duckdb.connect(); c.execute("LOAD spatial"); OBb=OB.buffer(2500)
# linie wysokiego napięcia: 110 kV i więcej, wierzchołek = słup
R=c.execute("SELECT source_tags,ST_AsWKB(geometry) FROM '/home/claude/geo/infra.parquet' WHERE class='power_line'").fetchall(); W={}
for t,g in R:
    t=t or {}; 
    if t.get('line') in ('bay','busbar'): continue
    v=max([int(x) for x in (t.get('voltage') or '0').split(';') if x.isdigit()] or [0])
    if v<110000: continue
    g=tr(shapely.from_wkb(bytes(g)))
    if g.intersects(OBb): W.setdefault(v//1000,[]).append(g)
out=[]
for v,ls in W.items():
    m=linemerge([l for l in ls if l.geom_type=='LineString']); ls=list(m.geoms) if hasattr(m,'geoms') else [m]
    for l in ls:
        if l.length<150: continue
        out.append([v,[int(round(q)) for p in l.coords for q in p[:2]]])
    print(v,'kV',len(ls),'odcinków',round(sum(l.length for l in ls)/1000),'km')
json.dump(out,open(OUT+'/linie.json','w'),separators=(',',':')); print('punktów',sum(len(o[1])//2 for o in out))
# obrysy do świetlnych kurtyn
def obr(g,t): return [[int(round(q)) for p in r.simplify(t).exterior.coords[:-1] for q in p] for r in (g.geoms if hasattr(g,'geoms') else [g]) if r.geom_type=='Polygon' and r.area>5e3]
Z={'lotnisko':[obr(g,4) for g in L['lotnisko']],'kopalnia':obr(L['grunt'][2],3)}; json.dump(Z,open(OUT+'/strefy.json','w'),separators=(',',':')); print({k:[len(x) for x in v] for k,v in Z.items()})
# nazwy rzek w miejscach, gdzie płyną przez teren zalewowy
N=[]
for n,ile in (('Wisła',9),('Rudawa',3),('Prądnik',3),('Białucha',1),('Wilga',2),('Dłubnia',3),('Serafa',2),('Skawinka',2),('Raba',6),('Drwina Długa',1),('Sanka',1),('Szreniawa',2),('Stradomka',2),('Drwinka',1),('Sudoł',1),('Krzeszówka',1)):
    q=[tr(shapely.from_wkb(bytes(g))) for (g,) in c.execute("SELECT ST_AsWKB(geometry) FROM '/home/claude/geo/woda.parquet' WHERE ST_GeometryType(geometry)='LINESTRING' AND n=?",[n]).fetchall()]
    q=[l for l in q if l.intersects(OB)]
    if not q: print('brak',n); continue
    m=linemerge(q) if len(q)>1 else q[0]; ls=sorted((list(m.geoms) if hasattr(m,'geoms') else [m]),key=lambda l:-l.length); l=ls[0].intersection(OB); l=max(l.geoms,key=lambda z:z.length) if hasattr(l,'geoms') else l
    for k in range(ile):
        p=l.interpolate((k+.5)/ile,normalized=True); N.append([n,round(p.x),round(p.y)])
x,y=A.transform(19.7848,50.0777); xb,yb=A.transform(20.4175,49.9692); kc=L['grunt'][2].representative_point()
json.dump({'powodz':N,'lotnisko':[['@lotnisko',round(x),round(y)]],'grunt':[['@wieliczka',round(kc.x),round(kc.y)],['@bochnia',round(xb),round(yb)]]},open(OUT+'/nazwy.json','w'),ensure_ascii=False,separators=(',',':')); print(len(N),N[:12],x,y,xb,yb)
W=pickle.load(open('sopo.pkl','rb')); G=pickle.load(open('/home/claude/geo/gminy.json','rb')) if False else None
D=pickle.load(open('/home/claude/geo/granice.pkl','rb'))
for n,g in D.items():
    shapely.prepare(g); print(n,'osuwisk',sum(shapely.intersects(g,x) for x in W['ObservedEvent'].values()),'zagrożonych',sum(shapely.intersects(g,x) for x in W['HazardArea'].values()))
