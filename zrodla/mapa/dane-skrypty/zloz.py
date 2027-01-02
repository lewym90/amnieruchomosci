import numpy as np,rasterio,gzip,struct,time,json
from rasterio.vrt import WarpedVRT; from rasterio.enums import Resampling; from rasterio.transform import from_origin; from rasterio.windows import Window
PROJ="+proj=tmerc +lat_0=50.0617 +lon_0=19.9373 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m"
x0,y1,W,H=-40000,38000,10000,9800; TR=from_origin(x0,y1,10,10)
S=['S2B_34U%s_20260526_0','S2C_34U%s_20260627_0','S2C_34U%s_20250615_0','S2A_34U%s_20260729_0','S2A_34U%s_20260503_1']
for b in ('B04','B03','B02','B08'):
    t=time.time(); V=[[WarpedVRT(rasterio.open(f'tif/{s%k}_{b}.tif'),crs=PROJ,transform=TR,width=W,height=H,resampling=Resampling.cubic,src_nodata=0,nodata=0) for k in('DA','CA')] for s in S]
    out=np.zeros((H,W),np.uint16)
    for r in range(0,H,700):
        h=min(700,H-r); w=Window(0,r,W,h); A=[]
        for a,c in V:
            q=a.read(1,window=w).astype(np.float32); p=c.read(1,window=w) if True else 0; q=np.where(q==0,p,q); q[q==0]=np.nan; A.append(q)
        out[r:r+h]=np.nan_to_num(np.nanmedian(np.array(A),axis=0))
    np.save(f'm_{b}.npy',out); print(b,round(time.time()-t),np.percentile(out,[1,25,50,75,99]),(out==0).mean(),flush=True)
