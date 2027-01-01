"""Widok z daleka: te same warstwy na jednej siatce co 50 m dla całego obszaru. Obrysy stref, linie wysokiego napięcia, nazwy warstw."""
import pickle,json,shapely,numpy as np,os,math,duckdb
from shapely import STRtree
from rasterio.features import rasterize
from rasterio.transform import from_bounds
from scipy.ndimage import distance_transform_edt as edt
from pola import pakuj,czesci,OUT,OB
from pyproj import Transformer
X0,Y0,BX,BY=-40000,-60000,100000,98000; KR=10; ST=int(os.environ.get('KROK','50')); RZ=256.
L=pickle.load(open('warstwy.pkl','rb'))
def ogolne(g):
    w,h=BX//KR,BY//KR; P=czesci(g); r=rasterize([(p,1) for p in P],out_shape=(h,w),transform=from_bounds(X0,Y0,X0+BX,Y0+BY,w,h),fill=0,dtype=np.uint8)[::-1]
    b=32; d1=edt(r).astype(np.float32); d2=edt(1-r).astype(np.float32); d=np.where(r,d1-.5,-(d2-.5))*KR; k=ST//KR; n=(h//k,w//k); d=d[k//2::k,k//2::k][:n[0],:n[1]]
    return np.clip(np.round(128+d/RZ*127),1,255).astype(np.uint8)
import sys
for nz,gs in L.items():
    if sys.argv[1:] and nz not in sys.argv[1:]: continue
    A=[ogolne(g) for g in gs]; z=pakuj(A); open(f'{OUT}/{nz}.bin','wb').write(z); print(nz,A[0].shape,len(z)//1024,'KB',flush=True)
