# Exporte les biomes en PNG indexé (1 case = 30 km) + icônes « illustrated » d'Azgaar (MIT) pour la carte
import numpy as np, base64, io, json, re, os
from PIL import Image
B=np.load('B.npy'); T=np.load('T.npy'); k=np.load('/tmp/pl/k.npy'); L=np.load('/tmp/pl/L.npy')
H,W=B.shape; kmpx=30.0; AX,AY=-6500,800; CX=W/2+AX/kmpx; CY=H/2+AY/kmpx
# classes : 0 mer 1 glace 2 toundra 3 taïga froide 4 taïga 5 forêt 6 steppe 7 désert 8 désert chaud 9 savane 10 jungle 11 marais 12 montagne 13 montagne enneigée ; +16 = collines
C=np.zeros_like(B,dtype=np.uint8)
m={1:1,2:2,4:5,5:6,7:9,8:10,9:11,10:12,11:13}
for a,b in m.items(): C[B==a]=b
C[(B==3)&(T<.33)]=3; C[(B==3)&(T>=.33)]=4
C[(B==6)&(T>.62)]=8; C[(B==6)&(T<=.62)]=7
hill=L&(k>.45)&(C<12)&(C>0); C[hill]+=16
ys,xs=np.where(L); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
Cc=C[y0:y1,x0:x1]
im=Image.fromarray(Cc,'L'); bio=io.BytesIO(); im.save(bio,'PNG',optimize=True)
png='data:image/png;base64,'+base64.b64encode(bio.getvalue()).decode()
ic={}
D='/tmp/fmg/src/assets/icons/relief/illustrated/'
for f in sorted(os.listdir(D)):
    s=open(D+f).read(); s=re.sub(r'\s+',' ',s).strip()
    ic[f[:-4]]='data:image/svg+xml;base64,'+base64.b64encode(s.encode()).decode()
# origine km de la case (x0,y0) : coin haut-gauche ; x_km=(col-CX)*kmpx
data={'png':png,'w':int(x1-x0),'h':int(y1-y0),'x0':round((x0-CX)*kmpx-kmpx/2,1),'y0':round((y0-CY)*kmpx-kmpx/2,1),'pas':kmpx,'ic':ic}
LIC=open('/tmp/dl/az/LICENSE').read().strip().replace('*/','* /')
s='/* Biomes calculés (latitude, altitude, vents dominants, ombre des montagnes). Icônes de relief : Azgaar, Fantasy Map Generator, style « illustrated », licence MIT (c) 2017-2024 Max Haniyeu.\n'+LIC+'\n*/\nconst BIOMES_DATA='+json.dumps(data,separators=(',',':'))+';\n'
open('/home/user/outils/biomes-data.js','w').write(s)
print(len(bio.getvalue()),len(s), {i:int((C==i).sum()) for i in np.unique(C)})
