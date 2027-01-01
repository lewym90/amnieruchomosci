import json,subprocess,time,pickle,shapely,sys
from pyproj import Transformer
sys.path.insert(0,'/home/claude/geo')
PROJ="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m"
A=Transformer.from_crs(4326,PROJ,always_xy=True)
D=pickle.load(open('/home/claude/geo/granice.pkl','rb'))
g=json.load(open('/home/claude/amnieruchomosci/zrodla/tresc/pl.json'))['obszar']['grupy']
E=json.load(open('/home/claude/geo/etyk.json'))['elements']
N=[m for q in g[1:] for m in q['miejsca']]
def ov(q):
    for k in range(4):
        for h in ('https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass.private.coffee/api/interpreter','https://overpass.kumi.systems/api/interpreter'):
            r=subprocess.run(['curl','-s','-m','150',h,'--data-urlencode','data='+q],capture_output=True,text=True).stdout
            try: return json.loads(r)['elements']
            except Exception: time.sleep(4)
P=ov('[out:json][timeout:120];node["place"~"^(town|village|city)$"]["name"~"^('+'|'.join(N+['Luborzyca','Wawrzeńczyce','Przeginia','Kocmyrzów','Igołomia','Jerzmanowice','Iwanowice Dworskie','Iwanowice Włościańskie'])+')$"](49.60,19.40,50.40,20.72);out;')
print(len(P)); W=[]
KL={'Powiat krakowski':'Powiat Krakowski','Powiat wielicki':'Powiat Wielicki','Powiat myślenicki':'Powiat Myślenicki','Powiat bocheński':'Powiat Bocheński'}
for q in g:
    for m in q['miejsca']:
        if q['nazwa']=='Kraków':
            c=[e['center'] for e in E if e['tags'].get('admin_level')=='9' and e['tags']['name']==m]; assert len(c)==1,m; x,y=A.transform(c[0]['lon'],c[0]['lat']); W.append([m,round(x),round(y),2]); continue
        n=m.split('-')[0]; k=[p for p in P if p['tags']['name'] in (m,n) or (m=='Iwanowice' and p['tags']['name']=='Iwanowice Dworskie')]
        k=[p for p in k if D[KL[q['nazwa']]].contains(shapely.Point(*A.transform(p['lon'],p['lat'])))]
        if len(k)!=1: print('!!',m,len(k),[(p['tags'].get('place'),p['tags'].get('population'),p['lat'],p['lon']) for p in k])
        if k:
            k.sort(key=lambda p:-int(p['tags'].get('population','0') or 0)); p=k[0]; x,y=A.transform(p['lon'],p['lat']); W.append([m,round(x),round(y),1 if p['tags']['place']=='town' else 3])
json.dump(W,open('/home/claude/geo/miejsca.json','w'),ensure_ascii=False); print(len(W)); print(W)
