import json,subprocess,time,pickle,shapely,os,collections
from shapely.geometry import LineString,Point
from pyproj import Transformer
A=Transformer.from_crs(4326,"+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m",always_xy=True)
F='/home/claude/geo/czesci.json'
if not os.path.exists(F):
    q='[out:json][timeout:180];area["name"="Kraków"]["admin_level"="8"]->.a;(node["place"~"^(suburb|quarter|neighbourhood|village|hamlet|locality)$"]["name"](area.a);way["waterway"~"^(river|stream|canal)$"]["name"](area.a);way["place"]["name"](area.a);relation["place"]["name"](area.a););out geom;'
    for k in range(6):
        ok=False
        for h in ('https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass.private.coffee/api/interpreter','https://overpass.kumi.systems/api/interpreter'):
            r=subprocess.run(['curl','-s','-m','190',h,'--data-urlencode','data='+q],capture_output=True,text=True).stdout
            try: e=json.loads(r)['elements']; assert len(e)>100; json.dump(e,open(F,'w')); ok=True; break
            except Exception as x: time.sleep(3)
        if ok: break
E=json.load(open(F)); D=pickle.load(open('/home/claude/geo/dzielnice.pkl','rb')); M=collections.defaultdict(list); R=collections.defaultdict(dict)
for e in E:
    t=e['tags']
    if e['type']=='node': 
        p=Point(A.transform(e['lon'],e['lat']))
        for n,d in D.items():
            if d.contains(p): M[n].append((t['place'],t['name']))
    elif 'waterway' in t:
        l=LineString([A.transform(q['lon'],q['lat']) for q in e['geometry']])
        for n,d in D.items():
            q=l.intersection(d.buffer(-20)).length
            if q>60: R[n][t['name']]=R[n].get(t['name'],0)+q
for n in D: print('##',n,'\n  ',', '.join(f"{b}[{a[0]}]" for a,b in sorted(set(M[n]))),'\n   WODA:',{k:round(v) for k,v in sorted(R[n].items(),key=lambda x:-x[1]) if v>250})
