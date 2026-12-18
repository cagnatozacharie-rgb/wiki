/* ---------- tissu urbain généré au zoom ----------
   Chaque cellule est découpée à la volée en quartiers, îlots, lots, bâtiments.
   Rien n'est stocké : tout part d'une graine (numéro de cellule), donc le même plan à chaque visite.
   On ne découpe que ce qui est à l'écran, et seulement jusqu'au niveau de détail utile au zoom.
   Le dessin rapproché est mémorisé par tuiles (comme Google Maps) : un déplacement ne redessine que les bords. */
const TU={KD:2.2, M:1/(KM*1000)};            // KD : zoom où le tissu apparaît ; M : mètres -> px carte
const TUcache=new Map();                     // cellule -> racine de l'arbre (créée à la demande)
function tuHash(a,b){ let h=(a*374761393+b*668265263)>>>0; h=Math.imul(h^h>>>13,1274126177); return ((h^h>>>16)>>>0)/4294967296; }
function tuArea(p){ let s=0; for(let i=0;i<p.length;i+=2){ const j=(i+2)%p.length; s+=p[i]*p[j+1]-p[j]*p[i+1]; } return Math.abs(s)/2; }
function tuCentroid(p){ let x=0,y=0,n=p.length/2; for(let i=0;i<p.length;i+=2){x+=p[i];y+=p[i+1];} return [x/n,y/n]; }
function tuInside(p,x,y){ let c=false; for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){ const xi=p[i],yi=p[i+1],xj=p[j],yj=p[j+1]; if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi)) c=!c; } return c; }
function tuClip(p,nx,ny,c,sign){ // garde dot(p,n)*sign <= c*sign ; renvoie [poly, points de coupe]
  const out=[], cut=[]; const n=p.length/2;
  for(let i=0;i<n;i++){ const j=(i+1)%n, ax=p[2*i],ay=p[2*i+1],bx=p[2*j],by=p[2*j+1];
    const da=(ax*nx+ay*ny-c)*sign, db=(bx*nx+by*ny-c)*sign;
    if(da<=0) out.push(ax,ay);
    if((da<0&&db>0)||(da>0&&db<0)){ const t=da/(da-db), x=ax+(bx-ax)*t, y=ay+(by-ay)*t; out.push(x,y); cut.push(x,y); } }
  return [out,cut];
}
function tuNode(poly,d,th,seed,cell,kind){ const a=tuArea(poly); let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(let i=0;i<poly.length;i+=2){ const x=poly[i],y=poly[i+1]; if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
  return {poly,d,th,seed,cell,kind:kind||'',size:Math.sqrt(a),bb:[x0,y0,x1,y1],kids:null,seg:null,road:undefined}; }
/* ---------- portes : chaque frontière entre deux cellules reçoit une porte en son milieu ----------
   Les grandes rues vont du centre de chaque quartier à ses portes : une grande rue continue donc chez le voisin,
   et les avenues passent par les mêmes portes. */
let PORTES=null;
function tuRing(i){ const p=D.cells[i].p.slice(); if(p.length>=4&&p[0]===p[p.length-2]&&p[1]===p[p.length-1]) p.length-=2; return p; }
function portes(){
  if(PORTES) return PORTES;
  const emap=new Map(), K=(x1,y1,x2,y2)=>{ const a=x1+','+y1, b=x2+','+y2; return a<b?a+'|'+b:b+'|'+a; };
  const rings=cells.map((c,i)=>tuRing(i));
  rings.forEach((r,ci)=>{ const n=r.length/2; for(let e=0;e<n;e++){ const f=(e+1)%n, k=K(r[2*e],r[2*e+1],r[2*f],r[2*f+1]), l=emap.get(k); if(l) l.push(ci); else emap.set(k,[ci]); } });
  const byCell=[], byPair=new Map();
  rings.forEach((r,ci)=>{ const n=r.length/2, nb=[];
    for(let e=0;e<n;e++){ const f=(e+1)%n, l=emap.get(K(r[2*e],r[2*e+1],r[2*f],r[2*f+1])); const o=l.find(x=>x!==ci); nb.push(o===undefined?-1:o); }
    let s0=0; while(s0<n&&nb[s0]===nb[(s0-1+n)%n]) s0++; if(s0===n) s0=0;
    const list=[]; let e=0;
    while(e<n){ const cur=nb[(s0+e)%n]; let j=e; while(j<n&&nb[(s0+j)%n]===cur) j++;
      if(cur>=0){ const pts=[]; for(let t=e;t<=j;t++){ const v=(s0+t)%n; pts.push([r[2*v],r[2*v+1]]); }
        // milieu pris depuis le bout « le plus petit » : les deux voisins trouvent exactement le même point
        const a=pts[0], b=pts[pts.length-1], rev=a[0]>b[0]||(a[0]===b[0]&&a[1]>b[1]), P=rev?pts.slice().reverse():pts, N=P.length;
        let L=0; for(let q=1;q<N;q++) L+=Math.hypot(P[q][0]-P[q-1][0],P[q][1]-P[q-1][1]);
        let acc=0, gx=P[0][0], gy=P[0][1], m=0, tt=0;
        for(let q=1;q<N;q++){ const l=Math.hypot(P[q][0]-P[q-1][0],P[q][1]-P[q-1][1]); if(acc+l>=L/2){ const u=(L/2-acc)/(l||1); gx=P[q-1][0]+(P[q][0]-P[q-1][0])*u; gy=P[q-1][1]+(P[q][1]-P[q-1][1])*u; m=rev?N-1-q:q-1; tt=rev?1-u:u; break; } acc+=l; }
        const key=ci<cur?ci+'-'+cur:cur+'-'+ci, g={x:gx,y:gy,edge:(s0+e+m)%n,t:tt,nb:cur,key};
        list.push(g); if(!byPair.has(key)) byPair.set(key,g); }
      e=j; }
    list.sort((a,b)=>a.edge-b.edge||a.t-b.t); byCell.push(list); });
  PORTES={byCell,byPair,rings}; return PORTES;
}
function porte(a,b){ return portes().byPair.get(a<b?a+'-'+b:b+'-'+a); }
/* rang et nom des avenues : chaque route a un nom sur toute sa longueur */
let ROADINFO=null;
function roadInfo(){
  if(ROADINFO) return ROADINFO; const m=new Map();
  [...ROADS].sort((a,b)=>a.k-b.k).forEach(r=>{ const nom=(r.k===1?'Voie ':'Avenue ')+nomPropre(r.p[0]*7919+r.p[r.p.length-1]*104729);
    for(let i=1;i<r.p.length;i++){ const a=r.p[i-1], b=r.p[i], k=a<b?a+'-'+b:b+'-'+a; if(!m.has(k)) m.set(k,{k:r.k,nom}); } });
  ROADINFO=m; return m;
}
function tuRect(cx,cy,hw,hh,th){ const c=Math.cos(th), s=Math.sin(th), P=[]; for(const [u,v] of [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]]) P.push(cx+u*c-v*s, cy+u*s+v*c); return P; }
function tuRoot(i){ let r=TUcache.get(i); if(r) return r;
  const poly=tuRing(i), cx=cells[i].cx, cy=cells[i].cy;
  r=tuNode(poly,0,tuHash(i,7)*Math.PI,i*7919+13,i); TUcache.set(i,r);
  { const g0=groups.get(cells[i].o), h0=g0&&g0.t==='house'?houses.get(g0.key):null; r.rich=h0?Math.max(0,Math.min(1,(h0.niv-4)/14)):.4; }  // richesse : 0 (niv. 4) à 1 (niv. 18)
  const G=portes().byCell[i], RI=roadInfo();
  r.obs=[];
  if(G.length>=2){
    r.th=Math.atan2(G[0].y-cy,G[0].x-cx);
    const n=poly.length/2, sect=[];
    for(let j=0;j<G.length;j++){ const a=G[j], b=G[(j+1)%G.length]; const P=[cx,cy,a.x,a.y];
      let cnt=(b.edge-a.edge+n)%n; if(cnt===0&&j===G.length-1&&b.t<=a.t) cnt=n;
      for(let q=1;q<=cnt;q++){ const v=(a.edge+q)%n; P.push(poly[2*v],poly[2*v+1]); }
      P.push(b.x,b.y);
      const s=tuNode(P,1,Math.atan2(a.y-cy,a.x-cx),(i*7919+13+j*101)>>>0,i); s.up=r; sect.push(s); }
    r.kids=sect;
    r.rad=G.map(g=>{ const ri=RI.get(g.key), sd=g.key.split('-').map(Number); return {x1:cx,y1:cy,x2:g.x,y2:g.y,road:ri?ri.k:0,nom:ri?ri.nom:'Grande-Rue '+nomPropre(sd[0]*4099+sd[1])}; });
  }
  // au centre : le forum et le palais dans une capitale, une petite place ailleurs
  const g=groups.get(cells[i].o), th0=r.th;
  if(g&&g.t==='house'&&g.cap===i){ const h=houses.get(g.key); r.cap=h;
    r.obs.push({kind:'forum',poly:tuRect(cx,cy,.55,.55,th0),house:h});
    let bis=th0+.5; if(G.length>=2){ const a=Math.atan2(G[0].y-cy,G[0].x-cx), b=Math.atan2(G[1].y-cy,G[1].x-cx); let d=b-a; while(d<0) d+=2*Math.PI; bis=a+d/2; }
    const ps=.8+.7*r.rich; r.obs.push({kind:'palais',poly:tuRect(cx+Math.cos(bis)*1.5,cy+Math.sin(bis)*1.5,.45*ps,.36*ps,th0),house:h});
    if(r.rich>=.6) tuParc(i,r,poly,cx,cy,G,bis,ps,th0);
    if(r.kids&&h.ext&&h.ext.length){ let best=null; r.kids.forEach((k,j)=>{ if(j!==0&&(!best||k.size>best.size)) best=k; }); (best||r.kids[0]).exts=h.ext.slice(); }
  } else r.obs.push({kind:'place',poly:tuRect(cx,cy,.24,.24,th0)});
  tuCanalMur(i,r,poly,cx,cy);
  if(r.cap) tuCulte(i,r,poly,cx,cy);
  r.obs.forEach(o=>{ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(let q=0;q<o.poly.length;q+=2){ x0=Math.min(x0,o.poly[q]); x1=Math.max(x1,o.poly[q]); y0=Math.min(y0,o.poly[q+1]); y1=Math.max(y1,o.poly[q+1]); } o.bb=[x0,y0,x1,y1]; });
  return r;
}
function tuRich(c){ const r=TUcache.get(c); return r?r.rich:.4; }
function tuMinBlock(c){ return .63*(.75+.7*tuRich(c)); }   // taille sous laquelle un nœud est un îlot
/* largeur des rues selon la profondeur (en mètres) */
function tuWidth(d){ return d===0?34:d<=2?22:d<=5?14:d<=8?9:6; }

/* ---------- noms de rues : seulement les grandes (3 premiers niveaux de chaque cellule) ----------
   Couche ancienne des noms (sonorités des grandes Maisons), sans « X de Y ». */
const RUE_A=['Ar','Tar','Vael','Rhae','Thae','Syl','Cael','Hael','Ny','Lyr','Ith','Mae','Eld','Saer','Quen','Or'];
const RUE_B=['a','e','i','y','ae','o','ri','ly','the','ra','va','ne'];
const RUE_C=['ys','ar','ion','ael','ûn','dûn','eth','or','ane','is','ith','ûr'];
function nomPropre(seed){ const r=k=>tuHash(seed,40+k), p=(a,k)=>a[Math.floor(r(k)*a.length)];
  return (p(RUE_A,1)+(r(2)<.55?p(RUE_B,3):'')+p(RUE_C,4)).replace(/([aeiouyâôû])\1/g,'$1'); }
function nomRue(seed,d){ return (d===0?'Grande-Rue ':'Rue ')+nomPropre(seed); }

/* ---------- obstacles : rien ne se construit sur le forum, le palais ou la place du centre ---------- */
function segDist2(px,py,ax,ay,bx,by){ const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy; let t=l?((px-ax)*dx+(py-ay)*dy)/l:0; t=Math.max(0,Math.min(1,t)); const x=ax+dx*t-px,y=ay+dy*t-py; return x*x+y*y; }
function segsCross(ax,ay,bx,by,cx,cy,dx,dy){ const d1=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax), d2=(bx-ax)*(dy-ay)-(by-ay)*(dx-ax), d3=(dx-cx)*(ay-cy)-(dy-cy)*(ax-cx), d4=(dx-cx)*(by-cy)-(dy-cy)*(bx-cx); return (d1>0)!==(d2>0)&&(d3>0)!==(d4>0); }
function polysTouch(A,B){
  for(let i=0;i<A.length;i+=2) if(tuInside(B,A[i],A[i+1])) return true;
  for(let i=0;i<B.length;i+=2) if(tuInside(A,B[i],B[i+1])) return true;
  for(let i=0;i<A.length;i+=2){ const i2=(i+2)%A.length; for(let j=0;j<B.length;j+=2){ const j2=(j+2)%B.length; if(segsCross(A[i],A[i+1],A[i2],A[i2+1],B[j],B[j+1],B[j2],B[j2+1])) return true; } }
  return false;
}
function tuOnRoad(n){
  if(n.road!==undefined) return n.road; n.road=false;
  const r=TUcache.get(n.cell); if(!r||!r.obs) return false; const b=n.bb;
  for(const o of r.obs){ if(o.bb[2]<b[0]||o.bb[0]>b[2]||o.bb[3]<b[1]||o.bb[1]>b[3]) continue; if(polysTouch(n.poly,o.poly)) return n.road=true; }
  return false;
}

