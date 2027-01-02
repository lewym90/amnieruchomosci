# Ziemia ze zdjec satelitarnych Sentinel-2: trzy panele obok siebie (roslinnosc, jasnosc, cieplo barwy), 10 m na piksel, 1 piksel zakladki
import numpy as np,json,os
from PIL import Image
from scipy.ndimage import gaussian_filter as GF
D='/home/claude/amnieruchomosci/zrodla/statyczne/strona/mapa/dane/'; T=np.load('T8.npy'); T=T.copy(); T[...,2]=GF(T[...,2].astype(np.float32),.55); P=np.pad(T,((2,2),(2,2),(0,0)),'edge'); s=0
for k in json.load(open(D+'indeks.json'))['kafle']:
    i,j=k[:2]; c=(i*2000+40000)//10+2; r=(38000-(j+1)*2000)//10+2; a=P[r-1:r+201,c-1:c+201]; m=np.hypot(i+.5,j+.5)*2; f=f'z/z_{i}_{j}.webp'
    Image.fromarray(np.concatenate([a[...,q] for q in range(3)],1)).save(f,quality=52 if m<12 else 34,method=6); s+=os.path.getsize(f)
print(s//1024,'KB')
