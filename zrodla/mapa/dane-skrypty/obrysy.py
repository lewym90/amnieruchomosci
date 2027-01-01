import json,subprocess,time,pickle,shapely,os
from shapely.geometry import LineString
from shapely.ops import polygonize
from pyproj import Transformer
A=Transformer.from_crs(4326,"+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m",always_xy=True)
t=json.load(open('/home/claude/amnieruchomosci/zrodla/tresc/pl.json'))['obszar']['grupy']; F='/home/claude/geo/gminy.json'
if not os.path.exists(F):
    q='[out:json][timeout:180];area["name"~"^powiat (krakowski|wielicki|myślenicki|bocheński)$"]["admin_level"="6"]->.a;relation["boundary"="administrative"]["admin_level"="7"](area.a);out geom;'
    for k in range(6):
        for h in ('https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass.private.coffee/api/interpreter','https://overpass.kumi.systems/api/interpreter'):
            r=subprocess.run(['curl','-s','-m','190',h,'--data-urlencode','data='+q],capture_output=True,text=True).stdout
            try: e=json.loads(r)['elements']; print(len(e)); assert len(e)>=38; json.dump(e,open(F,'w')); break
            except Exception as x: print(h,str(x)[:60],r[:80].replace('\n',' ')); time.sleep(3)
        else: continue
        break
D=pickle.load(open('/home/claude/geo/dzielnice.pkl','rb')); G={}
for e in json.load(open(F)):
    n=e['tags']['name'].replace('gmina ','')
    L=[LineString([A.transform(p['lon'],p['lat']) for p in m['geometry']]) for m in e['members'] if m['type']=='way' and m.get('role')!='inner' and len(m['geometry'])>1]
    P=list(polygonize(shapely.unary_union(L)));  G[n]=shapely.union_all(P+([G[n]] if n in G else []))
W={}; brak=[]
for g in t:
    for m in g['miejsca']:
        p=D.get(m) if g['nazwa']=='Kraków' else G.get(m)
        if p is None: brak.append(m); continue
        q=p.simplify(20 if g['nazwa']=='Kraków' else 40)
        if q.geom_type!='Polygon': q=max(q.geoms,key=lambda a:a.area)
        c=p.centroid; x0,y0,x1,y1=p.bounds
        W[m]=[round(c.x),round(c.y),round(max(x1-x0,y1-y0)),[v for pt in q.exterior.coords[:-1] for v in (round(pt[0]),round(pt[1]))]]
print('brak',brak,'| nadmiar',set(G)-set(W)); s=json.dumps(W,ensure_ascii=False,separators=(',',':')); print(len(s)//1024,'KB',len(W)); open('/home/claude/amnieruchomosci/zrodla/statyczne/strona/mapa/dane/obrysy.json','w').write(s)