function tuSplit(n){
  if(n.kids!==null) return n.kids;
  n.kids=[];
  if(n.kind==='place'||n.kind==='jardin'||n.kind==='forum'||n.kind==='palais'||n.kind==='ext') return n.kids;
  // une maison riche : grands îlots, grands lots, cours et jardins ; une petite maison : îlots serrés, ruelles
  const rich=tuRich(n.cell), MIN_BLOCK=tuMinBlock(n.cell)/1.5, MIN_LOT=0.075*(.8+1.4*rich); // px carte (≈ 75 m d'îlot, ≈ 14 m de lot)
  if(!n.kind&&n.size<MIN_BLOCK*1.5) n.kind='ilot';
  const isLot=n.kind==='lot'||n.kind==='ilot';
  if(isLot&&n.size<MIN_LOT*1.6) return n.kids;
  const r=k=>tuHash(n.seed,k);
  // orientation : héritée, avec un léger écart ; nouveaux axes pour chaque quartier (profondeur 3)
  let th=n.th+(r(1)-.5)*.03; if(n.d===4) th=n.th+(r(2)-.5)*.12;
  const ux=Math.cos(th),uy=Math.sin(th), vx=-uy,vy=ux;
  let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
  for(let i=0;i<n.poly.length;i+=2){ const pu=n.poly[i]*ux+n.poly[i+1]*uy, pv=n.poly[i]*vx+n.poly[i+1]*vy; u0=Math.min(u0,pu);u1=Math.max(u1,pu);v0=Math.min(v0,pv);v1=Math.max(v1,pv); }
  const cutU=(u1-u0)>=(v1-v0);
  const t=.38+r(3)*.24; let nx,ny,c;
  // les petites rues ne tombent pas à angle droit : coupe de biais, de plus en plus libre en descendant
  const J=isLot?.16:(n.d<=2?.1:.5), phi=(cutU?th:th+Math.PI/2)+(r(7)-.5)*J; nx=Math.cos(phi); ny=Math.sin(phi);
  { let c0=1e9,c1=-1e9; for(let i=0;i<n.poly.length;i+=2){ const q=n.poly[i]*nx+n.poly[i+1]*ny; if(q<c0)c0=q; if(q>c1)c1=q; } c=c0+(c1-c0)*t; }
  const [A,cA]=tuClip(n.poly,nx,ny,c,1), [B]=tuClip(n.poly,nx,ny,c,-1);
  if(A.length<6||B.length<6) return n.kids;
  if(cA.length>=4) n.seg=[cA[0],cA[1],cA[2],cA[3]];
  if(n.seg&&!isLot&&n.d<=3) n.rue=nomRue(n.seed,n.d);
  const kk=isLot?'lot':'';
  const a=tuNode(A,n.d+1,th,(n.seed*31+1)>>>0,n.cell,kk), b=tuNode(B,n.d+1,th,(n.seed*31+2)>>>0,n.cell,kk);
  a.up=b.up=n;
  // espaces ouverts : quelques places et jardins
  for(const [ch,k2] of [[a,5],[b,6]]){
    if(ch.kind) continue; const q=tuHash(ch.seed,k2);
    if(ch.size<1.3&&ch.size>.45){ if(q<.014) ch.kind='place'; else if(q<.03+.05*rich) ch.kind='jardin'; }
  }
  // quartiers par métier et ruines : une grappe de 3 à 10 îlots voisins (hérité par tout le sous-arbre)
  if(n.met){ a.met=b.met=n.met; }
  else if(!isLot&&n.size<=7.1*tuMinBlock(n.cell)){ const pc=n.size>4.8*tuMinBlock(n.cell)?99:Math.min(tuCompte(a,0),11)+Math.min(tuCompte(b,0),11); if(pc>10){ tuMetier(a); tuMetier(b); } }
  if(n.exts&&n.exts.length){ if(n.size<1.0){ n.kids=[]; n.kind='ext'; n.ext=n.exts[0]; return n.kids; }
    const half=Math.ceil(n.exts.length/2); a.exts=n.exts.slice(0,half); b.exts=n.exts.slice(half); if(!a.exts.length) a.exts=null; if(!b.exts.length) b.exts=null; }
  n.kids=[a,b]; return n.kids;
}
function tuPolyPath(P,p,inset){ if(inset){ const [cx,cy]=tuCentroid(p); P.moveTo(cx+(p[0]-cx)*inset,cy+(p[1]-cy)*inset); for(let i=2;i<p.length;i+=2) P.lineTo(cx+(p[i]-cx)*inset,cy+(p[i+1]-cy)*inset); P.closePath(); return; }
  P.moveTo(p[0],p[1]); for(let i=2;i<p.length;i+=2) P.lineTo(p[i],p[i+1]); P.closePath(); }
/* dessine le tissu dans c (repère carte) pour la zone cull, au zoom k ; renvoie les lieux et rues à nommer */
function paintDetail(c,cull,k){
  const MT=n=>n.met&&(showMetiers||n.met.t==='ruines')?n.met:null;   // calque des métiers (les ruines restent)
  const out={poi:[],rues:[],after:()=>{}}; if(k<TU.KD) return out;
  const fade=Math.min(1,(k-TU.KD)/1.2);
  const ST={}; const cplaces=new Path2D(); const lots=new Path2D(), built=new Path2D(), court=new Path2D(), places=new Path2D(), gardens=new Path2D(), trees=[], forums=[], palais=new Path2D(), exts=new Path2D();
  const showBuilt=k>=9, showLots=k>=34;
  const TH=34/k;                           // un nœud est ouvert s'il fait plus de 34 px à l'écran
  const vis=n=>!(n.bb[2]<cull[0]||n.bb[0]>cull[2]||n.bb[3]<cull[1]||n.bb[1]>cull[3]);
  const MP={}, ruines=new Path2D(), pierres=[], murs=new Path2D(), canaux=[], ponts=[], cultes=[], parcs=[];
  const bati=(n,inset)=>{ if(tuOnRoad(n)) return;
    if(MT(n)){ const t=MT(n).t;
      if(t==='ruines'){ tuPolyPath(ruines,n.poly,.82); for(let j=0;j<4;j++){ const [cx,cy]=tuCentroid(n.poly); pierres.push(cx+(tuHash(n.seed,60+j)-.5)*n.size*.6, cy+(tuHash(n.seed,70+j)-.5)*n.size*.6); } return; }
      if(t==='vergers'){ tuPolyPath(gardens,n.poly,.9); if(k>14){ const [cx,cy]=tuCentroid(n.poly); for(let j=0;j<6;j++) trees.push(cx+(tuHash(n.seed,j)-.5)*n.size*.6, cy+(tuHash(n.seed,j+20)-.5)*n.size*.6); } return; }
      tuPolyPath(MP[t]||(MP[t]=new Path2D()),n.poly,inset); if(n.kind!=='ilot'&&n.kind!=='lot') return; }
    tuPolyPath(built,n.poly,inset); };
  function walk(n){
    if(!vis(n)) return;
    if(MT(n)&&MT(n).root===n&&k>=TU.KD){ const [mx,my]=tuCentroid(n.poly); out.poi.push({x:mx,y:my,nom:MT(n).nom,rang:3,t:MT(n).t}); }
    if(n.kind==='place'){ if(n.size*k>6) tuPolyPath(places,n.poly,.86); return; }
    if(n.kind==='jardin'){ if(n.size*k>6&&!tuOnRoad(n)){ tuPolyPath(gardens,n.poly,.88); if(k>14){ const [cx,cy]=tuCentroid(n.poly); for(let j=0;j<9;j++) trees.push(cx+(tuHash(n.seed,j)-.5)*n.size*.7, cy+(tuHash(n.seed,j+20)-.5)*n.size*.7); } } return; }
    if(n.kind==='forum'){ forums.push(n); const [fx,fy]=tuCentroid(n.poly); out.poi.push({x:fx,y:fy,nom:'Forum '+n.house.nom,rang:0}); return; }
    if(n.kind==='palais'){ if(showBuilt) tuPolyPath(palais,n.poly,.78); const [px,py]=tuCentroid(n.poly); out.poi.push({x:px,y:py,nom:'Palais '+n.house.nom,rang:1}); return; }
    if(n.kind==='ext'){ if(tuOnRoad(n)) return; if(showBuilt) tuPolyPath(exts,n.poly,.72); const [cx,cy]=tuCentroid(n.poly); out.poi.push({x:cx,y:cy,nom:n.ext,rang:2}); return; }
    if(n.size<TH){ // trop petit pour être ouvert : son bâti en bloc
      if(showBuilt&&(n.kind==='ilot'||n.kind==='lot'||(MT(n)&&!n.kind))) bati(n,n.kind==='lot'?0:.9);
      return; }
    if(n.d===0){ // grandes rues rayonnantes, forum, palais, place du centre
      if(n.rad) for(const q of n.rad){ const P=ST[34]||(ST[34]=new Path2D()); P.moveTo(q.x1,q.y1); P.lineTo(q.x2,q.y2); out.rues.push({x1:q.x1,y1:q.y1,x2:q.x2,y2:q.y2,nom:q.nom,d:q.road?-1:0}); }
      for(const o of n.obs){ const [ox,oy]=tuCentroid(o.poly);
        if(o.kind==='forum'){ forums.push(o); out.poi.push({x:ox,y:oy,nom:'Forum '+o.house.nom,rang:0}); }
        else if(o.kind==='palais'){ if(showBuilt) tuPolyPath(palais,o.poly,1); out.poi.push({x:ox,y:oy,nom:'Palais '+o.house.nom,rang:1}); }
        else if(o.kind==='parc'){ parcs.push(o); }
        else if(o.kind==='temple'||o.kind==='cimetiere'){ cultes.push(o); out.poi.push({x:o.cx,y:o.cy,nom:o.nom,rang:o.kind==='temple'?1:2}); }
        else if(o.kind==='mur'){ if(k>=6) tuPolyPath(murs,o.poly,1); if(o.nom) out.poi.push({x:o.lx,y:o.ly,nom:o.nom,rang:3,t:'ruines'}); }
        else if(o.kind==='canal'){ canaux.push(o); out.poi.push({x:(o.x1+o.x2)/2,y:(o.y1+o.y2)/2,nom:o.nom,rang:4,t:'port'}); for(const b of n.ponts||[]){ ponts.push(b); if(b.nom) out.poi.push({x:b.x,y:b.y,nom:b.nom,rang:2}); } }
        else if(k>5) tuPolyPath(cplaces,o.poly,1); } }
    const kids=tuSplit(n);
    if(!kids.length){ // feuille
      if(MT(n)&&(MT(n).t==='ruines'||MT(n).t==='vergers')){ if(showBuilt&&n.kind==='ilot') bati(n,.9); return; }
      if((n.kind==='lot'||n.kind==='ilot')&&showBuilt&&!tuOnRoad(n)){ bati(n,n.kind==='ilot'?.9:0); if(showLots&&n.size>.11&&tuHash(n.seed,9)<.3+.6*tuRich(n.cell)) tuPolyPath(court,n.poly,.42); }
      return; }
    if(n.seg){ const lot=n.kind==='lot'||n.kind==='ilot';
      if(lot){ if(MT(n)&&(MT(n).t==='ruines'||MT(n).t==='vergers')){} else if(!tuOnRoad(n)){ lots.moveTo(n.seg[0],n.seg[1]); lots.lineTo(n.seg[2],n.seg[3]); } }
      else { const w=tuWidth(n.d), P=ST[w]||(ST[w]=new Path2D()); P.moveTo(n.seg[0],n.seg[1]); P.lineTo(n.seg[2],n.seg[3]); const cn=TUcache.get(n.cell).canal; if(cn){ const X=segInter(n.seg[0],n.seg[1],n.seg[2],n.seg[3],cn.x1,cn.y1,cn.x2,cn.y2); if(X){ const b={x:X[0],y:X[1],ang:Math.atan2(n.seg[3]-n.seg[1],n.seg[2]-n.seg[0]),w,nom:n.rue?tuNomPont(n):null}; ponts.push(b); if(b.nom) out.poi.push({x:b.x,y:b.y,nom:b.nom,rang:2}); } } if(n.rue) out.rues.push({x1:n.seg[0],y1:n.seg[1],x2:n.seg[2],y2:n.seg[3],nom:n.rue,d:n.d}); } }
    if(n.kind==='ilot'&&showBuilt) bati(n,.9);
    if(n.kind==='ilot'&&MT(n)&&(MT(n).t==='ruines'||MT(n).t==='vergers')) return;
    for(const ch of kids) walk(ch);
  }
  const P0=new Path2D(); let any=false;
  for(let i=0;i<cells.length;i++){ const cc=cells[i]; const b=cc.bb;
    if(b[2]<cull[0]||b[0]>cull[2]||b[3]<cull[1]||b[1]>cull[3]) continue;
    const g=groups.get(cc.o); if(!g||g.t!=='house') continue;
    walk(tuRoot(i)); P0.addPath(cc.path); any=true;
  }
  if(!any){ out.after=()=>{}; return out; }
  c.save(); c.clip(P0); c.lineCap='butt'; c.lineJoin='round';   // rien ne déborde des quartiers (baies, côtes creuses)
  if(k>=10){ c.fillStyle=`rgba(244,240,232,${Math.min(.42,(k-10)/30)})`; c.fill(P0); } // au plus près, la couleur de la maison s'adoucit
  c.fillStyle=`rgba(70,60,48,${.16*fade})`; c.fill(built,'evenodd');
  c.fillStyle=`rgba(70,60,48,${.13*fade})`; c.fill(built);
  for(const t in MP){ c.fillStyle=METIERS[t].col.replace("A",String(.32*fade)); c.fill(MP[t]); }
  if(showLots){ c.fillStyle='rgba(251,250,248,.55)'; c.fill(court); c.lineWidth=1/k; c.strokeStyle='rgba(60,50,40,.5)'; c.stroke(lots); }
  const ws=Object.keys(ST).map(Number).sort((a,b)=>b-a);
  for(const w of ws){ const px=w*TU.M*k; if(px<.35) continue; c.lineWidth=Math.max(w*TU.M,.7/k); c.globalAlpha=fade*Math.min(1,px/1.2+.25); c.strokeStyle='#f7f4ee'; c.stroke(ST[w]); }
  c.globalAlpha=fade;
  if(k>=6){ c.fillStyle='#857b6c'; c.fill(murs); c.lineWidth=.6/k; c.strokeStyle='rgba(60,52,44,.8)'; c.stroke(murs); }
  c.fillStyle='#f3efe6'; c.fill(places); c.lineWidth=.8/k; c.strokeStyle='rgba(111,104,93,.45)'; c.stroke(places);
  c.fillStyle='#c9d4b4'; c.fill(gardens);
  c.fillStyle='#93a77e'; const tr=Math.max(6*TU.M,1.1/k); for(let j=0;j<trees.length;j+=2){ c.beginPath(); c.arc(trees[j],trees[j+1],tr,0,7); c.fill(); }
  c.fillStyle='rgba(58,53,46,.62)'; c.fill(exts);
  if(showBuilt){ c.fillStyle='rgba(190,180,160,.35)'; c.fill(ruines); c.setLineDash([5/k,3.5/k]); c.lineWidth=Math.max(1.1/k,6*TU.M); c.strokeStyle='rgba(95,86,74,.75)'; c.stroke(ruines); c.setLineDash([]);
    c.fillStyle='rgba(95,86,74,.7)'; const pr=Math.max(5*TU.M,.9/k); for(let j=0;j<pierres.length;j+=2) c.fillRect(pierres[j]-pr,pierres[j+1]-pr,pr*2,pr*2); }
  c.restore();
  if(k>=4) paintQuais(c,cull,k,fade,out);     // hors du découpage : les jetées avancent dans l'eau
  // forum, palais et places du centre : posés après les avenues, qui s'arrêtent à leur bord
  out.after=c=>{ c.save(); c.globalAlpha=fade; c.lineJoin='round';
    if(canaux.length){ c.save(); c.clip(P0); c.lineCap='butt'; const cw=CANAL_W*TU.M; for(const o of canaux){ c.beginPath(); c.moveTo(o.x1,o.y1); c.lineTo(o.x2,o.y2); c.lineWidth=Math.max(cw,1.6/k)+Math.max(12*TU.M,2/k); c.strokeStyle='#a99f8c'; c.stroke(); c.lineWidth=Math.max(cw,1.6/k); c.strokeStyle='#b3c6cd'; c.stroke(); }
      for(const b of ponts){ const L=(CANAL_W+16)*TU.M, wd=(b.w+6)*TU.M; c.save(); c.translate(b.x,b.y); c.rotate(b.ang); c.fillStyle='#efe9dc'; c.fillRect(-L/2,-wd/2,L,wd); c.lineWidth=.8/k; c.strokeStyle='rgba(111,104,93,.8)'; c.beginPath(); c.moveTo(-L/2,-wd/2); c.lineTo(L/2,-wd/2); c.moveTo(-L/2,wd/2); c.lineTo(L/2,wd/2); c.stroke(); c.restore(); }
      c.restore(); }
    c.fillStyle='#f3efe6'; c.fill(cplaces); c.lineWidth=.8/k; c.strokeStyle='rgba(111,104,93,.45)'; c.stroke(cplaces);
    for(const f of forums){ const P=new Path2D(); tuPolyPath(P,f.poly,1); c.fillStyle='#f6f2e8'; c.fill(P); c.lineWidth=1.2/k; c.strokeStyle=ACC; c.stroke(P);
      if(k>6){ const Q=new Path2D(); tuPolyPath(Q,f.poly,.8); c.setLineDash([3/k,2/k]); c.lineWidth=1/k; c.strokeStyle='rgba(111,104,93,.8)'; c.stroke(Q); c.setLineDash([]);
        const [cx,cy]=tuCentroid(f.poly); c.beginPath(); c.arc(cx,cy,Math.max(10*TU.M,2/k),0,7); c.fillStyle=ACC; c.fill(); } }
    for(const o of parcs) tuPeindreParc(c,o,k);
    if(showBuilt) for(const o of cultes) tuPeindreCulte(c,o,k);
    c.fillStyle='#b9766c'; c.fill(palais); c.lineWidth=.8/k; c.strokeStyle='rgba(90,30,24,.8)'; c.stroke(palais); c.restore(); };
  return out;
}
/* routes : à partir du zoom du tissu, elles passent par les portes et suivent les grandes rues */
let ROADPOLY=null;
function roadPts(p){ const P=[[cells[p[0]].cx,cells[p[0]].cy]]; for(let i=1;i<p.length;i++){ const g=porte(p[i-1],p[i]); if(g) P.push([g.x,g.y]); P.push([cells[p[i]].cx,cells[p[i]].cy]); } return P; }
function paintAvenues(c,k){
  if(k<TU.KD) return false;
  if(!ROADPOLY){ ROADPOLY={1:new Path2D(),2:new Path2D(),3:new Path2D()}; for(const r of ROADS){ const P=roadPts(r.p), Q=ROADPOLY[r.k]; Q.moveTo(P[0][0],P[0][1]); for(const q of P.slice(1)) Q.lineTo(q[0],q[1]); } }
  c.save(); c.clip(allPath); c.lineJoin='round'; c.lineCap='round';
  if(k<5){ for(const [lvl,w,col] of [[3,1.1,'#9a8060'],[2,1.5,'#8a6a4a'],[1,2.6,'#6b4a30']]){ c.lineWidth=(w+1.8)/k; c.strokeStyle='rgba(251,250,248,.65)'; c.stroke(ROADPOLY[lvl]); c.lineWidth=w/k; c.strokeStyle=col; c.stroke(ROADPOLY[lvl]); } c.restore(); return true; }
  for(const lvl of [3,2,1]){ c.lineWidth=AV_W[lvl]*TU.M+2.4/k; c.strokeStyle='rgba(111,104,93,.55)'; c.stroke(ROADPOLY[lvl]); }
  for(const lvl of [3,2,1]){ c.lineWidth=AV_W[lvl]*TU.M; c.strokeStyle='#efe9dc'; c.stroke(ROADPOLY[lvl]); }
  if(k>12){ c.setLineDash([8/k,6/k]); c.lineWidth=.8/k; c.strokeStyle='rgba(138,42,34,.5)'; c.stroke(ROADPOLY[1]); c.setLineDash([]); }
  c.restore(); return true;
}
const AV_W={1:60,2:46,3:38};                 // largeur des avenues (m), selon le rang de la route

