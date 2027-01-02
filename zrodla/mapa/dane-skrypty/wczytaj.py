# budynki z kafli mapy, w tej samej kolejnosci i z tym samym obrotem pierscieni co w kafel.js
import gzip,struct,json,numpy as np
D='/home/claude/am-prop/zrodla/statyczne/strona/mapa/dane/'
def kafle(): return [tuple(k[:2]) for k in json.load(open(D+'indeks.json'))['kafle']]
def pole2(r): x,y=r[:,0],r[:,1]; return float((np.roll(x,1)*y-x*np.roll(y,1)).sum())
def czytaj(i,j):
    b=gzip.decompress(open(D+f'{i}_{j}.bin','rb').read()); g=struct.unpack('<8I',b[:32]); N=g[1]; a=np.frombuffer(b,'<i2',offset=32); p=(N+2)**2; d=a[p:p+g[3]]; L=[]; q=0
    for _ in range(g[2]):
        f,nr,gr,h,mh,rh=(int(v) for v in d[q:q+6]); q+=6; R=[]
        for k in range(nr):
            n=int(d[q]); r=np.cumsum(d[q+1:q+1+2*n].reshape(n,2).astype(int),axis=0); q+=1+2*n
            if n<3:
                if k==0: R.append(None)
                continue
            s=pole2(r); R.append(r if (k==0)==(s>0) else r[::-1])
        L.append((f,gr,h,mh,rh,R))
    return L
