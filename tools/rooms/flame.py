"""Simulates a small campfire in 3D (buoyant burning gas, incompressible, MacCormack advection) and saves the light it gives off as seen from the front.
python flame.py <cells across> <frames> <out.npy>. Needs torch and scipy. Sizes in metres, seconds."""
import sys, time, math, numpy as np, torch, torch.nn.functional as F
from scipy.fft import dctn, idctn
torch.set_num_threads(4); torch.set_grad_enabled(False); torch.manual_seed(3)
nx = int(sys.argv[1]); frames = int(sys.argv[2]); out = sys.argv[3]; WX, WY, WZ = .72, .48, 1.32; h = WX/nx; ny = round(WY/h); nz = round(WZ/h); FPS = 24; SUB = max(2, round(nx/40)); dt = 1/FPS/SUB; WARM = 30
z, y, x = torch.meshgrid(torch.arange(nz)+.5, torch.arange(ny)+.5, torch.arange(nx)+.5, indexing='ij'); X = x*h-WX/2; Yy = y*h-WY/2; Z = z*h
size = torch.tensor([nx, ny, nz]).view(3, 1, 1, 1); base = torch.stack([x, y, z])
v = torch.zeros(3, nz, ny, nx); q = torch.zeros(2, nz, ny, nx) # q: fuel left (1 fresh, 0 burnt out), heat
def samp(f, p): return F.grid_sample(f[None], (p/size*2-1).permute(1, 2, 3, 0)[None], mode='bilinear', padding_mode='border', align_corners=False)[0]
def advect(f, v):
    s = v*(dt/h); p = base-s; a = samp(f, p); b = samp(a, base+s); r = a+.5*(f-b)
    m = F.max_pool3d(f[None], 3, 1, 1)[0]; n = -F.max_pool3d(-f[None], 3, 1, 1)[0]; return torch.minimum(torch.maximum(r, samp(n, p)), samp(m, p)) # keep it sharp without new extremes
ks = [2-2*np.cos(np.pi*np.arange(n)/n) for n in (nz, ny, nx)]; L = (ks[0][:, None, None]+ks[1][None, :, None]+ks[2][None, None, :]).astype('f4'); L[0, 0, 0] = 1
d = lambda f, a: (torch.roll(f, -1, a)-torch.roll(f, 1, a))/2
def project(v):
    # face velocities, so the pressure really takes out all of the divergence
    fx = F.pad((v[0][..., 1:]+v[0][..., :-1])/2, (1, 1)); fy = F.pad((v[1][:, 1:]+v[1][:, :-1])/2, (0, 0, 1, 1)); fz = F.pad((v[2][1:]+v[2][:-1])/2, (0, 0, 0, 0, 1, 1)); 
    dv = (fx[..., 1:]-fx[..., :-1])+(fy[:, 1:]-fy[:, :-1])+(fz[1:]-fz[:-1])
    p = torch.from_numpy(idctn(-dctn(dv.numpy(), type=2, workers=4)/L, type=2, workers=4).astype('f4'))
    P = F.pad(p[None, None], (1,)*6, mode='replicate')[0, 0]; v[0] -= (P[1:-1, 1:-1, 2:]-P[1:-1, 1:-1, :-2])/2; v[1] -= (P[1:-1, 2:, 1:-1]-P[1:-1, :-2, 1:-1])/2; v[2] -= (P[2:, 1:-1, 1:-1]-P[:-2, 1:-1, 1:-1])/2; return v
# where it burns: a ragged ring of spots between the logs
spots = [(0, 0, .085), (.10, .03, .055), (-.10, .02, .06), (.05, -.08, .05), (-.05, -.07, .05), (.02, .09, .05), (-.15, -.01, .035), (.16, -.02, .03)]
walls = torch.clamp(torch.minimum(torch.minimum(X+WX/2, WX/2-X), torch.minimum(Yy+WY/2, WY/2-Yy))/(4*h), 0, 1)*torch.clamp((WZ-Z)/(.25), 0, 1)
E = []; t0 = time.time(); t = 0.
for f in range(-WARM, frames):
    for _ in range(SUB):
        t += dt; src = torch.zeros_like(X)
        for i, (a, b, r) in enumerate(spots):
            k = .72+.28*math.sin(t*(3.1+i*.83)+i*2.1)+.2*math.sin(t*(8.7+i*1.3)+i); R = ((X-a-.012*math.sin(t*5+i))**2+(Yy-b)**2)**.5/(r*max(.45, k)); src = torch.maximum(src, torch.clamp(1.5-1.5*R, 0, 1)*((Z > .015) & (Z < .05)))
        q[0] = torch.maximum(q[0], src); q[1] = torch.maximum(q[1], src*.55)
        burn = torch.clamp(q[0], 0, 1); mean = F.avg_pool3d(F.pad(burn[None, None], (2,)*6), 5, 1)[0, 0]; rate = 1.1; q[0] = torch.clamp(q[0]-rate*dt*(.5+2.6*(1-mean)**2), 0, 1); q[1] = torch.clamp(q[1]+(3.2*burn*(1-burn)*2-1.7*q[1]-1.2*q[1]**4)*dt, 0, 1.5)
        v[2] += 14*q[1]*dt; v[2] = torch.maximum(v[2], src*.9); v[2] += (1.15*torch.exp(-(X**2+Yy**2)/.16**2)-v[2])*(q[1] < .05)*dt*6 # thin parts meet more air and burn out first, which leaves tongues
        wx, wy, wz = d(v[2], 1)-d(v[1], 0), d(v[0], 0)-d(v[2], 2), d(v[1], 2)-d(v[0], 1); m = (wx**2+wy**2+wz**2).sqrt(); gx, gy, gz = d(m, 2), d(m, 1), d(m, 0); n = (gx**2+gy**2+gz**2).sqrt()+1e-4; gx, gy, gz = gx/n, gy/n, gz/n; e = .10
        v += torch.stack([gy*wz-gz*wy, gz*wx-gx*wz, gx*wy-gy*wx])*(e*dt/h*.5)*(q[1] > .02)
        v += F.interpolate(torch.randn(1, 3, max(2, nz//10), max(2, ny//10), max(2, nx//10)), size=(nz, ny, nx), mode='trilinear')[0]*(.8*dt**.5)*(q[1] > .02) # small gusts
        s = F.avg_pool3d(F.pad(v[None], (1,)*6, mode="replicate"), 3, 1)[0]; v = v+.18*(s-v) # keeps grid noise out
        v = project(v*walls); u = v.clone(); v = advect(v, u); q = advect(q, u)
    if f >= 0:
        b = q[0]; g = torch.clamp(b*3.5, 0, 1)**1.4*torch.clamp(q[1], 0, 1.3)**1.5*torch.clamp((Z-.03)/.12, .15, 1); E.append((g.sum(1)*h).flip(0).numpy().astype('f4'))
    if f % 10 == 0: print(f, round(time.time()-t0), 's  up', round(float(v[2].max()), 2), 'heat', round(float(q[1].max()), 2), flush=True)
np.save(out, np.stack(E))