/* ---------- budget de calcul par image ----------
   Les gros calculs paresseux (champs, villes étrangères, lots) se font par tranches : au plus ~10 ms par image,
   au moins un par image ; ce qui manque est fait à l'image suivante (l'image incomplète n'est pas mise en cache). */
const BUD={used:0,n:0,max:10,manque:false};
function budgetNeuf(){ BUD.used=0; BUD.n=0; BUD.manque=false; }
// (l'export, lui, prend tout son temps)
function construire(f){ if(BUD.n&&BUD.used>=BUD.max&&!exporting){ BUD.manque=true; return null; } const t=performance.now(), r=f(); BUD.used+=performance.now()-t; BUD.n++; return r; }

/* ---------- tuiles mémorisées ---------- */
const TILE=384;                              // côté d'une tuile, en px écran
const TILES=new Map(); let tileQ=[], tileBusy=false;
// ~80 Mo d'images, mais jamais moins que ce que demande l'écran et sa marge (sinon les tuiles se chasseraient l'une l'autre)
function tileMax(){ const m=typeof FMARGE!=='undefined'?FMARGE:0, n=(Math.ceil((W+2*m)/TILE)+1)*(Math.ceil((H+2*m)/TILE)+1);
  return Math.max(n+16,Math.floor(8e7/(4*(TILE*DPR)**2))); }
function tileLevel(){ const L=Math.round(Math.log(v.k)/Math.log(Math.SQRT2)); return [L,Math.pow(Math.SQRT2,L)]; }
function buildTile(L,kz,tx,ty){
  const span=TILE/kz, x0=tx*span, y0=ty*span, cvs=mk(Math.round(TILE*DPR),Math.round(TILE*DPR)), c=cvs.getContext('2d');
  c.setTransform(DPR*kz,0,0,DPR*kz,-x0*DPR*kz,-y0*DPR*kz);
  const cull=[x0,y0,x0+span,y0+span];
  paintIslets(c,1/kz); paintLand(c,2.4/kz,3/kz,.8/kz,showCells,cull); paintRelief(c,1/kz);
  const o=paintDetail(c,cull,kz); if(showRoads&&!paintAvenues(c,kz)) paintRoads(c,1/kz,true); o.after(c);
  return {cv:cvs,poi:o.poi,rues:o.rues};
}
function pumpTiles(){
  if(tileBusy) return; tileBusy=true;
  setTimeout(()=>{ tileBusy=false; const t0=performance.now(); let n=0;
    let vue=false;
    while(tileQ.length&&performance.now()-t0<14){ const [key,L,kz,tx,ty]=tileQ.shift(); if(TILES.has(key)) continue; TILES.set(key,buildTile(L,kz,tx,ty)); n++;
      const sp=TILE/kz*v.k, x=tx*sp+v.x, y=ty*sp+v.y; if(x<W&&y<H&&x+sp>0&&y+sp>0) vue=true; }
    while(TILES.size>tileMax()) TILES.delete(TILES.keys().next().value);
    // une tuile à l'écran : on redessine ; une tuile de la marge seulement : le fond en cache sera refait à l'arrêt
    if(n){ if(vue||typeof fondPlus==='undefined') requestDraw(); else { FV++; fondPlus(170); } }
    if(tileQ.length) pumpTiles(); },0);
}
let tileVis=[];                              // tuiles affichées (pour les étiquettes)
function drawTiles(){
  const [L,kz]=tileLevel(), span=TILE/kz, s=v.k/kz;
  const tx0=Math.floor(-v.x/v.k/span), tx1=Math.floor((W-v.x)/v.k/span), ty0=Math.floor(-v.y/v.k/span), ty1=Math.floor((H-v.y)/v.k/span);
  if(!landBmp) buildLand(); ctx.drawImage(landBmp,-M0*v.k+v.x,-M0*v.k+v.y,landBmp.width/S0*v.k,landBmp.height/S0*v.k);
  const miss=[], cx=(tx0+tx1)/2, cy=(ty0+ty1)/2; tileVis=[];
  for(let ty=ty0;ty<=ty1;ty++) for(let tx=tx0;tx<=tx1;tx++){
    const key=L+':'+tx+':'+ty, t=TILES.get(key);
    if(t){ TILES.delete(key); TILES.set(key,t); tileVis.push(t);
      const sx=tx*span*v.k+v.x, sy=ty*span*v.k+v.y; ctx.drawImage(t.cv,sx,sy,TILE*s+.6,TILE*s+.6); }
    else miss.push([key,L,kz,tx,ty,(tx-cx)**2+(ty-cy)**2]);
  }
  miss.sort((a,b)=>a[5]-b[5]);
  // les tuiles de la marge (fond en cache) restent en file, derrière celles de l'écran
  const mg=(typeof FMARGE!=='undefined'?FMARGE:0)/(TILE*s)+1, deja=new Set(miss.map(q=>q[0]));
  for(const q of tileQ) if(q[1]===L&&!deja.has(q[0])&&q[3]>=tx0-mg&&q[3]<=tx1+mg&&q[4]>=ty0-mg&&q[4]<=ty1+mg){ deja.add(q[0]); miss.push(q); }
  tileQ=miss.map(m=>m.slice(0,5)); if(tileQ.length) pumpTiles();
}
/* étiquettes : forum, palais, extensions, puis grandes rues */
function drawPoi(){
  if(v.k<TU.KD) return;
  const seen=new Set(), list=[], rues=[];
  for(const t of tileVis){ for(const p of t.poi){ const k=p.nom+p.x; if(!seen.has(k)){ seen.add(k); list.push(p); } } for(const r of t.rues){ const k=r.nom+r.x1; if(!seen.has(k)){ seen.add(k); rues.push(r); } } }
  list.sort((a,b)=>a.rang-b.rang);
  for(const p of list){ if(v.k<9) break; if(p.rang===2&&v.k<22) continue; if(p.rang===1&&v.k<14) continue; if(p.rang===3&&v.k<40) continue; if(p.rang===4&&v.k<7) continue;
    if(p.rang>=3){ const sx=p.x*v.k+v.x, sy=p.y*v.k+v.y; if(sx<-60||sy<-20||sx>W+60||sy>H+20) continue; const fs=p.rang===4?12:11;
      ctx.font=`${p.t==='ruines'?'italic 400':'500'} ${fs}px ${SERIF}`; const tw=ctx.measureText(p.nom).width; if(!occFree(sx,sy,tw/2+3,fs*.7)) continue; occMark(sx,sy,tw/2+3,fs*.7);
      ctx.lineWidth=3.5; ctx.strokeStyle='rgba(251,250,248,.9)'; ctx.strokeText(p.nom,sx,sy); ctx.fillStyle=p.t==='ruines'?'#6b6255':p.rang===4?'#3f5866':'#5a4436'; ctx.fillText(p.nom,sx,sy); continue; }
    const sx=p.x*v.k+v.x, sy=p.y*v.k+v.y; if(sx<-50||sy<-20||sx>W+50||sy>H+20) continue;
    const fs=p.rang===2?11:p.rang===1?12:13; ctx.font=`${p.rang===2?'italic 400':'600'} ${fs}px ${SERIF}`;
    const tw=ctx.measureText(p.nom).width; if(!occFree(sx,sy,tw/2+3,fs*.7)) continue; occMark(sx,sy,tw/2+3,fs*.7);
    ctx.lineWidth=3.5; ctx.strokeStyle='rgba(251,250,248,.92)'; ctx.strokeText(p.nom,sx,sy); ctx.fillStyle=p.rang===2?'#4a443b':INK; ctx.fillText(p.nom,sx,sy); }
  // rues : les plus larges d'abord ; un nom seulement s'il tient le long de sa rue
  rues.sort((a,b)=>a.d-b.d);
  for(const r of rues){ if(r.d>=3&&v.k<40) continue; if((r.d===1||r.d===2)&&v.k<18) continue;
    const ax=r.x1*v.k+v.x, ay=r.y1*v.k+v.y, bx=r.x2*v.k+v.x, by=r.y2*v.k+v.y, len=Math.hypot(bx-ax,by-ay);
    const mx=(ax+bx)/2, my=(ay+by)/2; if(mx<-40||my<-40||mx>W+40||my>H+40) continue;
    const fs=r.d<0?13:r.d===0?12:11; ctx.font=`italic 400 ${fs}px ${SERIF}`; const tw=ctx.measureText(r.nom).width; if(tw>len*.8) continue;
    let ang=Math.atan2(by-ay,bx-ax); if(ang>Math.PI/2) ang-=Math.PI; if(ang<-Math.PI/2) ang+=Math.PI;
    const ca=Math.cos(ang), sa=Math.sin(ang), hw=Math.abs(ca)*tw/2+Math.abs(sa)*fs*.5, hh=Math.abs(sa)*tw/2+Math.abs(ca)*fs*.5;
    if(!occFree(mx,my,hw,hh)) continue; occMark(mx,my,hw,hh);
    ctx.save(); ctx.translate(mx,my); ctx.rotate(ang); ctx.lineWidth=3; ctx.strokeStyle='rgba(247,244,238,.95)'; ctx.strokeText(r.nom,0,0); ctx.fillStyle='#5a5246'; ctx.fillText(r.nom,0,0); ctx.restore(); }
}
/* ---------- clic sur un îlot ---------- */
function tuAt(ci,x,y){
  const g=groups.get(cells[ci].o); if(!g||g.t!=='house'||v.k<TU.KD) return null;
  let n=tuRoot(ci), rue=null, rueD=1e18; const TH=34/v.k;
  for(;;){
    if(n.seg&&n.rue){ const d=segDist2(x,y,n.seg[0],n.seg[1],n.seg[2],n.seg[3]); if(d<rueD){ rueD=d; rue=n.rue; } }
    if(n.kind&&n.kind!=='ilot'&&n.kind!=='lot'&&n.kind!=='') break;
    if(n.kind==='ilot'||n.size<TH) break;
    const kids=tuSplit(n); if(!kids.length) break;
    const ch=kids.find(k=>tuInside(k.poly,x,y)); if(!ch) break; n=ch;
  }
  // îlot entier, pas le lot
  while(n.kind==='lot'&&n.up) n=n.up;
  // rue nommée la plus proche, parmi toutes les grandes rues de la cellule
  if(tuRoot(ci).rad) for(const q of tuRoot(ci).rad){ const d=segDist2(x,y,q.x1,q.y1,q.x2,q.y2); if(d<rueD){ rueD=d; rue=q.nom; } }
  const near=(m)=>{ if(m.d>3) return; const k=tuSplit(m); if(m.seg&&m.rue){ const d=segDist2(x,y,m.seg[0],m.seg[1],m.seg[2],m.seg[3]); if(d<rueD){ rueD=d; rue=m.rue; } } k.forEach(near); };
  near(tuRoot(ci));
  return {n,rue,rueM:Math.sqrt(rueD)*KM*1000};
}
function showIlot(ci,x,y){
  const r=tuAt(ci,x,y); if(!r) return false;
  const h=houses.get(cells[ci].o), n=r.n;
  const ob=tuLieuA(ci,x,y);
  const met=n.met, quoi=ob?ob.titre:{place:'Place',jardin:'Jardin',forum:'Forum',palais:'Palais de la maison',ext:n.ext||'Bâtiment de la maison'}[n.kind]||(n.road?'Bord d’avenue (dégagé)':met?(met.t==='ruines'?'Ruines':met.t==='vergers'?'Vergers':'Îlot · '+METIERS[met.t].mot):'Îlot');
  const m2=Math.round(n.size*n.size*KM*KM*1e6/100)*100;
  selected=h.id;
  openSide(quoi,[h.nom,'Niveau '+h.niv].concat(regionOf.has(h.id)?[regionOf.get(h.id)]:[]),
    `<dl>${met?`<dt>Lieu-dit</dt><dd>${esc(met.nom)}</dd>`:''}<dt>Quartier</dt><dd>Maison <a href="#" class="hl" data-k="${esc(h.id)}">${esc(h.nom)}</a>${h.sz&&houses.has(h.sz)?` (vassale de ${esc(houses.get(h.sz).nom)})`:''}</dd>`+
    `${r.rue?`<dt>Rue</dt><dd>${esc(r.rue)}${r.rueM>40?` <small>(à ${r.rueM<1000?Math.round(r.rueM/10)*10+' m':(r.rueM/1000).toFixed(1)+' km'})</small>`:''}</dd>`:''}<dt>Surface</dt><dd>${m2<10000?m2+' m²':(m2/10000).toFixed(1)+' ha'}</dd>${(()=>{ const p=tuPopIlot(n); return p?`<dt>Habitants</dt><dd>≈ ${nbFr(p)}</dd>`:''; })()}</dl>`+
    `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn sm on" id="itFrom">Itinéraire depuis ici</button><button class="btn sm" id="itTo">Itinéraire jusqu’ici</button><button class="btn sm" id="itLien">Copier le lien</button></div>`+(ob?`<p style="margin-top:14px"><a href="#" class="reg-lien" data-nom="${esc(ob.nom)}" style="color:#8a2a22">Chercher « ${esc(ob.nom)} » dans le Registre →</a></p>`:''));
  wireLinks(); tuSel={x,y};
  $('#itLien').onclick=e=>tuCopier('ilot='+f2(x)+','+f2(y),e.currentTarget);
  $('#itFrom').onclick=()=>{ setDist(true); distClick(ci,x,y); };
  $('#itTo').onclick=()=>{ const keep={ci,x,y}; setDist(true); distTarget=keep; $('#dist').innerHTML='<small>Cliquez sur le point de départ</small>'; };
  requestDraw(); return true;
}

