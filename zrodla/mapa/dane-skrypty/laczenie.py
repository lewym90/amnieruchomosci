"""Łączy budynki: obrys z OSM (XII 2026), wysokość z danych państwowych (GUGiK przez EUBUCCO)."""
import duckdb, numpy as np, shapely, time, json, pickle
from shapely import STRtree
from pyproj import Transformer
T0=time.time(); log=lambda *a: print(round(time.time()-T0),*a,flush=True)
PROJ="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m"
A=Transformer.from_crs(4326,PROJ,always_xy=True); L=Transformer.from_crs(3035,PROJ,always_xy=True)
def tr(g,t): return shapely.transform(g,lambda c: np.column_stack(t.transform(c[:,0],c[:,1])))
c=duckdb.connect(); c.execute("LOAD spatial")
div=c.execute("SELECT n,ST_AsWKB(geometry) g FROM 'div.parquet' WHERE subtype='county' AND class='land' AND n IN ('Kraków','Powiat Krakowski','Powiat Wielicki','Powiat Myślenicki','Powiat Bocheński','powiat krakowski','powiat wielicki','powiat myślenicki','powiat bocheński')").fetchall()
D={n:tr(shapely.from_wkb(bytes(g)),A) for n,g in div}; log({k:round(v.area/1e6) for k,v in D.items()})
OB=shapely.union_all(list(D.values())); shapely.prepare(OB); KR=D['Kraków']; shapely.prepare(KR)
pickle.dump(D,open('granice.pkl','wb'))
# OSM
r=c.execute("SELECT height,num_floors,min_height,roof_shape,roof_height,class,has_parts,ST_AsWKB(geometry) w,id FROM 'bud.parquet' WHERE src IN ('OpenStreetMap','Esri Community Maps') AND coalesce(is_underground,false)=false").fetchnumpy()
g=tr(shapely.from_wkb([bytes(x) for x in r['w']]),A); k=shapely.contains(OB,shapely.centroid(g)); 
O=dict(g=shapely.make_valid(g[k]),fl=np.ma.filled(r['num_floors'].astype(float),np.nan)[k],h=np.ma.filled(r['height'].astype(float),np.nan)[k],cl=r['class'][k],parts=np.ma.filled(r['has_parts'],False)[k].astype(bool),id=r['id'][k]); log('OSM',k.sum())
# państwowe
r=c.execute("SELECT height::DOUBLE h,floors::DOUBLE f,geometry_source s,ST_AsWKB(geometry) g FROM 'PL21.parquet' WHERE region_id IN ('PL213','PL214','PL217','PL219') AND geometry_source IN ('gov-poland','osm')").fetchnumpy()
g=tr(shapely.from_wkb([bytes(x) for x in r['g']]),L); k=shapely.contains(OB,shapely.centroid(g)); gg=shapely.make_valid(g[k]); gh=r['h'][k].astype(float); gs=(r['s'][k]=='gov-poland'); log('EUBUCCO',k.sum(),'panstwowe',gs.sum())
G,GH=gg[gs],gh[gs]; E,EH=gg[~gs],gh[~gs]
oa=shapely.area(O['g']); ga=shapely.area(G)
t=STRtree(O['g']); i,j=t.query(G,predicate='intersects'); ia=shapely.area(shapely.intersection(G[i],O['g'][j])); log('przeciecia',len(i))
n=len(O['g']); sw=np.bincount(j,ia,n); sh=np.bincount(j,ia*GH[i],n); pokr=sw/np.maximum(oa,1)
H=np.where(pokr>0.3,sh/np.maximum(sw,1e-6),np.nan)
# rozrzut wysokości w obrysie OSM -> bierz bryły państwowe
dobre=ia>0.5*ga[i]; mx=np.full(n,-1e9); mn=np.full(n,1e9); np.maximum.at(mx,j[dobre],GH[i[dobre]]); np.minimum.at(mn,j[dobre],GH[i[dobre]]); cnt=np.bincount(j[dobre],minlength=n)
rozbij=(cnt>=2)&(pokr>0.8)&(mx-mn>1.5)
gov_ov=np.bincount(i,ia,len(G))/np.maximum(ga,1)
log('rozbite',rozbij.sum(),'pomiar dla',np.isfinite(H).mean())
kr_g=shapely.contains(KR,shapely.centroid(G)); log('panstwowe bez OSM: Krakow',((gov_ov<0.2)&kr_g).sum(),'z',kr_g.sum(),' okolice',((gov_ov<0.2)&~kr_g).sum(),'z',(~kr_g).sum())
# szacunki tylko dla tych bez pomiaru
i2,j2=STRtree(E).query(shapely.centroid(O['g']),predicate='within'); est=np.full(n,np.nan); est[i2]=EH[j2]
fl=O['fl']; hf=fl*3.1+1.2; zr=np.full(n,1,np.uint8)
nowy=np.isfinite(hf)&np.isfinite(H)&(fl>=4)&(hf>1.6*H); H[nowy]=hf[nowy]; zr[nowy]=2; log('nowsze niz pomiar',nowy.sum())
b=~np.isfinite(H); zr[b]=3; a=b&np.isfinite(hf); H[a]=hf[a]; zr[a]=2; b=~np.isfinite(H); a=b&np.isfinite(est); H[a]=est[a]; b=~np.isfinite(H); H[b]=np.where(oa[b]<60,3.0,5.5)
W=[];
for idx in np.nonzero(~rozbij)[0]: W.append((O['g'][idx],float(H[idx]),int(zr[idx]),bool(O['parts'][idx])))
par=np.zeros(len(G),bool); par[np.unique(i[dobre&rozbij[j]])]=True
dod=par|((gov_ov<0.2)&~kr_g)
for idx in np.nonzero(dod)[0]: W.append((G[idx],float(GH[idx]),1,False))
log('razem',len(W)); ar=np.array([w[0].area for w in W]); z=np.array([w[2] for w in W]); ck=shapely.contains(KR,shapely.centroid(np.array([w[0] for w in W],object)))
for nn,m in (('Krakow',ck),('okolice',~ck)): print(nn,m.sum(),'zmierzone % sztuk',round((z[m]==1).mean()*100,1),'% powierzchni',round(ar[m&(z==1)].sum()/ar[m].sum()*100,1),'z pieter',round(ar[m&(z==2)].sum()/ar[m].sum()*100,1))
pickle.dump(W,open('budynki.pkl','wb'))
