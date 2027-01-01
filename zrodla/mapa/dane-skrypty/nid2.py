import re,glob,os,shapely,numpy as np,pickle,collections
from shapely.geometry import Polygon
from pyproj import Transformer
PROJ="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m"
A=Transformer.from_crs(2180,PROJ,always_xy=True)
tok=re.compile(r'([MmLlHhVvZzCc])|(-?(?:\d+\.\d*|\.\d+|\d+)(?:e-?\d+)?)')
lit=collections.Counter(); W={}
def par(d):
    R=[];cur=None;x=y=0;cmd=None;nums=[]
    for a,b in tok.findall(d):
        if a:
            cmd=a; lit[a]+=1; nums=[]
            if a in 'zZ' and cur: x,y=cur[0]
            continue
        nums.append(float(b))
        if cmd in 'Mm' and len(nums)==2:
            x,y=(nums if cmd=='M' else (x+nums[0],y+nums[1])); cur=[(x,y)]; R.append(cur); nums=[]; cmd='L' if cmd=='M' else 'l'
        elif cmd in 'Ll' and len(nums)==2:
            x,y=(nums if cmd=='L' else (x+nums[0],y+nums[1])); cur.append((x,y)); nums=[]
        elif cmd in 'Hh': x=nums[0] if cmd=='H' else x+nums[0]; cur.append((x,y)); nums=[]
        elif cmd in 'Vv': y=nums[0] if cmd=='V' else y+nums[0]; cur.append((x,y)); nums=[]
    return R
pkt=0
for f in glob.glob('nid/*.svg'):
    e,n=map(int,os.path.basename(f)[:-4].split('_')); t=open(f).read(); D=dict(re.findall(r'<path id="([^"]+)" d="([^"]+)"',t))
    for i,c in re.findall(r'<use xlink:href="#([^"]+)" id="[^"]+" class="[^"]*?(a|b|c)"',t):
        if c!='a': continue
        r=[q for q in par(D[i]) if len(q)>3]
        if not r: pkt+=1; continue
        P=[Polygon([A.transform(e+x*2,n+4000-y*2) for x,y in q]) for q in r]; g=shapely.make_valid(P[0])
        for q in P[1:]: g=shapely.symmetric_difference(g,shapely.make_valid(q))
        c=g.centroid; W.setdefault((round(c.x),round(c.y),round(g.area)),g)
print('litery',lit,'poligony',len(W),'pominięte',pkt)
G=list(W.values()); a=np.array([g.area for g in G]); print(np.percentile(a,[1,10,25,50,75,90,95,99,100]).round()); print('>5ha',(a>50000).sum(),'>1ha',(a>10000).sum(),'<20 m2',(a<20).sum())
pickle.dump(G,open('nid.pkl','wb'))