/* trajets dans le quartier : en suivant la trame des rues (un coude), pas à vol d'oiseau */
function tuThAt(ci,x,y){ let n=tuRoot(ci); while(n.d<5){ const k=tuSplit(n), ch=k.find(c=>tuInside(c.poly,x,y)); if(!ch) break; n=ch; } return n.th; }
function tuCoude(ci,ax,ay,bx,by){ const th=tuThAt(ci,ax,ay), ux=Math.cos(th), uy=Math.sin(th), du=(bx-ax)*ux+(by-ay)*uy, dv=(bx-ax)*-uy+(by-ay)*ux;
  return {pts:[[ax,ay],[ax+ux*du,ay+uy*du],[bx,by]], len:Math.abs(du)+Math.abs(dv)}; }

/* ---------- trajets par les rues ----------
   Réseau d'une cellule : son pourtour, ses grandes rues et ses rues jusqu'à la profondeur 7 ; plus court chemin. */
function tuReseau(ci,maxD){
  const r=tuRoot(ci), S=[], ring=r.poly;
  for(let i=0;i<ring.length;i+=2){ const j=(i+2)%ring.length; S.push([ring[i],ring[i+1],ring[j],ring[j+1]]); }
  if(r.rad) r.rad.forEach(q=>{ if(tuSegDans(ring,q.x1,q.y1,q.x2,q.y2)) S.push([q.x1,q.y1,q.x2,q.y2]); });
  const go=n=>{ if(n.d>maxD||n.kind==='ilot'||n.kind==='lot') return; const k=tuSplit(n); if(n.seg&&tuSegDans(ring,...n.seg)) S.push(n.seg.slice()); k.forEach(go); };
  go(r); return S;
}
function tuChemin(ci,ax,ay,bx,by){
  const S=tuReseau(ci,7);
  const snap=(x,y)=>{ let best=null,bd=1e18; for(const q of S){ const dx=q[2]-q[0],dy=q[3]-q[1],l=dx*dx+dy*dy; let t=l?((x-q[0])*dx+(y-q[1])*dy)/l:0; t=Math.max(0,Math.min(1,t)); const px=q[0]+dx*t,py=q[1]+dy*t,d=(px-x)**2+(py-y)**2; if(d<bd){bd=d;best=[px,py];} } return best; };
  const A=snap(ax,ay), B=snap(bx,by); if(!A||!B) return null;
  const pts=[A,B]; S.forEach(q=>pts.push([q[0],q[1]],[q[2],q[3]]));
  const key=p=>Math.round(p[0]*1e4)+','+Math.round(p[1]*1e4), id=new Map(), P=[];
  const nid=p=>{ const k=key(p); let i=id.get(k); if(i===undefined){ i=P.length; id.set(k,i); P.push(p); } return i; };
  pts.forEach(nid);
  const adj=P.map(()=>[]);
  for(const q of S){ const dx=q[2]-q[0],dy=q[3]-q[1],l=Math.hypot(dx,dy); if(!l) continue; const on=[];
    for(let i=0;i<P.length;i++){ const p=P[i], t=((p[0]-q[0])*dx+(p[1]-q[1])*dy)/(l*l); if(t<-1e-9||t>1+1e-9) continue; const ex=q[0]+dx*t-p[0], ey=q[1]+dy*t-p[1]; if(ex*ex+ey*ey<1e-8) on.push([t,i]); }
    on.sort((a,b)=>a[0]-b[0]); for(let j=1;j<on.length;j++){ const a=on[j-1][1], b=on[j][1]; if(a===b) continue; const w=(on[j][0]-on[j-1][0])*l; adj[a].push([b,w]); adj[b].push([a,w]); } }
  const s0=id.get(key(A)), s1=id.get(key(B)), n=P.length, dist=new Float64Array(n).fill(1e18), prev=new Int32Array(n).fill(-1), done=new Uint8Array(n); dist[s0]=0;
  for(;;){ let u=-1,bd=1e18; for(let i=0;i<n;i++) if(!done[i]&&dist[i]<bd){bd=dist[i];u=i;} if(u<0||u===s1) break; done[u]=1; for(const [w,c] of adj[u]) if(dist[u]+c<dist[w]){ dist[w]=dist[u]+c; prev[w]=u; } }
  if(dist[s1]>=1e18) return null;
  const path=[]; for(let u=s1;u>=0;u=prev[u]) path.push(P[u]); path.reverse();
  const len=dist[s1]+Math.hypot(ax-A[0],ay-A[1])+Math.hypot(bx-B[0],by-B[1]);
  return {pts:[[ax,ay],...path,[bx,by]],len};
}

/* ---------- plus court chemin entre deux points, sur toutes les rues ----------
   Couloir : les cellules du trajet grossier et leurs voisines. Rues fines (profondeur 7) dans les cellules
   de départ et d'arrivée, grandes rues seulement (profondeur 3) ailleurs, comme un vrai calcul d'itinéraire.
   Temps : 5 km/h sur les avenues, 3 km/h dans les rues (mêmes allures que l'outil Distance). */
function tuSegDans(ring,x1,y1,x2,y2){ for(const t of [.15,.35,.5,.65,.85]) if(!tuInside(ring,x1+(x2-x1)*t,y1+(y2-y1)*t)) return false; return true; }
function tuTrajet(A,B){
  const coarse=route(A.ci,B.ci), set=new Set(coarse); coarse.forEach(i=>ADJ[i].forEach(j=>set.add(j)));
  const S=[];
  for(const ci of set){ const g=groups.get(cells[ci].o); const r=tuRoot(ci), ring=r.poly;
    for(let i=0;i<ring.length;i+=2){ const j=(i+2)%ring.length; S.push([ring[i],ring[i+1],ring[j],ring[j+1],0]); }
    if(r.rad) r.rad.forEach(q=>{ if(tuSegDans(ring,q.x1,q.y1,q.x2,q.y2)) S.push([q.x1,q.y1,q.x2,q.y2,q.road?1:0]); });
    const maxD=(ci===A.ci||ci===B.ci)?7:3;
    const go=n=>{ if(n.d>maxD||n.kind==='ilot'||n.kind==='lot') return; const k=tuSplit(n); if(n.seg&&tuSegDans(ring,...n.seg)) S.push([...n.seg,0]); k.forEach(go); };
    if(g&&g.t==='house') go(r); }
  const snapIn=(ci,x,y)=>{ const ring=tuRoot(ci).poly; let best=null,bd=1e18;
    for(const q of S){ const mx=(q[0]+q[2])/2,my=(q[1]+q[3])/2; if(!tuInside(ring,mx,my)&&!tuInside(ring,q[0],q[1])) continue;
      const dx=q[2]-q[0],dy=q[3]-q[1],l=dx*dx+dy*dy; let t=l?((x-q[0])*dx+(y-q[1])*dy)/l:0; t=Math.max(0,Math.min(1,t)); const px=q[0]+dx*t,py=q[1]+dy*t,d=(px-x)**2+(py-y)**2; if(d<bd){bd=d;best=[px,py];} }
    return best; };
  const a=snapIn(A.ci,A.x,A.y), b=snapIn(B.ci,B.x,B.y); if(!a||!b) return null;
  // sommets : bouts de segments + points de départ et d'arrivée, rangés dans une grille
  const key=p=>Math.round(p[0]*1e4)+','+Math.round(p[1]*1e4), id=new Map(), P=[], GS=.5, grid=new Map();
  const nid=p=>{ const k=key(p); let i=id.get(k); if(i===undefined){ i=P.length; id.set(k,i); P.push(p); const gk=Math.floor(p[0]/GS)+':'+Math.floor(p[1]/GS); (grid.get(gk)||grid.set(gk,[]).get(gk)).push(i); } return i; };
  nid(a); nid(b); S.forEach(q=>{ nid([q[0],q[1]]); nid([q[2],q[3]]); });
  const adj=P.map(()=>[]);
  for(const q of S){ const dx=q[2]-q[0],dy=q[3]-q[1],l=Math.hypot(dx,dy); if(!l) continue; const on=[];
    const x0=Math.floor(Math.min(q[0],q[2])/GS), x1=Math.floor(Math.max(q[0],q[2])/GS), y0=Math.floor(Math.min(q[1],q[3])/GS), y1=Math.floor(Math.max(q[1],q[3])/GS);
    const steps=Math.max(x1-x0,y1-y0)+1;
    // on ne parcourt que les cases de la grille le long du segment
    const seen=new Set();
    for(let s2=0;s2<=steps*2;s2++){ const t=s2/(steps*2), cx=Math.floor((q[0]+dx*t)/GS), cy=Math.floor((q[1]+dy*t)/GS);
      for(let ox=-1;ox<=1;ox++) for(let oy=-1;oy<=1;oy++){ const gk=(cx+ox)+':'+(cy+oy); if(seen.has(gk)) continue; seen.add(gk); const L=grid.get(gk); if(!L) continue;
        for(const i of L){ const p=P[i], tt=((p[0]-q[0])*dx+(p[1]-q[1])*dy)/(l*l); if(tt<-1e-9||tt>1+1e-9) continue; const ex=q[0]+dx*tt-p[0], ey=q[1]+dy*tt-p[1]; if(ex*ex+ey*ey<1e-8) on.push([tt,i]); } } }
    on.sort((u,w)=>u[0]-w[0]); const sp=q[4]?1.03:1; // le plus court en distance ; une avenue ne gagne qu’à longueur presque égale
    for(let j=1;j<on.length;j++){ const u=on[j-1][1], w=on[j][1]; if(u===w) continue; const len=(on[j][0]-on[j-1][0])*l; adj[u].push([w,len/sp,len,q[4]]); adj[w].push([u,len/sp,len,q[4]]); } }
  // Dijkstra avec un tas
  const s0=id.get(key(a)), s1=id.get(key(b)), n=P.length, dist=new Float64Array(n).fill(1e18), prev=new Int32Array(n).fill(-1), pe=new Array(n), heap=[[0,s0]]; dist[s0]=0;
  const push=x=>{ heap.push(x); let i=heap.length-1; while(i>0){ const pa=(i-1)>>1; if(heap[pa][0]<=heap[i][0]) break; [heap[pa],heap[i]]=[heap[i],heap[pa]]; i=pa; } };
  const pop=()=>{ const top=heap[0], last=heap.pop(); if(heap.length){ heap[0]=last; let i=0; for(;;){ const l2=2*i+1,r2=l2+1; let m=i; if(l2<heap.length&&heap[l2][0]<heap[m][0]) m=l2; if(r2<heap.length&&heap[r2][0]<heap[m][0]) m=r2; if(m===i) break; [heap[m],heap[i]]=[heap[i],heap[m]]; i=m; } } return top; };
  while(heap.length){ const [d,u]=pop(); if(d>dist[u]) continue; if(u===s1) break; for(const e of adj[u]){ const nd=d+e[1]; if(nd<dist[e[0]]){ dist[e[0]]=nd; prev[e[0]]=u; pe[e[0]]=e; push([nd,e[0]]); } } }
  if(dist[s1]>=1e18) return null;
  const pts=[]; let len=0, road=0; for(let u=s1;u>=0;u=prev[u]){ pts.push(P[u]); if(pe[u]){ len+=pe[u][2]; if(pe[u][3]) road+=pe[u][2]; } }
  pts.reverse(); const ext=Math.hypot(A.x-a[0],A.y-a[1])+Math.hypot(B.x-b[0],B.y-b[1]);
  return {pts:[[A.x,A.y],...pts,[B.x,B.y]], km:(len+ext)*KM, rk:road*KM};
}

