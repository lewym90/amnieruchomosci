import math,os,io,urllib.request,concurrent.futures as cf
from PIL import Image
import numpy as np
def url(z,x,y): return f"https://tiles.mapterhorn.com/{z}/{x}/{y}.webp"
def get(a):
    z,x,y=a; p=f"dem/{z}_{x}_{y}.webp"
    if os.path.exists(p): return p
    for i in range(5):
        try:
            d=urllib.request.urlopen(urllib.request.Request(url(z,x,y),headers={'User-Agent':'am-mapa/1.0'}),timeout=40).read(); open(p,'wb').write(d); return p
        except Exception as e: err=e
    print('blad',a,err)
def t(lon,lat,z):
    n=2**z; return (lon+180)/360*n, (1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
def mozaika(z,w,s,e,n):
    os.makedirs('dem',exist_ok=True)
    x0,y0=map(int,t(w,n,z)); x1,y1=map(int,t(e,s,z))
    L=[(z,x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]; print(z,len(L),'kafli',flush=True)
    with cf.ThreadPoolExecutor(12) as ex: P=list(ex.map(get,L))
    S=512; M=np.zeros(((y1-y0+1)*S,(x1-x0+1)*S),np.float32)
    for (zz,x,y),p in zip(L,P):
        a=np.asarray(Image.open(p).convert('RGB')).astype(np.float32); h=a[...,0]*256+a[...,1]+a[...,2]/256-32768
        M[(y-y0)*S:(y-y0+1)*S,(x-x0)*S:(x-x0+1)*S]=h
    np.savez(f'dem_z{z}.npz',h=M,x0=x0,y0=y0,z=z); print(M.shape,M.min(),M.max())
if __name__=='__main__':
    mozaika(12,19.36,49.56,20.76,50.38)
    mozaika(14,19.78,49.96,20.24,50.14)
