import numpy as np, json
from scipy import ndimage as nd
B=np.load('/tmp/bio/B.npy'); t=np.load('/tmp/pl/terr_best.npy'); H,W=B.shape
CX=W/2-6500/30; CY=H/2+800/30
T=json.load(open('/tmp/pl/territoires.json')); NN=[x['nom'] for x in T['t']]
def km(r,c): return [round((c-CX)*30),round((r-CY)*30)]
out=[]
for kind,cls,mn in (('monts',(10,11),12),('desert',(6,),60),('foret',(4,),150),('jungle',(8,),120),('taiga',(3,),150)):
    m=np.isin(B,cls)
    if kind=='monts': m=nd.binary_closing(m,iterations=2)
    lab,n=nd.label(m)
    sz=nd.sum(m,lab,range(1,n+1))
    for i in np.argsort(-sz):
        if sz[i]<mn: break
        comp=lab==i+1; dt=nd.distance_transform_edt(comp); r,c=np.unravel_index(np.argmax(dt),dt.shape)
        ys,xs=np.where(comp); C=np.cov(np.vstack([xs,ys])); ev,evec=np.linalg.eigh(C); v=evec[:,-1]; ang=np.degrees(np.arctan2(v[1],v[0]))
        if ang>90: ang-=180
        if ang<-90: ang+=180
        el=np.sqrt(ev[-1]/max(ev[0],1e-6))
        tt=t[comp]; tt=tt[tt>=0]; nat=NN[np.bincount(tt).argmax()] if len(tt)>len(ys)*.25 else None
        out.append({'k':kind,'n':int(sz[i]),'p':km(r,c),'ang':round(float(ang)) if el>1.6 else 0,'len':round(float(np.sqrt(ev[-1])*4*30)),'nat':nat})
for o in out: print(o)
json.dump(out,open('/tmp/geo/feat.json','w'),ensure_ascii=False)