/* ---------- quartiers par métier et ruines ----------
   Une grappe = un nœud de l'arbre qui contient de 3 à 10 îlots : ses îlots sont donc voisins.
   Le métier dépend un peu du domaine de la maison ; les entrepôts préfèrent la côte. */
let showMetiers=true;
const METIERS={
  halles:{mot:'Halles',col:'rgba(176,112,74,A)'}, ateliers:{mot:'Ateliers',col:'rgba(104,78,62,A)'},
  entrepots:{mot:'Entrepôts',col:'rgba(84,106,126,A)'}, casernes:{mot:'Casernes',col:'rgba(128,58,52,A)'},
  scriptoria:{mot:'Scriptoria',col:'rgba(98,86,140,A)'}, vergers:{mot:'Vergers',col:''}, ruines:{mot:'',col:''}};
const MET_DOM={Aegis:{casernes:3},Thyraios:{ateliers:3,casernes:1},Tempus:{scriptoria:3},Morphos:{vergers:3},Arcana:{scriptoria:2,halles:1}};
function tuCompte(n,acc){
  if(acc>10) return acc;
  if(n.kind==='ilot'||(!n.kind&&n.size<tuMinBlock(n.cell))) return acc+1;
  if(n.kind) return acc;
  for(const ch of tuSplit(n)){ acc=tuCompte(ch,acc); if(acc>10) break; }
  return acc;
}
function tuPose_met(n,m){ n.met=m; if(n.kids) n.kids.forEach(k=>tuPose_met(k,m)); }
const ANC_A=['Ar','Tar','Vael','Rhae','Thae','Syl','Cael','Hael'], ANC_M=['','','a','o','e'], ANC_C=['ys','ar','ion','ael','ûn','dûn','ûr','zôn'];
function nomAncien(seed){ const r=k=>tuHash(seed,80+k), p=(a,k)=>a[Math.floor(r(k)*a.length)];
  const c=p(ANC_A,2); return p(ANC_A,0)+(r(5)<.5?c.toLowerCase():'')+p(ANC_M,3)+p(ANC_C,4); }
function tuMetier(n){   // appelé seulement si le parent a plus de 10 îlots : la plus grande grappe possible
  if(n.met||n.kind||n.exts||n.d<2||n.size>4.2*tuMinBlock(n.cell)) return;
  const g=groups.get(cells[n.cell].o); if(!g||g.t!=='house') return;
  const ruine=g.cap!==n.cell&&tuHash(n.cell,91)<.09&&tuHash(n.seed,92)<.05;
  if(!ruine&&tuHash(n.seed,93)>=.12) return;
  const c=tuCompte(n,0); if(c<3||c>10) return;
  let t='ruines', nom;
  if(!ruine){ const h=houses.get(g.key), w={halles:2,ateliers:2,entrepots:1,casernes:1,scriptoria:1,vergers:1}, bonus=MET_DOM[h&&h.dom]||{};
    for(const x in bonus) w[x]+=bonus[x]; if(quai(n.cell)) w.entrepots+=3;
    let tot=0; for(const x in w) tot+=w[x]; let q=tuHash(n.seed,94)*tot; for(const x in w){ q-=w[x]; if(q<0){ t=x; break; } }
    nom=METIERS[t].mot+' '+nomPropre((n.seed*13+7)>>>0); }
  else nom=nomAncien(n.cell*7+3)+' (ruines)';     // un même site ancien par quartier
  tuPose_met(n,{t,nom,root:n});
}

/* ---------- quais, jetées et bassins sur la côte ---------- */
let COTE=null; const QUAIS=new Map();
function cote(){ if(COTE) return COTE; const cnt=new Map(), E=[];
  const K=(a,b,c,d)=>(a<c||(a===c&&b<d))?a+','+b+','+c+','+d:c+','+d+','+a+','+b;
  for(let i=0;i<cells.length;i++){ const r=tuRing(i), e=[]; for(let j=0;j<r.length;j+=2){ const k2=(j+2)%r.length, key=K(r[j],r[j+1],r[k2],r[k2+1]); cnt.set(key,(cnt.get(key)||0)+1); e.push([r[j],r[j+1],r[k2],r[k2+1],key]); } E.push(e); }
  COTE=E.map(e=>e.filter(q=>cnt.get(q[4])===1)); return COTE; }
function quai(i){ if(QUAIS.has(i)) return QUAIS.get(i);
  const E=cote()[i]; let Q=null;
  const g=groups.get(cells[i].o);
  if(E.length&&g&&g.t==='house'){ const cx=cells[i].cx, cy=cells[i].cy, m=1/(KM*1000); Q={edges:E,jet:[],bassin:null,port:null}; const ring=tuRing(i);
    let best=null, bl=0;
    for(const [x1,y1,x2,y2] of E){ const dx=x2-x1, dy=y2-y1, L=Math.hypot(dx,dy); if(!L) continue; const ux=dx/L, uy=dy/L; let nx=-uy, ny=ux;
      { const e2=L*.02, mx=(x1+x2)/2, my=(y1+y2)/2; if(tuInside(ring,mx+nx*e2,my+ny*e2)){ nx=-nx; ny=-ny; } }   // normale vers la mer (un côté creux trompe le centre)
      const e={x1,y1,ux,uy,nx,ny,L}; if(L>bl){ bl=L; best=e; }
      const nj=Math.floor(L/(170*m));
      for(let j=0;j<nj;j++){ const s=tuHash(i*131+j,Math.round(x1*7)&1023); if(s>.42) continue;
        const t=(j+.5)/nj*L, len=(55+tuHash(i*131+j,5)*95)*m, w=13*m, px=x1+ux*t, py=y1+uy*t;
        Q.jet.push([px-ux*w/2,py-uy*w/2, px+ux*w/2,py+uy*w/2, px+ux*w/2+nx*len,py+uy*w/2+ny*len, px-ux*w/2+nx*len,py-uy*w/2+ny*len]); } }
    if(best&&bl>260*m&&(g.cap===i||tuHash(i,95)<.3)){ const e=best, t=e.L/2, bw=Math.min(190*m,e.L*.45), bd=110*m, px=e.x1+e.ux*t, py=e.y1+e.uy*t;
      const P=(u,n)=>[px+e.ux*u-e.nx*n, py+e.uy*u-e.ny*n];
      Q.bassin=[...P(-bw/2,-2*m),...P(bw/2,-2*m),...P(bw/2,bd),...P(-bw/2,bd)];
      const mole=(u,s)=>{ const w=16*m, len=130*m; return [...P(u-w/2,0),...P(u+w/2,0),...P(u+w/2+s*30*m,-len),...P(u-w/2+s*30*m,-len)]; };
      Q.jet=Q.jet.filter(j=>Math.hypot(j[0]-px,j[1]-py)>bw);
      Q.jet.push(mole(-bw/2-8*m,1),mole(bw/2+8*m,-1));
      Q.canal=P(0,bd); const [lx,ly]=P(0,bd*.5); Q.port={nom:'Port '+nomPropre(i*31+5),x:lx,y:ly}; } }
  QUAIS.set(i,Q); return Q; }
function paintQuais(c,cull,k,fade,out){
  const strip=new Path2D(), jet=new Path2D(), bas=new Path2D(); let any=false;
  for(let i=0;i<cells.length;i++){ const b=cells[i].bb; if(b[2]<cull[0]||b[0]>cull[2]||b[3]<cull[1]||b[1]>cull[3]) continue;
    const Q=quai(i); if(!Q) continue; any=true;
    for(const [x1,y1,x2,y2] of Q.edges){ strip.moveTo(x1,y1); strip.lineTo(x2,y2); }
    if(k>=7) for(const p of Q.jet) tuPolyPath(jet,p,0);
    if(Q.bassin&&k>=7){ tuPolyPath(bas,Q.bassin,0); if(out) out.poi.push({x:Q.port.x,y:Q.port.y,nom:Q.port.nom,rang:4,t:'port'}); } }
  if(!any) return;
  c.save(); c.globalAlpha=fade; c.lineJoin='round'; c.lineCap='round';
  const w=Math.max(22*TU.M,1.4/k);
  c.lineWidth=w+1.6/k; c.strokeStyle='rgba(111,104,93,.6)'; c.stroke(strip); c.lineWidth=w; c.strokeStyle='#ece5d6'; c.stroke(strip);
  c.fillStyle=SEA; c.fill(bas); c.lineWidth=Math.max(8*TU.M,1/k); c.strokeStyle='#d9d0bd'; c.stroke(bas);
  c.fillStyle='#ece5d6'; c.fill(jet); c.lineWidth=.9/k; c.strokeStyle='rgba(111,104,93,.75)'; c.stroke(jet);
  c.restore(); }

/* ---------- liens partageables ---------- */
function tuVoir(x,y,k){ const sideW=$('#side').classList.contains('on')?370:0; v={k,x:(W-sideW)/2-x*k,y:H/2+25-y*k}; requestDraw(); }
function tuCopier(h,btn){ const u=location.href.split('#')[0]+'#'+h;
  try{ history.replaceState(null,'','#'+h); }catch(e){}
  const ok=()=>{ btn.textContent='Lien copié'; setTimeout(()=>btn.textContent='Copier le lien',1800); };
  if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok,()=>{ btn.textContent='Lien dans la barre d’adresse'; });
  else btn.textContent='Lien dans la barre d’adresse'; }
const f2=x=>(+x).toFixed(2);
function tuBoutonLien(){ if(dPts.length<2) return;
  const d=$('#dist'), b=document.createElement('button'); b.className='btn sm'; b.style.marginTop='8px'; b.textContent='Copier le lien'; d.appendChild(b);
  b.onclick=()=>tuCopier('trajet='+dPts.map(q=>f2(q.x)+','+f2(q.y)).join(','),b); }
function ouvrirLien(h){
  let m=/^ilot=(-?[\d.]+),(-?[\d.]+)$/.exec(h);
  if(m){ const x=+m[1], y=+m[2], ci=cellAt(x,y); if(ci<0) return false; tuVoir(x,y,40); if(showIlot(ci,x,y)) tuVoir(x,y,40); return true; }
  m=/^trajet=([-\d.,]+)$/.exec(h);
  if(m){ const n=m[1].split(',').map(Number); if(n.length<4||n.length%2||n.some(isNaN)) return false;
    const P=[]; for(let i=0;i<n.length;i+=2){ const ci=cellAt(n[i],n[i+1]); if(ci<0) return false; P.push({ci,x:n[i],y:n[i+1]}); }
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; P.forEach(q=>{ x0=Math.min(x0,q.x); x1=Math.max(x1,q.x); y0=Math.min(y0,q.y); y1=Math.max(y1,q.y); });
    const d=Math.max(x1-x0,y1-y0), k=Math.max(TU.KD*1.3,Math.min(60,(Math.min(W,H)-200)/Math.max(d,.01)));
    $('#side').classList.remove('on'); tuVoir((x0+x1)/2,(y0+y1)/2,k); setDist(true); P.forEach(q=>distClick(q.ci,q.x,q.y)); return true; }
  return false; }
addEventListener('hashchange',()=>{ const h=decodeURIComponent((location.hash||'').slice(1)); if(h) ouvrirLien(h); });

