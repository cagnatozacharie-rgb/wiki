# Biomes de la planète 1 : température (latitude, altitude), humidité (vents dominants, ombre des montagnes)
import numpy as np, json, sys
from scipy import ndimage as nd
sys.path.insert(0,'/tmp/pl')
kmpx=30.0; AX,AY=-6500,800
k=np.load('/tmp/pl/k.npy'); L=np.load('/tmp/pl/L.npy'); H,W=k.shape
CX=W/2+AX/kmpx; CY=H/2+AY/kmpx
yy=np.arange(H)[:,None]*np.ones((1,W)); lat=(yy-H/2)/(H/2)*90  # + = sud
alat=np.abs(lat)
rng=np.random.default_rng(11)
def bruit(sc,amp):
    n=np.zeros((H,W)); a=1
    for f in sc:
        g=rng.standard_normal((f,2*f)); n+=a*nd.zoom(g,(H/f,W/(2*f)),order=3)[:H,:W]; a*=.55
    return n/np.abs(n).max()*amp
# température 0..1 : 1 à l'équateur, 0 aux pôles ; -0,55 au sommet
T=np.cos(np.radians(alat))**0.75 - 0.5*k + bruit((6,12,24),.05)
# humidité : vents d'est sous 30°, d'ouest entre 30 et 60°, d'est au-delà
dirx=np.where(alat<30,-1,np.where(alat<60,1,-1))  # sens du vent (vers l'est = +1)
M=np.zeros((H,W)); 
# balayage : l'air se charge sur la mer, se décharge sur la terre, surtout en montant
for sens in (1,-1):
    rows=np.where((dirx[:,0]==sens))[0]
    cols=range(W) if sens==1 else range(W-1,-1,-1)
    q=np.ones(len(rows)); prev=k[rows,(0 if sens==1 else W-1)]
    for c in cols:
        kc=k[rows,c]; land=L[rows,c]
        rise=np.clip(kc-prev,0,None)
        q=np.where(land, q*(1-0.0055) - rise*1.6, np.minimum(1,q+0.08))
        q=np.clip(q,0,1)
        M[rows,c]=q; prev=np.where(land,kc,0)
# brassage : un peu d'humidité vient de toutes les côtes (moussons, brises)
dmer=nd.distance_transform_edt(L)*kmpx
M=np.maximum(M, np.exp(-dmer/900)*0.6)
M=nd.gaussian_filter(M,1.5)
# distance à la mer vers l'ouest (côtes tournées à l'ouest)
dW=np.zeros((H,W)); 
for c in range(W):
    dW[:,c]=np.where(L[:,c], (dW[:,c-1]+1) if c>0 else 1, 0)
# hémisphère sud, 15-34° : courant froid le long des côtes ouest, déserts côtiers (Namib, Atacama)
bs=np.where(lat>0,np.exp(-((lat-24)/8)**2),0)
M=M-0.4*bs*np.exp(-dW*kmpx/900)
# hémisphère nord, 8-22° : mousson d'été sur les côtes ouest, renforcée par le relief (Ghats)
bn=np.where(lat<0,np.exp(-((lat+15)/7)**2),0)
M=M+0.55*bn*np.exp(-dW*kmpx/2000)*(1+1.5*np.clip(k,0,.6))
# ceintures : convergence équatoriale humide, déserts subtropicaux (20-32°)
M=M*(1+0.45*np.exp(-(alat/9)**2)) * (1-0.38*np.exp(-((alat-26)/7)**2)) + bruit((8,16,32),.07)
M=np.clip(M,0,1.2)
# classes
B=np.zeros((H,W),np.int8)  # 0 mer
names=['mer','glace','toundra','taiga','foret','steppe','desert','savane','jungle','marais','montagne','neige']
def put(c,i): B[c&L&(B==0)]=i
mont=k>.68
put(mont&(T<.42),11); put(mont,10)
put(T<.12,1); put(T<.25,2)
put((T<.42)&(M>.32),3); put(T<.42,5)
# marais : plaines basses, humides, tempérées ou chaudes
low=(k<.12)
put(low&(M>.78)&(T>.45)&(bruit((20,40),1)>.35),9)
put((T<.68)&(M>.42),4); put((T<.68)&(M>.2),5); put(T<.68,6)
put(M>.72,8); put(M>.5,4); put(M>.36,7); put(M>.18,5); put(L,6)
np.save('/tmp/bio/B.npy',B); np.save('/tmp/bio/T.npy',T); np.save('/tmp/bio/M.npy',M)
for i,n in enumerate(names): print(i,n,int((B==i).sum()))
# aperçu
col=np.array([[70,110,150],[240,245,250],[200,205,190],[90,120,95],[110,150,90],[205,195,130],[230,205,150],[195,180,95],[40,110,60],[90,120,110],[140,120,100],[250,250,250]],np.uint8)
img=col[B]
from PIL import Image
im=Image.fromarray(img); im.save('/tmp/bio/biomes.png')
