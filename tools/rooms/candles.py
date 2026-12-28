# python candles.py <painted study.webp> <out.webp>: takes the three painted flames out of the study picture: fills them from the sky around, leaving wax and wicks
import sys
import numpy as np
from PIL import Image
im=Image.open(sys.argv[1]).convert('RGB'); a=np.array(im).astype(np.float32)
x0,y0,x1,y1=980,600,1215,760; c=a[y0:y1,x0:x1].copy(); h,w=c.shape[:2]; Y,X=np.mgrid[y0:y1,x0:x1]
hole=np.zeros((h,w),bool); wall=np.zeros((h,w),bool)
for x,y,t,cl,cr,ct in [(1031,710,38,1019.5,1040,715.5),(1094.5,683,45,1084.5,1105,688.5),(1162,716,37,1152,1173,722)]:
    R=t*.66
    hole|=((X-x)**2+(Y-(y-t*.45))**2<R*R)&(Y<ct+3)
    wall|=(X>=cl)&(X<=cr)&(Y>=ct-1)&(Y<ct+60)      # the wax gives no colour to the fill
hole&=~wall
f=c.copy(); f[hole]=np.median(c[~hole&~wall],0)
k=(~wall).astype(np.float32)[...,None]
for it in range(6000):
    p=np.pad(f*k,((1,1),(1,1),(0,0)),'edge'); q=np.pad(k,((1,1),(1,1),(0,0)),'edge')
    n=(p[:-2,1:-1]+p[2:,1:-1]+p[1:-1,:-2]+p[1:-1,2:])/np.maximum(q[:-2,1:-1]+q[2:,1:-1]+q[1:-1,:-2]+q[1:-1,2:],1)
    f[hole]=n[hole]
rng=np.random.default_rng(1); f[hole]+=rng.normal(0,.8,(hole.sum(),1))
from scipy.ndimage import gaussian_filter as G, binary_dilation as D
soft=D(hole,iterations=8)&~D(wall,iterations=2); m=G(soft.astype(np.float32),2)[...,None]*soft[...,None]; f=f*(1-m)+np.dstack([G(f[...,i],4) for i in range(3)])*m
rng=np.random.default_rng(1); f[soft]+=rng.normal(0,.8,(soft.sum(),1))
# keep the wicks: the dark dots just above each candle
for x,y in [(1031,710),(1094.5,683),(1162,716)]:
    m=np.clip(1.6-np.abs(X-x),0,1)*((Y>=y)&(Y<=y+6)); m=m[...,None]*.75
    f=f*(1-m)+np.array([48,30,26])*m*1.0
a[y0:y1,x0:x1]=f
out=Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8))

out.save(sys.argv[2], quality=88, method=6)