/* ---------- recherche : rues, avenues, forums, palais, ports ---------- */
let TUIDX=null, TUIDX_I=0, TUIDX_OUT=[], TUIDX_VU=new Set();
/* l'index se prépare par morceaux dès que le champ de recherche prend le focus */
function tuIndexFond(){ if(TUIDX) return; const t0=performance.now(); tuIndex(true,t0); if(!TUIDX) setTimeout(tuIndexFond,30); }
function tuIndex(fond,t0){ if(TUIDX) return TUIDX; if(TUIDX_I===0){ TUIDX_OUT=[]; TUIDX_VU=new Set(); } const out=TUIDX_OUT, vu=TUIDX_VU;
  for(let i=TUIDX_I;i<cells.length;i++){ if(fond&&performance.now()-t0>25) return null; TUIDX_I=i+1; const g=groups.get(cells[i].o); if(!g||g.t!=='house') continue; const h=houses.get(g.key), r=tuRoot(i);
    const add=(nom,sub,x,y,seg)=>{ const key=nom+'|'+g.key; if(vu.has(key)) return; vu.add(key); out.push({k:'t',id:key,nom,sub,col:h.col||PARCH,x,y,seg,_n:norm(nom)}); };
    if(r.canal){ add(r.canal.nom,'Canal · '+h.nom,(r.canal.x1+r.canal.x2)/2,(r.canal.y1+r.canal.y2)/2); (r.ponts||[]).forEach(b=>b.nom&&add(b.nom,'Pont · '+h.nom,b.x,b.y)); }
    for(const o of r.obs) if(o.kind==='temple'||o.kind==='cimetiere') add(o.nom,(o.kind==='temple'?'Temple':'Enclos funéraire')+' · '+h.nom,o.cx,o.cy);
    for(const o of r.obs) if(o.kind==='forum'||o.kind==='palais'){ const [x,y]=tuCentroid(o.poly); add((o.kind==='forum'?'Forum ':'Palais ')+h.nom,o.kind==='forum'?'Forum':'Palais de la maison',x,y); }
    if(r.rad) r.rad.forEach(q=>add(q.nom,(q.road?'Avenue':'Grande rue')+' · '+h.nom,(q.x1+q.x2)/2,(q.y1+q.y2)/2,[q.x1,q.y1,q.x2,q.y2]));
    const go=n=>{ if(n.d>3) return; const k=tuSplit(n); if(n.rue&&n.seg){ add(n.rue,'Rue · '+h.nom,(n.seg[0]+n.seg[2])/2,(n.seg[1]+n.seg[3])/2,n.seg); const cn=r.canal, X=cn&&segInter(n.seg[0],n.seg[1],n.seg[2],n.seg[3],cn.x1,cn.y1,cn.x2,cn.y2); if(X) add(tuNomPont(n),'Pont · '+h.nom,X[0],X[1]); } k.forEach(go); }; go(r);
    const Q=quai(i); if(Q&&Q.port) add(Q.port.nom,'Port · '+h.nom,Q.port.x,Q.port.y); }
  TUIDX_I=0; return TUIDX=out; }
let tuFlash=null;
function tuAller(x){ const L=x.seg?Math.hypot(x.seg[2]-x.seg[0],x.seg[3]-x.seg[1]):0, k=x.seg?Math.max(20,Math.min(60,Math.min(W,H)*.6/Math.max(L,.01))):40;
  tuVoir(x.x,x.y,k); if(x.seg){ tuFlash={s:x.seg,t:performance.now()}; (function f(){ requestDraw(); if(tuFlash&&performance.now()-tuFlash.t<2600) requestAnimationFrame(f); else { tuFlash=null; requestDraw(); } })(); }
  else { tuFlash={p:[x.x,x.y],t:performance.now()}; (function f(){ requestDraw(); if(tuFlash&&performance.now()-tuFlash.t<2600) requestAnimationFrame(f); else { tuFlash=null; requestDraw(); } })(); } }
let tuSel=null;                              // îlot ouvert dans le panneau
function drawFlash(){
  if(tuSel&&$('#side').classList.contains('on')&&v.k>=TU.KD){ const sx=tuSel.x*v.k+v.x, sy=tuSel.y*v.k+v.y; ctx.beginPath(); ctx.arc(sx,sy,6,0,7); ctx.fillStyle=ACC; ctx.fill(); ctx.lineWidth=2.4; ctx.strokeStyle='#fff'; ctx.stroke(); }
  if(!tuFlash) return; const a=1-Math.min(1,(performance.now()-tuFlash.t)/2600); ctx.save(); ctx.globalAlpha=a; ctx.strokeStyle=ACC; ctx.lineCap='round';
  if(tuFlash.s){ const s=tuFlash.s; ctx.lineWidth=7; ctx.globalAlpha=a*.55; ctx.beginPath(); ctx.moveTo(s[0]*v.k+v.x,s[1]*v.k+v.y); ctx.lineTo(s[2]*v.k+v.x,s[3]*v.k+v.y); ctx.stroke(); }
  else { const sx=tuFlash.p[0]*v.k+v.x, sy=tuFlash.p[1]*v.k+v.y; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(sx,sy,14+20*(1-a),0,7); ctx.stroke(); }
  ctx.restore(); }

/* ---------- pion et pins à l'échelle de la rue ---------- */
function tuRueProche(ci,x,y){ const r=tuRoot(ci); let rue=null, bd=1e18;
  if(r.rad) for(const q of r.rad){ const d=segDist2(x,y,q.x1,q.y1,q.x2,q.y2); if(d<bd){ bd=d; rue=q.nom; } }
  const go=n=>{ if(n.d>3) return; const k=tuSplit(n); if(n.seg&&n.rue){ const d=segDist2(x,y,n.seg[0],n.seg[1],n.seg[2],n.seg[3]); if(d<bd){ bd=d; rue=n.rue; } } k.forEach(go); }; go(r);
  return rue?{rue,m:Math.sqrt(bd)*KM*1000}:null; }
function tuAdresse(x,y){ const ci=cellAt(x,y); if(ci<0) return ''; const g=groups.get(cells[ci].o); if(!g) return '';
  if(g.t!=='house') return g.name; const r=tuRueProche(ci,x,y); return (r?r.rue+', ':'')+'quartier '+houses.get(g.key).nom; }
/* au zoom du tissu, le pion se pose dans la rue la plus proche (pas dans un bâtiment) */
function tuPose(x,y){ if(v.k<TU.KD) return {x,y}; const ci=cellAt(x,y); if(ci<0) return {x,y}; const g=groups.get(cells[ci].o); if(!g||g.t!=='house') return {x,y};
  let best={x,y}, bd=1e18; for(const q of tuReseau(ci,7)){ const dx=q[2]-q[0],dy=q[3]-q[1],l=dx*dx+dy*dy; let t=l?((x-q[0])*dx+(y-q[1])*dy)/l:0; t=Math.max(0,Math.min(1,t)); const px=q[0]+dx*t,py=q[1]+dy*t,d=(px-x)**2+(py-y)**2; if(d<bd){ bd=d; best={x:px,y:py}; } }
  return best; }

setTimeout(()=>{ const q=document.getElementById('q'); if(q) q.addEventListener('focus',()=>tuIndexFond(),{once:true}); },0);
setTimeout(()=>legend(),0);

/* ---------- canaux et enceinte ancienne ---------- */
const CANAL_W=34;
function tuNomPont(n){ return 'Pont '+nomPropre((n.seed*7+11)>>>0); }                               // largeur d'un canal (m)
function segInter(ax,ay,bx,by,cx,cy,dx,dy){ const rx=bx-ax, ry=by-ay, sx=dx-cx, sy=dy-cy, den=rx*sy-ry*sx; if(Math.abs(den)<1e-12) return null;
  const t=((cx-ax)*sy-(cy-ay)*sx)/den, u=((cx-ax)*ry-(cy-ay)*rx)/den; if(t<0||t>1||u<0||u>1) return null; return [ax+rx*t,ay+ry*t]; }
function tuQuad(x1,y1,x2,y2,w){ const L=Math.hypot(x2-x1,y2-y1)||1, nx=-(y2-y1)/L*w/2, ny=(x2-x1)/L*w/2; return [x1+nx,y1+ny,x2+nx,y2+ny,x2-nx,y2-ny,x1-nx,y1-ny]; }
function tuCanalMur(i,r,ring,cx,cy){
  const m=1/(KM*1000), g=groups.get(cells[i].o);
  // canal : du fond du bassin vers le centre du quartier, sans toucher au forum
  const Q=quai(i);
  if(Q&&Q.canal&&tuHash(i,97)<.75){ const ax=Q.canal[0], ay=Q.canal[1], D=Math.hypot(cx-ax,cy-ay), L=D-1.1;
    if(L>200*m){ const ux=(cx-ax)/D, uy=(cy-ay)/D, bx=ax+ux*L, by=ay+uy*L;
      if(tuSegDans(ring,ax,ay,bx,by)){ const o={kind:'canal',x1:ax-ux*4*m,y1:ay-uy*4*m,x2:bx,y2:by,nom:'Canal '+nomPropre(i*17+3),poly:tuQuad(ax,ay,bx,by,(CANAL_W+12)*m)};
        r.obs.push(o); r.canal=o; r.ponts=[];
        // ponts des grandes rues et des avenues, nommés
        (r.rad||[]).forEach((q,j)=>{ const X=segInter(q.x1,q.y1,q.x2,q.y2,o.x1,o.y1,o.x2,o.y2); if(X) r.ponts.push({x:X[0],y:X[1],ang:Math.atan2(q.y2-q.y1,q.x2-q.x1),w:q.road?AV_W[q.road]:34,nom:'Pont '+nomPropre(i*29+j*7+1)}); }); } } }
  // enceinte ancienne : un arc de muraille brisée, avec des tours, dans quelques quartiers seulement
  if(g&&g.t==='house'&&g.cap!==i&&tuHash(i,98)<.018){
    const Rr=Math.sqrt(tuArea(ring))*.32, ox=cx+(tuHash(i,99)-.5)*Rr*.6, oy=cy+(tuHash(i,100)-.5)*Rr*.6, a0=tuHash(i,101)*6.283, span=1.8+tuHash(i,102)*1.6;
    const N=Math.max(6,Math.round(Rr*span/(40*m))), P=[];
    for(let j=0;j<=N;j++){ const a=a0+span*j/N; P.push([ox+Math.cos(a)*Rr,oy+Math.sin(a)*Rr]); }
    let first=null;
    for(let j=1;j<P.length;j++){ const [x1,y1]=P[j-1], [x2,y2]=P[j];
      if(tuHash(i*53+j,103)<.22) continue;                                  // brèches
      if(!tuInside(ring,x1,y1)||!tuInside(ring,x2,y2)) continue;
      if(r.obs.some(o=>(o.kind==='forum'||o.kind==='palais'||o.kind==='canal')&&tuInside(o.poly,x1,y1))) continue;
      const o={kind:'mur',poly:tuQuad(x1,y1,x2,y2,12*m)}; if(!first){ first=o; } r.obs.push(o);
      if(j%4===0) r.obs.push({kind:'mur',poly:tuRect(x2,y2,13*m,13*m,Math.atan2(y2-y1,x2-x1))}); }
    if(first){ const mid=P[Math.floor(P.length/2)]; first.nom=nomAncien(i*5+1)+' (enceinte)'; first.lx=mid[0]; first.ly=mid[1]; } }
}

/* ---------- population estimée ----------
   Densité selon la richesse : ~460 hab./ha chez les petites maisons, ~160 chez les grandes ; part bâtie 62 %. */
function tuDensite(ci){ return 160+300*(1-tuRich(ci)); }
const POP_MET={halles:.7,ateliers:.9,entrepots:.15,casernes:1.3,scriptoria:.5,vergers:.05,ruines:0};
function tuHa(a){ return a*KM*KM*100; }
function tuArrondi(n){ return n<1000?Math.round(n/10)*10:n<100000?Math.round(n/100)*100:Math.round(n/1000)*1000; }
function tuPopMaison(key){ const g=groups.get(key); if(!g) return 0; let p=0; for(const i of g.idx){ tuRoot(i); p+=tuHa(tuArea(tuRing(i)))*.62*tuDensite(i); } return tuArrondi(p); }
function tuPopIlot(n){ if(n.road) return 0; if(n.kind==='palais'){ return Math.round(40+160*tuRich(n.cell)); }
  if(n.kind&&n.kind!=='ilot'&&n.kind!=='lot'&&n.kind!=='ext') return 0;
  const f=n.met?POP_MET[n.met.t]:1; return tuArrondi(tuHa(n.size*n.size)*.85*tuDensite(n.cell)*f); }
const nbFr=n=>n.toLocaleString('fr-FR');

/* ---------- temples et enclos funéraires, selon le domaine de la maison ----------
   Noms savants (racine du domaine + suffixe de lieu), jamais un mot existant. */
