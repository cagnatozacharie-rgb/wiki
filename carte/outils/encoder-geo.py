# Réencode un geo.json « v1 » (une liste de points par cellule) en v2 : arcs partagés, entiers au 1/10 px, écarts.
# usage : python3 encoder-geo.py ancien-geo.json nouveau-geo.json
# Encode geo.json en arcs partagés (chaque frontière stockée une fois), coordonnées au 1/Q px, en deltas.
import json,gzip,sys
src,dst=sys.argv[1],sys.argv[2]; Q=10
g=json.load(open(src)); cells=g['cells']
def qp(x): return round(x*Q)
rings=[]
for c in cells:
    p=c['p']; r=[(qp(p[i]),qp(p[i+1])) for i in range(0,len(p),2)]
    # retire doublons consécutifs et fermeture
    rr=[]
    for pt in r:
        if not rr or rr[-1]!=pt: rr.append(pt)
    if len(rr)>1 and rr[0]==rr[-1]: rr.pop()
    rings.append(rr)
emap={}
for ci,r in enumerate(rings):
    n=len(r)
    for i in range(n):
        a,b=r[i],r[(i+1)%n]; k=(a,b) if a<b else (b,a)
        emap.setdefault(k,[]).append(ci)
def other(ci,a,b):
    k=(a,b) if a<b else (b,a); l=emap[k]
    o=[x for x in l if x!=ci]; return o[0] if o else -1
arcs=[]; arcIndex={}  # clé (tuple points) -> id
out_cells=[]
for ci,r in enumerate(rings):
    n=len(r); nb=[other(ci,r[i],r[(i+1)%n]) for i in range(n)]
    # point de départ : un sommet où le voisin change
    start=next((i for i in range(n) if nb[i]!=nb[i-1]),0)
    refs=[]; i=0
    while i<n:
        j=i; cur=nb[(start+i)%n]
        while j<n and nb[(start+j)%n]==cur: j+=1
        pts=[r[(start+t)%n] for t in range(i,j+1)]
        key=tuple(pts); rk=tuple(reversed(pts))
        if key in arcIndex: refs.append(arcIndex[key])
        elif rk in arcIndex: refs.append(~arcIndex[rk])
        else: arcIndex[key]=len(arcs); arcs.append(pts); refs.append(arcIndex[key])
        i=j
    out_cells.append(refs)
def delta(pts,px=0,py=0):
    o=[]
    for x,y in pts: o+=[x-px,y-py];px,py=x,y
    return o
isl=[[(qp(a[i]),qp(a[i+1])) for i in range(0,len(a),2)] for a in g['islets']]
av=[];px=py=0;al=[]
for a in arcs:
    for x,y in a: av+=[x-px,y-py];px,py=x,y
    al.append(len(a))
# adjacence : déduite des arcs partagés, plus les écarts avec l'adjacence d'origine
n=len(cells); own={}
for ci,refs in enumerate(out_cells):
    for rf in refs: own.setdefault(rf if rf>=0 else ~rf,[]).append(ci)
der=[set() for _ in range(n)]
for l in own.values():
    if len(l)==2 and l[0]!=l[1]: der[l[0]].add(l[1]); der[l[1]].add(l[0])
plus=sorted({tuple(sorted((i,j))) for i in range(n) for j in set(g['adj'][i])-der[i]})
moins=sorted({tuple(sorted((i,j))) for i in range(n) for j in der[i]-set(g['adj'][i])})
res={'v':2,'W':g['W'],'H':g['H'],'kmpx':g['kmpx'],'q':Q,'al':al,'av':av,'cells':out_cells,
     'c':delta([(qp(c['c'][0]),qp(c['c'][1])) for c in cells]),'islets':[delta(a) for a in isl],
     'adjPlus':[list(x) for x in plus],'adjMoins':[list(x) for x in moins]}
s=json.dumps(res,separators=(',',':'))
open(dst,'w').write(s)
print('arcs',len(arcs),'brut',len(s),'gzip',len(gzip.compress(s.encode(),9)),'plus',len(plus),'moins',len(moins))