const CULTE={Aegis:{nom:'Aegidarium',forme:'bastion'},Thyraios:{nom:'Thyreum',forme:'feu'},Tempus:{nom:'Temporium',forme:'rond'},Morphos:{nom:'Morphéum',forme:'jardin'},Arcana:{nom:'Arcanarium',forme:'etoile'}};
function tuCulte(i,r,ring,cx,cy){
  const h=r.cap, G=portes().byCell[i]; if(!G||G.length<3) return;
  const m=1/(KM*1000), C=CULTE[h.dom]||{nom:'Sacrarium',forme:'rect'}, th=r.th||0;
  const bis=j=>{ const a=Math.atan2(G[j].y-cy,G[j].x-cx), b=Math.atan2(G[(j+1)%G.length].y-cy,G[(j+1)%G.length].x-cx); let d=b-a; while(d<0) d+=2*Math.PI; return a+d/2; };
  const libre=(P)=>{ for(let q=0;q<P.length;q+=2) if(!tuInside(ring,P[q],P[q+1])) return false; return !r.obs.some(o=>o.kind!=='place'&&polysTouch(o.poly,P)); };
  const ext=r.kids?r.kids.findIndex(k=>k.exts):-1, essais=[];
  for(let j=1;j<G.length;j++) if(j!==ext) essais.push(j);
  essais.sort((a,b)=>tuHash(i*3+a,110)-tuHash(i*3+b,110));
  const poser=(kind,dist,hw,hh)=>{ for(const j of essais){ const a=bis(j); for(const dd of [dist,dist*.8,dist*1.25]){ const x=cx+Math.cos(a)*dd, y=cy+Math.sin(a)*dd, P=tuRect(x,y,hw,hh,a);
      if(libre(P)){ essais.splice(essais.indexOf(j),1); return {x,y,a,P}; } } } return null; };
  const s=.7+.6*r.rich;
  const t=poser('temple',2.3,.32*s,.22*s);
  if(t) r.obs.push({kind:'temple',poly:t.P,cx:t.x,cy:t.y,a:t.a,forme:C.forme,dom:h.dom,nom:C.nom+' '+h.nom,hw:.32*s,hh:.22*s});
  const e=poser('cimetiere',3.2,.42*s,.3*s);
  if(e) r.obs.push({kind:'cimetiere',poly:e.P,cx:e.x,cy:e.y,a:e.a,nom:'Quiétorium '+h.nom,hw:.42*s,hh:.3*s,seed:i});
}
function tuPeindreCulte(c,o,k){
  c.save(); c.translate(o.cx,o.cy); c.rotate(o.a); const w=o.hw, hgt=o.hh;
  if(o.kind==='cimetiere'){ c.fillStyle='#d3d6c2'; c.fillRect(-w,-hgt,2*w,2*hgt); c.lineWidth=Math.max(5*TU.M,.8/k); c.strokeStyle='#8f8a78'; c.strokeRect(-w,-hgt,2*w,2*hgt);
    if(k>14){ c.fillStyle='rgba(95,90,78,.75)'; const st=Math.max(3*TU.M,.7/k); for(let a=-w*.8;a<=w*.8;a+=w*.2) for(let b=-hgt*.75;b<=hgt*.75;b+=hgt*.25) if(tuHash(o.seed*977+Math.round(a*1e3),Math.round(b*1e3)&4095)<.7) c.fillRect(a-st,b-st*1.6,st*2,st*3.2); }
    c.restore(); return; }
  const col=(typeof DOMC!=='undefined'&&DOMC[o.dom])||'#b9a98e';
  c.fillStyle=col; c.strokeStyle='rgba(58,53,46,.85)'; c.lineWidth=Math.max(4*TU.M,.9/k);
  if(o.forme==='jardin'){ c.fillStyle='#c9d4b4'; c.fillRect(-w*1.25,-hgt*1.35,w*2.5,hgt*2.7); c.fillStyle=col; }
  c.beginPath();
  if(o.forme==='rond'){ c.arc(0,0,hgt*1.1,0,7); }
  else if(o.forme==='etoile'){ for(let q=0;q<16;q++){ const a=q*Math.PI/8, rr=q%2?hgt*.7:hgt*1.25; q?c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):c.moveTo(Math.cos(a)*rr,Math.sin(a)*rr); } c.closePath(); }
  else c.rect(-w,-hgt,2*w,2*hgt);
  c.fill(); c.stroke();
  if(o.forme==='bastion'){ const tw=hgt*.42; for(const [a,b] of [[-w,-hgt],[w,-hgt],[w,hgt],[-w,hgt]]){ c.fillRect(a-tw/2,b-tw/2,tw,tw); c.strokeRect(a-tw/2,b-tw/2,tw,tw); } }
  if(o.forme==='feu'){ c.beginPath(); c.arc(0,0,hgt*.38,0,7); c.fillStyle='#8a2a22'; c.fill(); }
  if(o.forme==='rect'||o.forme==='jardin'){ c.beginPath(); c.moveTo(-w*.6,-hgt); c.lineTo(-w*.6,hgt); c.moveTo(w*.6,-hgt); c.lineTo(w*.6,hgt); c.lineWidth=.6/k; c.stroke(); }
  c.restore(); }



/* ---------- lieu nommé sous un point : forum, palais, parc, temple, enclos, port, canal ---------- */
function tuLieuA(ci,x,y){ const r=tuRoot(ci), h=r.cap||houses.get(cells[ci].o);
  let parc=null;
  for(const o of r.obs){ if(!tuInside(o.poly,x,y)) continue;
    if(o.kind==='parc'){ parc=o; continue; }
    if(o.kind==='forum') return {nom:'Forum '+o.house.nom,titre:'Forum '+o.house.nom};
    if(o.kind==='palais') return {nom:'Palais '+o.house.nom,titre:'Palais '+o.house.nom};
    if(o.kind==='temple') return {nom:o.nom,titre:o.nom+' (temple)'};
    if(o.kind==='cimetiere') return {nom:o.nom,titre:o.nom+' (enclos funéraire)'};
    if(o.kind==='canal') return {nom:o.nom,titre:o.nom}; }
  const Q=quai(ci); if(Q&&Q.bassin&&tuInside(Q.bassin,x,y)) return {nom:Q.port.nom,titre:Q.port.nom};
  if(parc&&h) return {nom:'Palais '+h.nom,titre:'Jardins du palais '+h.nom};
  return null; }

/* ---------- jardins clos autour du palais des grandes maisons (niveau 13 et plus) ----------
   Le parc s'étend à l'opposé du forum ; son portail regarde le forum. Il ne coupe ni grande rue ni forum. */
function tuParc(i,r,ring,cx,cy,G,bis,ps,th){
  const forum=r.obs.find(o=>o.kind==='forum'), pal=r.obs.find(o=>o.kind==='palais');
  // au besoin, le palais recule le long de sa bissectrice pour que son parc tienne entre deux grandes rues
  for(const dist of [1.5,2.0,2.6,3.2]) for(const f of [2.1,1.8,1.55,1.35]){
    const pcx=cx+Math.cos(bis)*dist, pcy=cy+Math.sin(bis)*dist, hw=.45*ps*f, hh=.36*ps*f, ox=pcx+Math.cos(bis)*(f-1)*.42, oy=pcy+Math.sin(bis)*(f-1)*.42, P=tuRect(ox,oy,hw,hh,th);
    let ok=true; for(let q=0;q<P.length;q+=2) if(!tuInside(ring,P[q],P[q+1])) ok=false;
    if(ok&&forum&&polysTouch(P,forum.poly)) ok=false;
    if(ok) for(const g of G){ for(let q=0;q<8;q+=2){ const q2=(q+2)%8; if(segsCross(cx,cy,g.x,g.y,P[q],P[q+1],P[q2],P[q2+1])) ok=false; } if(tuInside(P,g.x,g.y)) ok=false; }
    if(!ok) continue;
    if(pal&&dist!==1.5){ pal.poly=tuRect(pcx,pcy,.45*ps,.36*ps,th); let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(let q=0;q<8;q+=2){ x0=Math.min(x0,pal.poly[q]); x1=Math.max(x1,pal.poly[q]); y0=Math.min(y0,pal.poly[q+1]); y1=Math.max(y1,pal.poly[q+1]); } pal.bb=[x0,y0,x1,y1]; }
    let best=0, bd=1e9; for(let q=0;q<8;q+=2){ const q2=(q+2)%8, mx=(P[q]+P[q2])/2, my=(P[q+1]+P[q2+1])/2, d=Math.hypot(mx-cx,my-cy); if(d<bd){ bd=d; best=q; } }
    r.obs.unshift({kind:'parc',poly:P,porte:best,cx:ox,cy:oy,px:pcx,py:pcy,seed:i}); return; }
}
function tuPeindreParc(c,o,k){ const P=o.poly;
  c.save(); const A=new Path2D(); tuPolyPath(A,P,0); c.fillStyle='#c9d4b4'; c.fill(A);
  // allée du portail au palais
  const q=o.porte, q2=(q+2)%8, gx=(P[q]+P[q2])/2, gy=(P[q+1]+P[q2+1])/2;
  c.lineCap='round'; c.lineWidth=Math.max(10*TU.M,1/k); c.strokeStyle='#eee8da'; c.beginPath(); c.moveTo(gx,gy); c.lineTo(o.px,o.py); c.stroke();
  if(k>10){ c.fillStyle='#93a77e'; const tr=Math.max(7*TU.M,1.1/k); for(let j=0;j<40;j++){ const u=tuHash(o.seed*61+j,130), v2=tuHash(o.seed*61+j,131);
      const x=P[0]+(P[2]-P[0])*u+(P[6]-P[0])*v2, y=P[1]+(P[3]-P[1])*u+(P[7]-P[1])*v2; if(Math.hypot(x-o.px,y-o.py)<Math.hypot(P[2]-P[0],P[3]-P[1])*.32) continue; c.beginPath(); c.arc(x,y,tr,0,7); c.fill(); } }
  // mur d'enceinte avec un portail
  c.lineWidth=Math.max(6*TU.M,.9/k); c.strokeStyle='#8f8678'; c.lineCap='butt'; c.beginPath();
  for(let e=0;e<8;e+=2){ const e2=(e+2)%8; if(e===q){ const t1=.36, t2=.64; c.moveTo(P[e],P[e+1]); c.lineTo(P[e]+(P[e2]-P[e])*t1,P[e+1]+(P[e2+1]-P[e+1])*t1); c.moveTo(P[e]+(P[e2]-P[e])*t2,P[e+1]+(P[e2+1]-P[e+1])*t2); c.lineTo(P[e2],P[e2+1]); }
    else { c.moveTo(P[e],P[e+1]); c.lineTo(P[e2],P[e2+1]); } }
  c.stroke(); c.restore(); }

/* ---------- recensement d'un quartier : lieux nommés et grappes par métier ---------- */
function tuRecense(ci){ const r=tuRoot(ci), out=[], h=houses.get(cells[ci].o); if(!h) return out;
  for(const o of r.obs){ const [x,y]=o.cx!==undefined?[o.cx,o.cy]:tuCentroid(o.poly);
    if(o.kind==='forum') out.push({t:'forum',nom:'Forum '+h.nom,x,y});
    else if(o.kind==='palais') out.push({t:'palais',nom:'Palais '+h.nom,x,y});
    else if(o.kind==='temple') out.push({t:'temple',nom:o.nom,x,y});
    else if(o.kind==='cimetiere') out.push({t:'enclos',nom:o.nom,x,y});
    else if(o.kind==='canal') out.push({t:'canal',nom:o.nom,x:(o.x1+o.x2)/2,y:(o.y1+o.y2)/2});
    else if(o.kind==='mur'&&o.nom) out.push({t:'enceinte',nom:o.nom,x:o.lx,y:o.ly}); }
  const Q=quai(ci); if(Q&&Q.port) out.push({t:'port',nom:Q.port.nom,x:Q.port.x,y:Q.port.y});
  (r.ponts||[]).forEach(b=>out.push({t:'pont',nom:b.nom,x:b.x,y:b.y}));
  const visit=n=>{
    if(n.met&&n.met.root===n){ const [x,y]=tuCentroid(n.poly); out.push({t:n.met.t,nom:n.met.nom,x,y}); return; }
    if(n.seg&&n.rue&&r.canal){ const X=segInter(n.seg[0],n.seg[1],n.seg[2],n.seg[3],r.canal.x1,r.canal.y1,r.canal.x2,r.canal.y2); if(X) out.push({t:'pont',nom:tuNomPont(n),x:X[0],y:X[1]}); }
    if(n.kind||n.size<tuMinBlock(n.cell)) return;
    for(const k of tuSplit(n)) visit(k); };
  visit(r); return out; }
const RECENS_NOM={forum:'Forum',palais:'Palais',temple:'Temple',enclos:'Enclos funéraire',port:'Port',canal:'Canal',pont:'Pont',enceinte:'Enceinte',ruines:'Ruines',halles:'Halles',casernes:'Casernes',ateliers:'Ateliers',entrepots:'Entrepôts',scriptoria:'Scriptoria',vergers:'Vergers'};
function tuLigne(o,extra){ return `<div data-x="${o.x}" data-y="${o.y}" style="cursor:pointer"><span class="sw" style="background:${METIERS[o.t]&&METIERS[o.t].col?METIERS[o.t].col.replace('A','.6'):o.t==='vergers'?'#c9d4b4':PARCH}"></span>${esc(o.nom)}<small>${esc(extra||RECENS_NOM[o.t]||'')}</small></div>`; }
function tuBrancherLignes(el){ el.querySelectorAll('[data-x]').forEach(d=>d.onclick=()=>tuAller({x:+d.dataset.x,y:+d.dataset.y})); }

/* inventaire dans la fiche d'une maison (calculé quartier par quartier, sans bloquer) */
function tuInventaire(key){ const g=groups.get(key); if(!g) return; const L=[], ids=g.idx.slice();
  const pas=()=>{ if(selected!==key||!document.getElementById('tuInv')) return;
    const t0=performance.now(); while(ids.length&&performance.now()-t0<30) L.push(...tuRecense(ids.shift()));
    if(ids.length){ setTimeout(pas,0); return; }
    const el=document.getElementById('tuInv'); const cnt={}; L.forEach(o=>cnt[o.t]=(cnt[o.t]||0)+1);
    const lieux=L.filter(o=>['forum','palais','temple','enclos','port','canal','enceinte','ruines'].includes(o.t)), ponts=L.filter(o=>o.t==='pont');
    const mets=['halles','ateliers','entrepots','casernes','scriptoria','vergers'].filter(t=>cnt[t]).map(t=>`${RECENS_NOM[t]} ${cnt[t]}`).join(' · ');
    el.innerHTML=lieux.map(o=>tuLigne(o)).join('')+(ponts.length?`<div style="color:var(--mute);margin-top:4px">${ponts.length} pont${ponts.length>1?'s':''} nommé${ponts.length>1?'s':''}</div>`:'')+
      (mets?`<div style="margin-top:6px"><b style="font-weight:600">Quartiers par métier</b> : ${mets}</div>`:'');
    tuBrancherLignes(el); };
  setTimeout(pas,0); }

/* autour du groupe : le lieu utile le plus proche de chaque sorte, avec le temps à pied par les rues */
function tuAutour(){ if(!pion) return; const el=document.getElementById('tuUtiles'); if(!el) return;
  const ci=cellAt(pion.x,pion.y); if(ci<0){ el.innerHTML='<span style="color:var(--mute)">—</span>'; return; }
  const zone=[ci,...ADJ[ci]].filter(i=>{ const g=groups.get(cells[i].o); return g&&g.t==='house'; }), L=[];
  const pas=()=>{ if(!document.getElementById('tuUtiles')) return; const t0=performance.now();
    while(zone.length&&performance.now()-t0<30) L.push(...tuRecense(zone.shift()));
    if(zone.length){ setTimeout(pas,0); return; }
    const best={}; for(const o of L){ if(!['temple','port','halles','casernes','pont','forum','enclos'].includes(o.t)) continue; const d=Math.hypot(o.x-pion.x,o.y-pion.y); if(!best[o.t]||d<best[o.t].d) best[o.t]={...o,d}; }
    const liste=Object.values(best).sort((a,b)=>a.d-b.d), A={ci,x:pion.x,y:pion.y};
    const rows=liste.map(o=>{ const b=cellAt(o.x,o.y); let km=o.d*KM*1.3; if(b>=0){ const T=tuTrajet(A,{ci:b,x:o.x,y:o.y}); if(T) km=T.km; } const h=km/3;
      return tuLigne(o,(RECENS_NOM[o.t]||'')+' · '+(h<1?Math.max(1,Math.round(h*60))+' min':dur(h))+' à pied'); });
    el.innerHTML=rows.join('')||'<span style="color:var(--mute)">Rien de notable à proximité</span>'; tuBrancherLignes(el); };
  setTimeout(pas,0); }

/* ---------- l'archipel nourricier : un anneau d'îles à ~20 km des côtes ----------
   Généré une fois (graine fixe) : forme de l'île relevée par secteurs d'angle, lissée, puis repoussée de 20 km.
   Les îles portent des champs et des villages ; ni noms ni propriétaires (pas encore tranchés dans le lore). */
let ARCHI=null;
function archipel(){ if(ARCHI) return ARCHI;
  const N=360, rmax=new Float64Array(N); let sx=0,sy=0; cells.forEach(c=>{ sx+=c.cx; sy+=c.cy; }); const ox=sx/cells.length, oy=sy/cells.length;
  for(const c of D.cells){ const p=c.p; for(let q=0;q<p.length;q+=2){ const dx=p[q]-ox, dy=p[q+1]-oy, a=Math.floor(((Math.atan2(dy,dx)+Math.PI*3)%(Math.PI*2))/(Math.PI*2)*N)%N, d=Math.hypot(dx,dy); if(d>rmax[a]) rmax[a]=d; } }
  for(let a=0;a<N;a++) if(!rmax[a]) rmax[a]=rmax[(a+N-1)%N];
  const R=new Float64Array(N); for(let a=0;a<N;a++){ let m=0; for(let d=-14;d<=14;d++) m=Math.max(m,rmax[(a+d+N)%N]); R[a]=m; }
  const Rs=new Float64Array(N); for(let a=0;a<N;a++){ let s=0; for(let d=-10;d<=10;d++) s+=R[(a+d+N)%N]; Rs[a]=s/21; }
  // distance aux côtes : ~30 km en moyenne, qui ondule le long de l'anneau (de 22 à 40 km)
  const ond=t=>(30+5*Math.sin(t*3+1.3)+3*Math.sin(t*7+.4)+1.5*Math.sin(t*13+2.2))/KM;
  const ring=t=>{ const f=((t%(2*Math.PI))+2*Math.PI)%(2*Math.PI)/(2*Math.PI)*N, i=Math.floor(f)%N, u=f-Math.floor(f), r=Rs[i]*(1-u)+Rs[(i+1)%N]*u+ond(t); return [ox+Math.cos(t)*r, oy+Math.sin(t)*r]; };
  // contour organique : bruit à plusieurs fréquences, caps et anses
  const forme=(cx,cy,L,w,th,seed,M)=>{ const P=[], ph=[1,2,3,4,5,6].map(q=>tuHash(seed,40+q)*6.283), am=[.2,.14,.1,.07,.05,.035].map((a,q)=>a*(.6+tuHash(seed,50+q)*.8));
    const bend=(tuHash(seed,60)-.5)*.5;   // île arquée
    for(let j=0;j<M;j++){ const a=j/M*6.283; let nz=1; [2,3,5,7,11,17].forEach((f,q)=>nz+=am[q]*Math.sin(a*f+ph[q])); nz=Math.max(.45,nz);
      let u=Math.cos(a)*L/2*nz, v2=Math.sin(a)*w/2*nz; v2+=bend*(u*u)/(L/2)*.9;
      P.push(cx+u*Math.cos(th)-v2*Math.sin(th), cy+u*Math.sin(th)+v2*Math.cos(th)); } return P; };
  // côtes de la Cité (sommets), rangées dans une grille pour mesurer vite la distance au rivage
  const GC=8/KM, grille=new Map(); cote().forEach(E=>E.forEach(e=>{ for(const [x,y] of [[e[0],e[1]],[e[2],e[3]]]){ const k=Math.floor(x/GC)+':'+Math.floor(y/GC); (grille.get(k)||grille.set(k,[]).get(k)).push(x,y); } }));
  const distCote=(x,y,lim)=>{ const gx=Math.floor(x/GC), gy=Math.floor(y/GC), R=Math.ceil(lim/GC)+1; let b=1e18;
    for(let a=-R;a<=R;a++) for(let c=-R;c<=R;c++){ const L=grille.get((gx+a)+':'+(gy+c)); if(L) for(let q=0;q<L.length;q+=2){ const d=(L[q]-x)**2+(L[q+1]-y)**2; if(d<b) b=d; } } return Math.sqrt(b); };
  const MIN=20/KM, BB=P=>{ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(let q=0;q<P.length;q+=2){ x0=Math.min(x0,P[q]); x1=Math.max(x1,P[q]); y0=Math.min(y0,P[q+1]); y1=Math.max(y1,P[q+1]); } return [x0,y0,x1,y1]; };
  const chevauche=(P,b)=>iles.some(I=>{ const c=I.bb, m=1.2/KM; if(b[2]+m<c[0]||b[0]-m>c[2]||b[3]+m<c[1]||b[1]-m>c[3]) return false;
    if(polysTouch(P,I.P)) return true; return tuInside(I.P,P[0],P[1])||tuInside(P,I.P[0],I.P[1]); });
  // pose une île : repoussée vers le large tant qu'elle est à moins de 20 km des côtes ; abandonnée si elle en chevauche une autre
  const poser=(mk,cx,cy,info)=>{ const ux=(cx-ox)/Math.hypot(cx-ox,cy-oy), uy=(cy-oy)/Math.hypot(cx-ox,cy-oy);
    for(let s=0;s<40;s++){ const dx=ux*s*1.5/KM, dy=uy*s*1.5/KM, P=mk(cx+dx,cy+dy); let ok=true;
      for(let q=0;q<P.length&&ok;q+=2) if(distCote(P[q],P[q+1],MIN)<MIN) ok=false;
      if(!ok) continue; const b=BB(P); if(chevauche(P,b)) return null; const I={P,bb:b,cx:cx+dx,cy:cy+dy,...info}; iles.push(I); return I; }
    return null; };
  const iles=[]; let t=tuHash(7,1)*6.283, n=0; const t1=t+2*Math.PI;
  while(t<t1&&n<160){ n++;
    // tailles : beaucoup d'îles moyennes, quelques très grandes (jusqu'à 40 km, la taille d'une grande maison)
    const [x,y]=ring(t), rr=Math.hypot(x-ox,y-oy), L=(7+Math.pow(tuHash(n,2),1.8)*33)/KM, w=Math.max((4+tuHash(n,3)*9)/KM,L*.32), dt=L/rr;
    const [ax,ay]=ring(t), [bx,by]=ring(t+dt), th=Math.atan2(by-ay,bx-ax)+(tuHash(n,12)-.5)*.5;
    const [cx,cy]=ring(t+dt/2), off=(tuHash(n,4)-.5)*8/KM, nx=Math.cos(th+Math.PI/2), ny=Math.sin(th+Math.PI/2);
    const I=poser((X,Y)=>forme(X,Y,L,w,th,n*13+1,56),cx+nx*off,cy+ny*off,{th,seed:n});
    if(I){ const ns=tuHash(n,8)<.5?1+Math.floor(tuHash(n,13)*3):0;
      for(let q=0;q<ns;q++){ const s2=(.8+tuHash(n*7+q,9)*2.2)/KM, side=tuHash(n*7+q,10)<.5?1:-1, along=(tuHash(n*7+q,14)-.5)*L*.9, d=w*.75+s2*(1.6+q*1.3);
        poser((X,Y)=>forme(X,Y,s2*2*(1+tuHash(n*7+q,15)),s2*1.5,th+tuHash(n*7+q,16)*2,n*131+q,22),I.cx+Math.cos(th)*along+nx*d*side,I.cy+Math.sin(th)*along+ny*d*side,{th,seed:n*100+q+500,petit:true}); } }
    const g=tuHash(n,11); t+=dt+(g<.6?1.5+g*5:5+(g-.6)*25)/rr/KM;
  }
  const all=new Path2D(); for(const I of iles){ tuPolyPath(all,I.P,0); let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(let q=0;q<I.P.length;q+=2){ x0=Math.min(x0,I.P[q]); x1=Math.max(x1,I.P[q]); y0=Math.min(y0,I.P[q+1]); y1=Math.max(y1,I.P[q+1]); } I.bb=[x0,y0,x1,y1]; }
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; iles.forEach(I=>{ x0=Math.min(x0,I.bb[0]); y0=Math.min(y0,I.bb[1]); x1=Math.max(x1,I.bb[2]); y1=Math.max(y1,I.bb[3]); });
  return ARCHI={iles,all,ox,oy,ring,bb:[x0,y0,x1,y1],champs:null}; }
/* champs : chaque île découpée en parcelles d'environ 1 km, quelques villages ; calculés île par île, à la demande */
const CHAMPS=['#dfe3c4','#e8dfbd','#d6dfba','#e4e0c8','#d9d6b0','#cfdcb3'];
function champsIle(I){ if(I.ch) return I.ch;
  const F=CHAMPS.map(()=>new Path2D()), haies=new Path2D(), vill=[];
  const cut=(P,th,seed,d)=>{ const a=tuArea(P), size=Math.sqrt(a)*KM;
    if(size<1.1||d>9){ tuPolyPath(F[Math.floor(tuHash(seed,1)*F.length)],P,0); tuPolyPath(haies,P,0);
      if(tuHash(seed,2)<.07){ const [x,y]=tuCentroid(P); vill.push(x,y,seed); } return; }
    let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; const ux=Math.cos(th),uy=Math.sin(th);
    for(let q=0;q<P.length;q+=2){ const pu=P[q]*ux+P[q+1]*uy, pv=-P[q]*uy+P[q+1]*ux; u0=Math.min(u0,pu);u1=Math.max(u1,pu);v0=Math.min(v0,pv);v1=Math.max(v1,pv); }
    const alongU=(u1-u0)>=(v1-v0), phi=(alongU?th:th+Math.PI/2)+(tuHash(seed,3)-.5)*.5, nx=Math.cos(phi), ny=Math.sin(phi);
    let c0=1e9,c1=-1e9; for(let q=0;q<P.length;q+=2){ const z=P[q]*nx+P[q+1]*ny; c0=Math.min(c0,z); c1=Math.max(c1,z); }
    const c=c0+(c1-c0)*(.35+tuHash(seed,4)*.3), [A1]=tuClip(P,nx,ny,c,1), [B1]=tuClip(P,nx,ny,c,-1);
    if(A1.length<6||B1.length<6){ tuPolyPath(F[0],P,0); return; }
    cut(A1,th+(tuHash(seed,5)-.5)*.3,(seed*31+1)>>>0,d+1); cut(B1,th+(tuHash(seed,6)-.5)*.3,(seed*31+2)>>>0,d+1); };
  cut(I.P,I.th,(I.seed*7919+3)>>>0,0);
  return I.ch={F,haies,vill}; }
const ileVue=(I,vx0,vy0,vx1,vy1)=>!(I.bb[2]<vx0||I.bb[0]>vx1||I.bb[3]<vy0||I.bb[1]>vy1);
function paintArchipel(){ const A=archipel(), k=v.k, vx0=-v.x/k, vy0=-v.y/k, vx1=(W-v.x)/k, vy1=(H-v.y)/k;
  if(A.bb[2]<vx0||A.bb[0]>vx1||A.bb[3]<vy0||A.bb[1]>vy1) return;
  ctx.save(); ctx.setTransform(DPR*k,0,0,DPR*k,v.x*DPR,v.y*DPR); ctx.lineJoin='round';
  // houle autour des îles, comme sur la côte de la Cité
  for(const [w,col] of [[16,'#d3dcde'],[9,'#dbe3e4'],[4,'#e4eaeb']]){ ctx.lineWidth=w; ctx.strokeStyle=col; ctx.stroke(A.all); }
  if(k>=2.2){ for(const I of A.iles){ if(!ileVue(I,vx0,vy0,vx1,vy1)) continue;
      const C=I.ch||construire(()=>champsIle(I)); if(!C){ ctx.fillStyle='#e1e3c8'; ctx.fill(I.p||(I.p=(()=>{ const q=new Path2D(); tuPolyPath(q,I.P,0); return q; })())); continue; }
      C.F.forEach((p,i)=>{ ctx.fillStyle=CHAMPS[i]; ctx.fill(p); }); if(k>=4){ ctx.lineWidth=.7/k; ctx.strokeStyle='rgba(120,130,90,.55)'; ctx.stroke(C.haies); }
      if(k>=3){ ctx.fillStyle='rgba(90,78,62,.8)'; for(let j=0;j<C.vill.length;j+=3){ const s=C.vill[j+2]; for(let q=0;q<6;q++){ const r=.25/KM*Math.sqrt(tuHash(s,20+q)), a=tuHash(s,30+q)*6.283, z=Math.max(.06/KM,1.2/k); ctx.fillRect(C.vill[j]+Math.cos(a)*r-z/2,C.vill[j+1]+Math.sin(a)*r-z/2,z,z); } } } } }
  else { ctx.fillStyle=k<KW?'#e9e4d6':'#e1e3c8'; ctx.fill(A.all); }
  ctx.lineWidth=1.1/k; ctx.strokeStyle=BORDER; ctx.stroke(A.all);
  ctx.restore();
  // nom de l'anneau, en vue lointaine
  if(k<1.6&&k>=KW){ ctx.save(); ctx.setTransform(DPR,0,0,DPR,0,0); ctx.font=`italic 500 ${Math.round(13+k*3)}px ${SERIF}`; ctx.textAlign='center'; ctx.fillStyle='rgba(74,90,96,.85)';
    for(const t of [-Math.PI/2, Math.PI/2]){ const [x,y]=A.ring(t), [x2,y2]=A.ring(t+.01), sx=x*k+v.x, sy=y*k+v.y; if(sx<-100||sy<-40||sx>W+100||sy>H+40) continue;
      const r0=Math.hypot(x-A.ox,y-A.oy)*k, off=t<0?-26:30; ctx.save(); ctx.translate(sx,sy+off); ctx.fillText('Archipel nourricier',0,0); ctx.restore(); }
    ctx.restore(); } }
