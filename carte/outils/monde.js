/* ---------- le monde au-delà des Voiles : continents, au dézoom ----------
   Géographie issue d'une simulation de plaques tectoniques et d'érosion (PyPlatec, graine 3), vectorisée :
   côtes, collines, montagnes, fleuves (écoulement jusqu'à la mer). Coordonnées en km depuis le centre de l'île,
   x vers l'est, y vers le sud. Aucune terre à moins de 1 000 km des côtes des Arcanes.
   Les noms viennent du canon ; leur place sur ces terres est une proposition (rien au Registre). */
let MONDE=null;
// cadre du monde sans construire le monde (pour le dézoom minimal) ; MONDE_BB est écrit dans la page du site
function mondeBB(){ const A=archipel(), P=(x,y)=>[A.ox+x/KM, A.oy+y/KM], bb=MONDE_DATA?MONDE_DATA.bb:MONDE_BB, [x0,y0]=P(bb[0],bb[1]), [x1,y1]=P(bb[2],bb[3]); return [x0,y0,x1,y1]; }
/* données du monde : dans la page (maquette) ou, sur le site, dans deux fichiers chargés au premier dézoom
   (ou quand le navigateur est libre, quelques secondes après l'ouverture, ou à la recherche) */
function mondePret(){ return !!(MONDE_DATA&&BIOMES_DATA); }
let MONDE_CH=null;
function mondeCharger(){ if(mondePret()) return Promise.resolve(); if(MONDE_CH) return MONDE_CH;
  MONDE_CH=Promise.all([MONDE_URL,BIOMES_URL].map(u=>fetch(u).then(r=>{ if(!r.ok) throw new Error(u); return r.json(); })))
    .then(([m,b])=>{ MONDE_DATA=m; BIOMES_DATA=b; monde(); majInc(); legendeMonde(); requestDraw(); })
    .catch(()=>{ setTimeout(()=>{ MONDE_CH=null; },10000); });   // échec : nouvel essai dans 10 s, pas à chaque image
  return MONDE_CH; }
setTimeout(()=>{ const q=document.getElementById('q'); if(q) q.addEventListener('focus',()=>mondeCharger());
  if(!mondePret()) setTimeout(()=>(window.requestIdleCallback||setTimeout)(()=>mondeCharger()),3000); },0);
const KW=0.272;                         // en dessous (échelle de 100 km et plus) : vue du monde, l'île n'est plus qu'une île
function monde(){ if(MONDE) return MONDE;
  const A=archipel(), ox=A.ox, oy=A.oy, P=(x,y)=>[ox+x/KM, oy+y/KM], Dm=MONDE_DATA;
  const dec=(a,s=0)=>{ const L=[]; let x=0,y=0; for(let i=s;i<a.length;i+=2){ x+=a[i]; y+=a[i+1]; L.push(P(x,y)); } return L; };
  const path=(L,closed,p=new Path2D())=>{ p.moveTo(L[0][0],L[0][1]); for(let i=1;i<L.length;i++) p.lineTo(L[i][0],L[i][1]); if(closed) p.closePath(); return p; };
  const bbOf=L=>{ let a=1e18,b=1e18,c=-1e18,d=-1e18; L.forEach(([x,y])=>{ a=Math.min(a,x); c=Math.max(c,x); b=Math.min(b,y); d=Math.max(d,y); }); return [a,b,c,d]; };
  // détail fin : les côtes sont redécoupées (déplacement du milieu), les fleuves adoucis (Chaikin)
  const frac=(L,lev,rough,seed)=>{ for(let l=0;l<lev;l++){ const N=[], n=L.length; for(let i=0;i<n;i++){ const a=L[i], b=L[(i+1)%n], h=tuHash(seed*131+l*7919+i,5)-.5, r=rough*Math.pow(.6,l);
      N.push(a,[(a[0]+b[0])/2-(b[1]-a[1])*h*r,(a[1]+b[1])/2+(b[0]-a[0])*h*r]); } L=N; } return L; };
  const chaikin=(L,it)=>{ for(let t=0;t<it;t++){ const N=[L[0]]; for(let i=0;i<L.length-1;i++){ const a=L[i], b=L[i+1]; N.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]); } N.push(L[L.length-1]); L=N; } return L; };
  // côtes en 4 niveaux de détail (0 = brut … 3 = redécoupé trois fois), choisis selon le zoom
  const brut=Dm.c.map(a=>dec(a)), lods=[];
  const lod=l=>lods[l]||(lods[l]=(()=>{ const rings=brut.map((L,i)=>{ const F=l?frac(L,l,.55,i+1):L; return {F,flat:F.flat(),bb:bbOf(F)}; });
    const tout=new Path2D(); rings.forEach(R=>path(R.F,true,tout)); return {rings,tout}; })());
  const collines=new Path2D(), monts=new Path2D(); let plateau=null;
  Dm.h.forEach((a,i)=>{ const L=dec(a); path(L,true,collines); if(i===Dm.plateau) plateau=path(L,true); });
  const montsL=Dm.m.map(a=>dec(a)); montsL.forEach(L=>path(L,true,monts));
  // montagnes : chevrons semés sur une grille dans les massifs
  const crêtes=[]; montsL.forEach((L,i)=>{ const b=bbOf(L), flat=L.flat(), pas=85/KM;
    for(let y=b[1];y<b[3];y+=pas) for(let x=b[0]+((Math.round(y/pas)%2)?pas/2:0);x<b[2];x+=pas) if(tuInside(flat,x,y)) crêtes.push(x,y); });
  const fleuves=[[],[],[]], flL=[]; Dm.f.forEach((a,i)=>{ const w=a[0]>14000?2:a[0]>3500?1:0, L=dec(a,1); fleuves[w].push(path(chaikin(L,2),false)); if(L.length>1) flL.push({i,w,L,bb:bbOf(L)}); });
  const fl=fleuves.map(list=>{ const p=new Path2D(); list.forEach(q=>p.addPath(q)); return p; });
  const voiles=voilesP().voiles;
  const voilesL=[-40,0,40];
  const villes=Dm.lieux.map(([nom,x,y,t,s])=>{ const [X,Y]=P(x,y); return {nom,x:X,y:Y,t,s}; });
  const selyar=Dm.selyar.map(([x,y])=>P(x,y)), volc=Dm.volc.map(([x,y])=>P(x,y));
  const royaumes=Dm.roy.map(([n,x,y])=>{ const [X,Y]=P(x,y); return {nom:n,x:X,y:Y}; });
  // territoires des nations : teinte légère, capitale et quelques villes
  const TEINTES=['#b9786e','#7fa77f','#7c86b8','#c4a55c','#9a7bae','#6aa9a6','#cf9550','#a96f86','#777','#8ca06a','#6f97bd','#c25e48'];
  const nations=(Dm.nat||[]).map((r,i)=>{ const T=(Dm.terr||[])[i]||{p:[],v:[],cap:''}; const polys=T.p.map(a=>{ const L=[]; let x=0,y=0; for(let j=0;j<a.length;j+=2){ x+=a[j]; y+=a[j+1]; L.push(P(x,y)); } return L; });
    const zone=new Path2D(); polys.forEach(L=>path(L,true,zone)); let big=polys.reduce((b,L)=>L.length>b.length?L:b,[]), lx=0, ly=0; big.forEach(([x,y])=>{ lx+=x; ly+=y; });
    const [X,Y]=P(r[1],r[2]); if(big.length){ lx/=big.length; ly/=big.length; } else { lx=X; ly=Y; }
    const villes=T.v.map(([x,y])=>P(x,y));
    return {nom:r[0],x:/Marbre/.test(r[0])&&villes.length?villes[0][0]:lx,y:/Marbre/.test(r[0])&&villes.length?villes[0][1]:ly,f:r.slice(3),zone,teinte:TEINTES[i%TEINTES.length],cap:T.cap,villes}; });
  // villes nommées, routes de terre, trajets depuis le Grand Port, merveilles et ruines (propositions)
  const m2=Dm.m2||{villes:[],routes:[],traj:[],merv:[],ely:[],bast:[],ruines:[]};
  const decI=a=>{ const L=[]; let x=0,y=0; for(let j=0;j<a.length;j+=2){ x+=a[j]; y+=a[j+1]; L.push(P(x,y)); } return L; };
  const cites=m2.villes.map(([nom,x,y,n,r],i)=>{ const [X,Y]=P(x,y), t=m2.traj[i]; return {type:'ville',nom,x:X,y:Y,nat:n,cap:r===0,traj:t?{mer:t.mer,terre:t.terre,km:t.km,L:chaikin(decI(t.p),3)}:null}; });
  nations.forEach((N,i)=>{ N.type='nation'; N.cites=cites.filter(c=>c.nat===i); N.km2=((Dm.terr||[])[i]||{}).km2||0; });
  cites.forEach(c=>c.N=nations[c.nat]);
  const routesT=m2.routes.map(a=>chaikin(decI(a),2)).filter(L=>L.length>1);
  const pt=(type,nom,x,y,d)=>{ const [X,Y]=P(x,y); return {type,nom,x:X,y:Y,d}; };
  const merv=m2.merv.map(([n,x,y,d])=>pt('merv',n,x,y,d)), ely=m2.ely.map(([n,x,y])=>pt('ely',n,x,y)),
    bast=m2.bast.map(([n,x,y])=>pt('bast',n,x,y)), ruinesA=m2.ruines.map(([x,y])=>pt('ruine','ruines arcaniques',x,y));
  // mers et détroits (noms proposés, sauf le détroit d'Eren)
  const mers=(Dm.mers||[]).map(([n,x,y,s])=>{ const [X,Y]=P(x,y); return {type:'mer',nom:n,x:X,y:Y,s}; });
  if(Dm.detroit){ const [X,Y]=P(Dm.detroit[1],Dm.detroit[2]); mers.push({type:'mer',nom:Dm.detroit[0],x:X,y:Y,s:.5,detroit:true}); }
  const noms=Dm.terres.map(([n,x,y])=>{ const [X,Y]=P(x,y); return {nom:n,x:X,y:Y}; });
  // noms géographiques proposés : chaînes, déserts, forêts, fleuves (le nom d'un fleuve suit son cours)
  const geo=(Dm.geo||[]).map(g=>{ if(g.k==='fleuve'){ const a=Dm.f[g.i]; if(!a) return null; const L=dec(a,1); let tot=0; for(let i=1;i<L.length;i++) tot+=Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]);
      let acc=0, m=0; for(let i=1;i<L.length;i++){ acc+=Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]); if(acc>=tot/2){ m=i; break; } }
      const q=L[Math.min(m+2,L.length-1)], pp=L[Math.max(m-2,0)]; let ang=Math.atan2(q[1]-pp[1],q[0]-pp[0]); if(ang>Math.PI/2) ang-=Math.PI; if(ang<-Math.PI/2) ang+=Math.PI;
      return {type:'geo',k:'fleuve',nom:g.nom,x:(pp[0]+q[0])/2,y:(pp[1]+q[1])/2,ang,L}; }
    const [X,Y]=P(g.x,g.y); return {type:'geo',k:g.k,nom:g.nom,x:X,y:Y,ang:g.ang*Math.PI/180,nat:g.nat,len:g.len}; }).filter(Boolean);
  // routes de mer depuis le Grand Port, au travers des Voiles
  const gp=D.lieux.find(l=>/grand port/i.test(l.nom)), g0=gp?[gp.x,gp.y]:P(0,-120);
  const buts=[villes.find(c=>c.nom==='Velkar'),villes.find(c=>c.nom==='Edran'),villes.find(c=>c.nom==='Eren'),{x:selyar[0][0],y:selyar[0][1]}];
  const routes=buts.map((b,i)=>{ const mx=(g0[0]+b.x)/2, my=(g0[1]+b.y)/2, dx=b.x-g0[0], dy=b.y-g0[1], c=.1*(i%2?1:-1);
    const p=new Path2D(); p.moveTo(g0[0],g0[1]); p.quadraticCurveTo(mx-dy*c,my+dx*c,b.x,b.y); return p; });
  const [x0,y0]=P(MONDE_DATA.bb[0],MONDE_DATA.bb[1]), [x1,y1]=P(MONDE_DATA.bb[2],MONDE_DATA.bb[3]);
  // terra incognita : ce que les Arcanes ne connaissent pas (voilé pour les joueurs, transparent pour le MJ)
  const inc=new Path2D(); inc.rect(x0-5e4,y0-5e4,x1-x0+1e5,y1-y0+1e5);
  ((Dm.inc||{}).p||[]).forEach(a=>{ const L=decI(a); if(L.length>2) path(L,true,inc); });
  const incL=((Dm.inc||{}).l||[]).map(([x,y])=>P(x,y));
  const tc=document.createElement('canvas').getContext('2d'), dedans=(x,y)=>!!(Dm.inc&&tc.isPointInPath(inc,x,y,'evenodd'));
  [...cites,...merv,...ely,...bast,...ruinesA,...mers,...villes,...royaumes,...noms,...geo].forEach(o=>o.inc=dedans(o.x,o.y));
  bast.forEach(o=>o.secret=true); ruinesA.forEach(o=>o.secret=true);
  selyar.forEach(q=>q.inc=dedans(q[0],q[1])); volc.forEach(q=>q.inc=dedans(q[0],q[1]));
  return MONDE={dedans,geo,inc,incL,lod,get terres(){ return lod(3).rings.map(R=>({L:R.F,bb:R.bb})); },cites,routesT,merv,ely,bast,ruinesA,mers,nations,collines,monts,plateau,crêtes,fl,flL,voiles,villes,selyar,volc,royaumes,noms,routes,bb:[x0,y0,x1,y1],ox,oy,P}; }
/* côtes à dessiner pour la vue : niveau de détail selon le zoom ; au-delà d'un certain zoom,
   chaque contour est découpé au cadre de la vue (plus une marge), pour ne tracer que ce qui se voit */
let GEO_V=null;
// trace seulement les segments d'une ligne qui touchent la vue (les pointillés d'une longue route hors champ coûtent cher)
function tracerVu(L,x0,y0,x1,y1){ const m=(x1-x0)*.05; x0-=m; y0-=m; x1+=m; y1+=m; let ouvert=false;
  for(let i=1;i<L.length;i++){ const a=L[i-1], b=L[i];
    if(Math.max(a[0],b[0])<x0||Math.min(a[0],b[0])>x1||Math.max(a[1],b[1])<y0||Math.min(a[1],b[1])>y1){ ouvert=false; continue; }
    if(!ouvert){ ctx.moveTo(a[0],a[1]); ouvert=true; } ctx.lineTo(b[0],b[1]); } }
/* de près, au-delà du 3e niveau : chaque arête proche de la vue est redécoupée jusqu'à ~6 px.
   Le hasard est tiré des extrémités de l'arête : la côte reste la même d'une vue à l'autre. */
function hashSeg(ax,ay,bx,by){ const q=v=>Math.round(v*512)|0; return tuHash((Math.imul(q(ax),73856093)^Math.imul(q(ay),19349663))>>>0,(Math.imul(q(bx),83492791)^Math.imul(q(by),-1640531535))>>>0); }
function affiner(F,k,x0,y0,x1,y1){ const out=[], lim=6/k, n=F.length;
  const sub=(ax,ay,bx,by,d)=>{ const dx=bx-ax, dy=by-ay, L=Math.hypot(dx,dy), m=L*.35;
    if(L<lim||d>16||Math.max(ax,bx)+m<x0||Math.min(ax,bx)-m>x1||Math.max(ay,by)+m<y0||Math.min(ay,by)-m>y1){ out.push(ax,ay); return; }
    const h=hashSeg(ax,ay,bx,by)-.5, mx=(ax+bx)/2-dy*h*.3, my=(ay+by)/2+dx*h*.3; sub(ax,ay,mx,my,d+1); sub(mx,my,bx,by,d+1); };
  for(let i=0;i<n;i+=2){ const j=(i+2)%n; sub(F[i],F[i+1],F[j],F[j+1],0); }
  return out; }
function chaikinL(L,it){ for(let t=0;t<it;t++){ const N=[L[0]]; for(let i=0;i<L.length-1;i++){ const a=L[i], b=L[i+1]; N.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]); } N.push(L[L.length-1]); L=N; } return L; }
/* fleuves de près : méandres (grands détours retenus, petits marqués), adoucis ; largeur réelle 0,15 / 0,35 / 0,7 km */
const FL_FIN=new Map();
function fleuveFin(F){ let L=FL_FIN.get(F.i); if(L) return L;
  const P=F.L.slice(), a=P[P.length-2], b=P[P.length-1], d=Math.hypot(b[0]-a[0],b[1]-a[1])||1; P.push([b[0]+(b[0]-a[0])/d*4/KM,b[1]+(b[1]-a[1])/d*4/KM]);   // l'embouchure touche la côte redécoupée
  const out=[P[0]];
  const sub=(a,b,dd)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], len=Math.hypot(dx,dy)*KM; if(len<.45||dd>9){ out.push(b); return; }
    const r=len>4?.18:.5, h=hashSeg(a[0],a[1],b[0],b[1])-.5, m=[(a[0]+b[0])/2-dy*h*r,(a[1]+b[1])/2+dx*h*r]; sub(a,m,dd+1); sub(m,b,dd+1); };
  for(let i=1;i<P.length;i++) sub(P[i-1],P[i],0);
  L=chaikinL(out,2); FL_FIN.set(F.i,L); if(FL_FIN.size>40) FL_FIN.delete(FL_FIN.keys().next().value); return L; }
function paintFleuvesFins(M,k,vx0,vy0,vx1,vy1){ const LW=[.15,.35,.7], mg=5/KM, f=Math.max(0,(.6-k)/.25); ctx.strokeStyle='#9fb5bb';
  for(let w=0;w<3;w++){ ctx.beginPath(); for(const F of M.flL){ if(F.w!==w||F.bb[2]+mg<vx0||F.bb[0]-mg>vx1||F.bb[3]+mg<vy0||F.bb[1]-mg>vy1) continue; tracerVu(fleuveFin(F),vx0,vy0,vx1,vy1); }
    const wp=[.8,1.3,2][w]; ctx.lineWidth=Math.max(wp/k,LW[w]/KM,wp*1.5/KM*f); ctx.stroke(); } }
function mondeGeo(M,k,vx0,vy0,vx1,vy1){ const l=k<.03?0:k<.1?1:k<.35?2:3, L=M.lod(l);
  if(k<.03) return {p:L.tout,vide:false};
  const key=[l,Math.round(vx0),Math.round(vy0),Math.round(vx1),Math.round(vy1)].join(); if(GEO_V&&GEO_V.key===key) return GEO_V;
  const m=140/k, x0=vx0-m, y0=vy0-m, x1=vx1+m, y1=vy1+m, p=new Path2D(); let n=0;
  for(const R of L.rings){ if(R.bb[2]<x0||R.bb[0]>x1||R.bb[3]<y0||R.bb[1]>y1) continue; let F=R.flat; if(l===3&&k>=.5) F=affiner(F,k,x0,y0,x1,y1);
    if(R.bb[0]<x0||R.bb[2]>x1||R.bb[1]<y0||R.bb[3]>y1){ [F]=tuClip(F,1,0,x1,1); if(F.length>=6) [F]=tuClip(F,1,0,x0,-1); if(F.length>=6) [F]=tuClip(F,0,1,y1,1); if(F.length>=6) [F]=tuClip(F,0,1,y0,-1); }
    if(F.length<6) continue; tuPolyPath(p,F,0); n++; }
  return GEO_V={key,p,vide:!n}; }
/* les Voiles, peintes une fois dans trois images, puis posées (et animées) à chaque dessin */
let VOILES_IMG=null;
// les Voiles : un anneau mouvant à ~330 km (tiré de l'archipel seul : dessinées même avant le chargement du monde)
let VOILES_P=null;
function voilesP(){ if(VOILES_P) return VOILES_P; const A=archipel(), P=(x,y)=>[A.ox+x/KM,A.oy+y/KM];
  const voile=dk=>{ const p=new Path2D(); for(let j=0;j<=240;j++){ const t=j/240*6.283, r=330+45*Math.sin(t*3+1.1)+28*Math.sin(t*7+.3)+14*Math.sin(t*13+2)+dk, [x,y]=P(Math.cos(t)*r,Math.sin(t)*r); j?p.lineTo(x,y):p.moveTo(x,y); } p.closePath(); return p; };
  return VOILES_P={ox:A.ox,oy:A.oy,voiles:[voile(-40),voile(0),voile(40)]}; }
function voilesImg(){ if(VOILES_IMG) return VOILES_IMG; const M=voilesP(), H=500/KM, S=1280, s=S/(2*H);
  const C=[['rgba(118,168,176,.16)',70],['rgba(140,128,186,.13)',40],['rgba(170,200,205,.22)',14]];
  VOILES_IMG={H,c:[0,1,2].map(j=>{ const cv=document.createElement('canvas'); cv.width=cv.height=S; const g=cv.getContext('2d');
    g.setTransform(s,0,0,s,S/2-M.ox*s,S/2-M.oy*s); g.lineJoin='round';
    for(const i of [(j+2)%3,j]){ g.strokeStyle=C[i][0]; g.lineWidth=C[i][1]/KM; g.stroke(M.voiles[j]); } return cv; })};
  const u=document.createElement('canvas'); u.width=u.height=S; const g=u.getContext('2d'); VOILES_IMG.c.forEach(cv=>g.drawImage(cv,0,0)); VOILES_IMG.un=u; return VOILES_IMG; }
/* en vue lointaine, les Voiles ondulent sur leur propre calque : le navigateur anime trois images (CSS),
   la carte n'est pas redessinée (avant : toute la carte, six fois par seconde) */
const voilesAnim=()=>MOUV&&v.k<KW&&!exporting;
let VOILES_DOM=null, VOILES_POS='';
function voilesPlacer(){ const on=voilesAnim(); if(!on&&!VOILES_DOM) return;
  if(!VOILES_DOM){ const VI=voilesImg(), d=document.createElement('div'); d.id='voilesAnim'; d.setAttribute('aria-hidden','true');
    VI.c.forEach((c,j)=>{ const r=document.createElement('div'); r.className='vr'; r.style.animationDelay=(-j*11)+'s'; const im=c;
      im.className='vc'; im.style.animationDelay=`${-j*4.7}s,${-j*3.1}s`; r.appendChild(im); d.appendChild(r); });
    document.getElementById('cv').after(d); VOILES_DOM=d; }
  const d=VOILES_DOM; if(!on){ if(VOILES_POS){ d.style.display='none'; VOILES_POS=''; } return; }
  const V=voilesP(), VI=voilesImg(), k=v.k, z=2*VI.H*k, pos=`translate(${((V.ox-VI.H)*k+v.x).toFixed(1)}px,${((V.oy-VI.H)*k+v.y).toFixed(1)}px)|${z.toFixed(1)}`;
  if(pos===VOILES_POS) return; VOILES_POS=pos; d.style.display='block'; d.style.width=d.style.height=z.toFixed(1)+'px'; d.style.transform=pos.split('|')[0]; }
function paintMonde(){ if(v.k>=.6&&!enMonde()) return; const k=v.k, vx0=-v.x/k, vy0=-v.y/k, vx1=(W-v.x)/k, vy1=(H-v.y)/k;
  ctx.save(); ctx.setTransform(DPR*k,0,0,DPR*k,v.x*DPR,v.y*DPR); ctx.lineJoin='round'; ctx.lineCap='round';
  // les Voiles, comme une aurore sur la mer (immobiles ici ; en vue lointaine, elles ondulent sur leur calque)
  if(k<.6&&!voilesAnim()){ const VI=voilesImg(), V=voilesP(); ctx.globalAlpha=Math.min(1,(.6-k)/.3); ctx.drawImage(VI.un,V.ox-VI.H,V.oy-VI.H,2*VI.H,2*VI.H); ctx.globalAlpha=1; }
  if(!mondePret()){ if(k<.45) mondeCharger(); ctx.restore(); return; }
  const M=monde();
  const G=mondeGeo(M,k,vx0,vy0,vx1,vy1);
  if(k<.5&&k>=.012){ ctx.setLineDash([6/k,6/k]); ctx.lineWidth=1.2/k; ctx.strokeStyle='rgba(74,90,96,.45)'; M.routes.forEach(p=>ctx.stroke(p)); ctx.setLineDash([]); }
  if(G.vide){ ctx.restore(); return; }
  for(const [w,col] of [[60,'#d6dee0'],[16,'#e2e8e9']]){ ctx.lineWidth=Math.min(Math.max(w/KM,w/12/k),w*2/k); ctx.strokeStyle=col; ctx.stroke(G.p); }
  ctx.fillStyle='#e9e4d6'; ctx.fill(G.p,'evenodd');
  ctx.save(); ctx.clip(G.p,'evenodd');
  paintBiomesTeinte(k);
  for(const N of M.nations){ ctx.globalAlpha=.2; ctx.fillStyle=N.teinte; ctx.fill(N.zone,'evenodd'); ctx.globalAlpha=.55; ctx.lineWidth=1.2/k; ctx.strokeStyle=N.teinte; ctx.stroke(N.zone); ctx.globalAlpha=1; }
  const Z1=k>=.014, Z2=k>=.022;    // le plus large : territoires et capitales seulement
  if(Z1){ ctx.fillStyle='rgba(176,150,112,.22)'; ctx.fill(M.collines,'evenodd');
  if(M.plateau){ ctx.fillStyle='rgba(176,106,84,.26)'; ctx.fill(M.plateau); }   // pierre rouge de Kharad
  ctx.fillStyle='rgba(140,112,86,.28)'; ctx.fill(M.monts,'evenodd');
  if(k>=.3) paintCampagne(M,k,vx0,vy0,vx1,vy1);
  if(k>=.35) paintFleuvesFins(M,k,vx0,vy0,vx1,vy1);
  else { ctx.strokeStyle='#9fb5bb'; [.8,1.3,2].forEach((w,i)=>{ if(i===0&&!Z2) return; ctx.lineWidth=Math.max(w/k,w*1.5/KM); ctx.stroke(M.fl[i]); }); }
  // routes de terre entre les villes
  ctx.setLineDash([4/k,3/k]); ctx.lineWidth=Math.max(1/k,.05/KM); ctx.strokeStyle='rgba(122,92,62,.55)'; ctx.beginPath(); M.routesT.forEach(L=>tracerVu(L,vx0,vy0,vx1,vy1)); ctx.stroke(); ctx.setLineDash([]); }
  if(k>=.6) paintCites(M,k);
  ctx.restore();
  ctx.lineWidth=1.1/k; ctx.strokeStyle=BORDER; ctx.stroke(G.p);
  // trajet depuis le Grand Port vers la ville choisie
  if(MONDE_SEL&&MONDE_SEL.traj){ const L=MONDE_SEL.traj.L; ctx.beginPath(); tracerVu(L,vx0,vy0,vx1,vy1);
    ctx.lineWidth=4/k; ctx.strokeStyle='rgba(251,250,248,.8)'; ctx.stroke(); ctx.setLineDash([7/k,5/k]); ctx.lineWidth=2/k; ctx.strokeStyle=ACC; ctx.stroke(); ctx.setLineDash([]); }
  // montagnes et volcans
  if(!Z1){ paintMondeDist(k); paintInconnu(M,k); ctx.restore(); return; }
  const hz=Math.max(16/KM,5/k);
  ctx.save(); ctx.clip(G.p,'evenodd'); const bioOk=paintBiomesIcones(k,vx0,vy0,vx1,vy1,G); ctx.restore();
  ctx.lineWidth=1.1/k; ctx.strokeStyle='rgba(96,86,72,.75)';
  if(!bioOk){ ctx.beginPath(); for(let i=0;i<M.crêtes.length;i+=2){ const x=M.crêtes[i], y=M.crêtes[i+1]; if(x<vx0-hz||x>vx1+hz||y<vy0-hz||y>vy1+hz) continue; const h=hz*(.8+tuHash(i,7)*.5); ctx.moveTo(x-h*.8,y+h*.35); ctx.lineTo(x,y-h*.6); ctx.lineTo(x+h*.8,y+h*.35); } ctx.stroke(); }
  ctx.strokeStyle='rgba(138,62,40,.85)'; for(const q of M.volc){ if(voile(q)) continue; const [x,y]=q, h=hz*1.2; ctx.beginPath(); ctx.moveTo(x-h,y+h*.45); ctx.lineTo(x-h*.2,y-h*.6); ctx.lineTo(x+h*.2,y-h*.6); ctx.lineTo(x+h,y+h*.45); ctx.stroke(); }
  paintMondeDist(k);
  paintInconnu(M,k);
  ctx.restore(); }
/* noms du monde, en espace écran (après les noms de l'île) */
function paintMondeNoms(){ const k=v.k; NAT_HIT=[];
  if((k>=.6&&!enMonde())||!mondePret()){ ctx.save(); ctx.setTransform(DPR,0,0,DPR,0,0); paintPhares(null,k); ctx.restore(); return; }
  const M=monde();
  ctx.save(); ctx.setTransform(DPR,0,0,DPR,0,0); ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineJoin='round';
  const txt=(t,sx,sy,font,col,halo)=>{ ctx.font=font; const w=ctx.measureText(t).width, fs=parseFloat(font.match(/(\d+(\.\d+)?)px/)[1]);
    if(sx<-w||sx>W+w||sy<-30||sy>H+30||!occFree(sx,sy,w/2+2,fs*.6)) return false; occMark(sx,sy,w/2+2,fs*.6);
    ctx.lineWidth=halo; ctx.strokeStyle='rgba(251,250,248,.85)'; ctx.strokeText(t,sx,sy); ctx.fillStyle=col; ctx.fillText(t,sx,sy); return true; };
  const caps=(t,sx,sy,fs,col)=>{ ctx.font=`600 ${fs}px ${DISPLAY}`; const T=t.toUpperCase(), sp=fs*.35; let tw=0; const ws=[...T].map(c=>{ const w=ctx.measureText(c).width; tw+=w+sp; return w; }); tw-=sp;
    if(!occFree(sx,sy,tw/2,fs*.6)) return; occMark(sx,sy,tw/2,fs*.6); let x=sx-tw/2; [...T].forEach((c,i)=>{ ctx.lineWidth=3; ctx.strokeStyle='rgba(251,250,248,.7)'; ctx.strokeText(c,x+ws[i]/2,sy); ctx.fillStyle=col; ctx.fillText(c,x+ws[i]/2,sy); x+=ws[i]+sp; }); };
  paintPhares(M,k);
  if(k>=.6){ if(enMonde()) nomsCites(M,k,txt); ctx.restore(); return; }
  // l'île et son archipel, quand ils ne sont plus qu'une île
  if(k<KW){ const A=archipel(), sx=M.ox*k+v.x, sy=A.bb[3]*k+v.y+16; ctx.font=`700 ${Math.round(13+k*30)}px ${DISPLAY}`; txt('Les Arcanes',sx,sy,ctx.font,INK,4); }
  if(k<.6){ const R=M.P(0,-372), sx=R[0]*k+v.x, sy=R[1]*k+v.y; txt('Les Voiles',sx,sy,`italic 500 ${Math.round(12+k*8)}px ${SERIF}`,'rgba(86,96,140,.85)',3); }
  if(k<.2&&k>=.007) for(const T of M.noms){ if(voile(T)) continue; const fs=Math.round(Math.min(26,13+k*120)); caps(T.nom,T.x*k+v.x,T.y*k+v.y,fs,'rgba(58,53,46,.55)'); }
  // mers et détroits
  if(k>=.01) for(const S of M.mers){ if(voile(S)||(S.detroit&&k<.03)) continue; const fs=Math.round(Math.min(S.detroit?13:20,(S.detroit?10:12)+k*90*S.s));
    txt(S.nom,S.x*k+v.x,S.y*k+v.y,`italic 500 ${fs}px ${SERIF}`,'rgba(70,104,120,.75)',3); }
  // nations d'aujourd'hui (Codex Arcana) : capitales (carré noir), noms, puis villes au zoom ; tout est cliquable
  const capXY=N=>{ const [cx,cy]=N.villes[0]; return [cx*k+v.x,cy*k+v.y]; };
  if(k<KW) for(const N of M.nations){ if(!N.villes.length) continue; const [sx,sy]=capXY(N); ctx.fillStyle=INK; ctx.fillRect(sx-3.5,sy-3.5,7,7); ctx.lineWidth=1.4; ctx.strokeStyle=PARCH; ctx.strokeRect(sx-3.5,sy-3.5,7,7); occMark(sx,sy,6,6); const c=N.cites.find(c=>c.cap); if(c) NAT_HIT.push([sx-7,sy-7,sx+7,sy+7,c]); }
  if(k<KW) for(const N of M.nations){ const fs=Math.round(Math.min(16,12+k*40)), marbre=/Marbre/.test(N.nom);
    for(const dy of marbre?[-18,18]:[0,-18,18,-34,34]){ const sx=N.x*k+v.x, ty=N.y*k+v.y+dy;
      if(txt(N.nom,sx,ty,`600 ${fs}px ${SERIF}`,'#4a3f36',4)){ ctx.font=`600 ${fs}px ${SERIF}`; const w=ctx.measureText(N.nom).width; NAT_HIT.push([sx-w/2-4,ty-fs*.7,sx+w/2+4,ty+fs*.7,N]); break; } } }
  if(k<KW) for(const N of M.nations){ if(!N.villes.length) continue; const [sx,sy]=capXY(N);
    const c=N.cites.find(c=>c.cap); if(N.cap){ ctx.font=`italic 600 11.5px ${SERIF}`; const w=ctx.measureText(N.cap).width; let x=sx+w/2+12; if(!txt(N.cap,x,sy,ctx.font,INK,3.5)){ x=sx-w/2-12; if(!txt(N.cap,x,sy,ctx.font,INK,3.5)) x=null; } if(x!==null&&c) NAT_HIT.push([x-w/2,sy-8,x+w/2,sy+8,c]); } }
  if(k<KW&&k>=.022) for(const c of M.cites){ if(c.cap||voile(c)) continue; const sx=c.x*k+v.x, sy=c.y*k+v.y; if(sx<-60||sy<-20||sx>W+60||sy>H+20) continue;
    ctx.beginPath(); ctx.arc(sx,sy,2.6,0,7); ctx.fillStyle=PARCH; ctx.fill(); ctx.lineWidth=1.3; ctx.strokeStyle=INK; ctx.stroke(); NAT_HIT.push([sx-6,sy-6,sx+6,sy+6,c]);
    if(k>=.04){ ctx.font=`500 11px ${SERIF}`; const w=ctx.measureText(c.nom).width; if(txt(c.nom,sx,sy-10,ctx.font,'#3f372f',3)) NAT_HIT.push([sx-w/2,sy-17,sx+w/2,sy-3,c]); } }
  // merveilles, ruines élythéennes, ruines des Arcanes, bastions scellés
  if(k<KW&&k>=.03) for(const o of [...M.merv,...M.ely,...M.bast,...M.ruinesA]){ if(voile(o)) continue; const sx=o.x*k+v.x, sy=o.y*k+v.y; if(sx<-80||sy<-20||sx>W+80||sy>H+20) continue;
    const st=GLYPHES[o.type]; st.g(sx,sy); NAT_HIT.push([sx-7,sy-7,sx+7,sy+7,o]);
    if(k>=.045){ const lab=(o.type==='ely'?o.nom+' (élythéenne)':o.nom)+(o.secret&&!decouvert(o)?' · secret':''); ctx.font=`italic 500 11px ${SERIF}`; const w=ctx.measureText(lab).width; if(txt(lab,sx,sy+14,ctx.font,st.c,3)) NAT_HIT.push([sx-w/2,sy+7,sx+w/2,sy+21,o]); } }

  // noms géographiques : lettres espacées, posées dans l'axe du relief ou du fleuve
  const geoTxt=(o,fs,col,sp,maj)=>{ const x0=o.x*k+v.x, y0=o.y*k+v.y; if(x0<-500||x0>W+500||y0<-300||y0>H+300) return;
    ctx.font=`${maj?'600':'italic 500'} ${fs}px ${maj?DISPLAY:SERIF}`; const T=[...(maj?o.nom.toUpperCase():o.nom)], ws=T.map(c=>ctx.measureText(c).width), e=fs*sp, tw=ws.reduce((a,b)=>a+b,0)+e*(T.length-1);
    const c=Math.cos(o.ang), si=Math.sin(o.ang), bw=Math.abs(c)*tw/2+Math.abs(si)*fs*.6, bh=Math.abs(si)*tw/2+Math.abs(c)*fs*.6;
    // plusieurs places : au centre, puis glissé le long de l'axe ou de part et d'autre (une capitale peut occuper le centre)
    const lg=(o.len||300)/KM*k*.3; let sx=null, sy=null;
    for(const [a,b] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1.6,0],[-1.6,0]]){ const px=x0+c*a*lg-si*b*fs*1.8, py=y0+si*a*lg+c*b*fs*1.8;
      if(px<-bw||px>W+bw||py<-bh||py>H+bh) continue; if(occFree(px,py,bw,bh)){ sx=px; sy=py; break; } }
    if(sx===null) return; occMark(sx,sy,bw,bh);
    ctx.save(); ctx.translate(sx,sy); ctx.rotate(o.ang); let x=-tw/2; ctx.lineWidth=3; ctx.strokeStyle='rgba(251,250,248,.75)'; ctx.fillStyle=col;
    T.forEach((ch,i)=>{ ctx.strokeText(ch,x+ws[i]/2,0); ctx.fillText(ch,x+ws[i]/2,0); x+=ws[i]+e; }); ctx.restore(); };
  if(k>=.012&&k<.6) for(const o of M.geo){ if(voile(o)) continue;
    if(o.k==='monts'&&k<.3) geoTxt(o,Math.round(Math.min(15,9+k*90)),'rgba(104,80,58,.85)',.45,true);
    else if(o.k==='desert'&&k<.3) geoTxt(o,Math.round(Math.min(15,9+k*90)),'rgba(146,108,58,.85)',.4,true);
    else if((o.k==='foret'||o.k==='jungle'||o.k==='taiga')&&k>=.018&&k<.3) geoTxt(o,Math.round(Math.min(15,10+k*80)),'rgba(66,92,58,.85)',.18,false);
    else if(o.k==='fleuve'&&k>=.028) geoTxt(o,Math.round(Math.min(13,10+k*40)),'rgba(64,104,124,.9)',.12,false); }
  // royaumes disparus : noms anciens, plus discrets, au zoom
  if(k>=.03) for(const R of M.royaumes){ if(voile(R)) continue; const fs=Math.round(Math.min(16,10+k*30)); txt(R.nom,R.x*k+v.x,R.y*k+v.y,`italic 400 ${fs}px ${SERIF}`,'rgba(120,100,85,.7)',3); }
  if(k>=.022){ for(const q of M.selyar){ if(voile(q)) continue; const sx=q[0]*k+v.x, sy=q[1]*k+v.y; ctx.beginPath(); ctx.arc(sx,sy,2.6,0,7); ctx.fillStyle=INK; ctx.fill(); }
    const s0=M.selyar[2]; if(!voile(s0)) txt('cités selyar',s0[0]*k+v.x+44,s0[1]*k+v.y,`italic 400 12px ${SERIF}`,'#5a4f43',3);
    for(const c of M.villes){ if(voile(c)) continue; const sx=c.x*k+v.x, sy=c.y*k+v.y; if(sx<-80||sy<-30||sx>W+80||sy>H+30) continue;
      if(c.t==='ville'){ ctx.beginPath(); ctx.arc(sx,sy,3.4,0,7); ctx.fillStyle=PARCH; ctx.fill(); ctx.lineWidth=1.6; ctx.strokeStyle=INK; ctx.stroke(); txt(c.nom,sx,sy-11,`600 12px ${SERIF}`,INK,3.5); }
      else if(c.t==='ruine'){ ctx.strokeStyle=ACC; ctx.lineWidth=1.6; for(let j=0;j<4;j++){ const x=sx-6+j*4; ctx.beginPath(); ctx.moveTo(x,sy+4); ctx.lineTo(x,sy-5); ctx.stroke(); } txt(c.nom+' (ruines)',sx,sy-14,`italic 600 12px ${SERIF}`,ACC,3.5); }
      else txt(c.nom,sx,sy,`italic 400 12px ${SERIF}`,'#5a4f43',3); } }
  if(k<KW&&MONDE_DATA.inc) for(const [x,y] of M.incL){ if(!incDe(M,x,y)) continue; const fs=Math.round(Math.min(22,12+k*150)); txt('Terra incognita',x*k+v.x,y*k+v.y,`italic 500 ${fs}px ${SERIF}`,'rgba(110,96,80,.75)',3); }
  if(k<KW) cartouche();
  ctx.restore(); }
/* l'île vue de loin : une seule terre, sans maisons ni couleurs */
let COTE_P=null;
function paintIleSimple(){ if(!COTE_P){ COTE_P=new Path2D(); cote().forEach(E=>E.forEach(e=>{ COTE_P.moveTo(e[0],e[1]); COTE_P.lineTo(e[2],e[3]); })); }
  ctx.save(); ctx.setTransform(DPR*v.k,0,0,DPR*v.k,v.x*DPR,v.y*DPR); ctx.lineJoin='round'; ctx.lineCap='round';
  ctx.fillStyle='#e9e4d6'; ctx.fill(allPath); paintIslets(ctx,1/v.k); ctx.fillStyle='#e9e4d6'; ctx.fill(isletPath);
  ctx.lineWidth=1.1/v.k; ctx.strokeStyle=BORDER; ctx.stroke(COTE_P); ctx.restore(); }

let NAT_HIT=[], MONDE_SEL=null;
// caché aux joueurs : un lieu dans la terra incognita (le MJ voit tout)
const voile=o=>!!o&&!mjOn&&(o.inc||(o.secret&&!decouvert(o)));
function paintInconnu(M,k){ if(!MONDE_DATA.inc) return; const a=mjOn?.38:.94, T=DECOUV.traits;
  if(!T.length){ ctx.save(); ctx.globalAlpha=a*.35; ctx.strokeStyle='#ece6d8'; for(const w of [60,30]){ ctx.lineWidth=w/k; ctx.stroke(M.inc); }
    ctx.globalAlpha=a; ctx.fillStyle='#ece6d8'; ctx.fill(M.inc,'evenodd'); ctx.restore(); return; }
  // avec le pinceau du MJ : voile peint à part (lever = gommer, poser = repeindre), dans l'ordre des traits
  const cw=ctx.canvas.width, ch=ctx.canvas.height; if(!VOILE_CV) VOILE_CV=document.createElement('canvas'); if(VOILE_CV.width!==cw||VOILE_CV.height!==ch){ VOILE_CV.width=cw; VOILE_CV.height=ch; }
  const o=VOILE_CV.getContext('2d'); o.setTransform(1,0,0,1,0,0); o.clearRect(0,0,cw,ch); o.setTransform(ctx.getTransform());
  o.globalAlpha=.35; o.strokeStyle='#ece6d8'; for(const w of [60,30]){ o.lineWidth=w/k; o.stroke(M.inc); } o.globalAlpha=1; o.fillStyle='#ece6d8'; o.fill(M.inc,'evenodd');
  for(const [t,pts,r] of T){ o.globalCompositeOperation=t==='lever'?'destination-out':'source-over'; o.fillStyle='#ece6d8'; o.beginPath();
    for(const [x,y] of pts){ const [X,Y]=M.P(x,y), R=r/KM; o.moveTo(X+R,Y); o.arc(X,Y,R,0,6.2832); } o.fill(); }
  o.globalCompositeOperation='source-over';
  ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha=a; ctx.drawImage(VOILE_CV,0,0); ctx.restore(); }
let VOILE_CV=null;
const MOUV=!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
// on est « dans le monde » au dézoom, ou quand la vue est centrée loin des Arcanes
function enMonde(){ if(v.k<KW) return true; const M=archipel(), cx=(W/2-v.x)/v.k, cy=(H/2-v.y)/v.k; return Math.hypot(cx-M.ox,cy-M.oy)*KM>800; }
function nationAt(sx,sy){ for(const [a,b,c,d,N] of NAT_HIT) if(sx>=a&&sx<=c&&sy>=b&&sy<=d) return N; return null; }

/* petits signes des lieux du monde (espace écran) */
const GLYPHES={
  merv:{c:'#5e3f7e',g:(x,y)=>{ ctx.beginPath(); for(let i=0;i<8;i++){ const r=i%2?2.2:6.5, t=i/8*6.283-1.571; ctx.lineTo(x+Math.cos(t)*r,y+Math.sin(t)*r); } ctx.closePath(); ctx.fillStyle='#5e3f7e'; ctx.fill(); ctx.lineWidth=1; ctx.strokeStyle=PARCH; ctx.stroke(); }},
  ely:{c:'#3f6b69',g:(x,y)=>{ ctx.strokeStyle='#3f6b69'; ctx.lineWidth=1.6; [[-4,5],[0,7],[4,3]].forEach(([dx,h])=>{ ctx.beginPath(); ctx.moveTo(x+dx,y+4); ctx.lineTo(x+dx,y+4-h); ctx.stroke(); }); ctx.beginPath(); ctx.moveTo(x-6,y+4.5); ctx.lineTo(x+6,y+4.5); ctx.stroke(); }},
  bast:{c:'#34425a',g:(x,y)=>{ ctx.fillStyle='#34425a'; ctx.fillRect(x-4,y-5,8,9); ctx.fillRect(x-5,y-7,2.4,3); ctx.fillRect(x-1.2,y-7,2.4,3); ctx.fillRect(x+2.6,y-7,2.4,3); ctx.beginPath(); ctx.arc(x,y,1.8,0,7); ctx.fillStyle=PARCH; ctx.fill(); }},
  ruine:{c:'#7a5a44',g:(x,y)=>{ ctx.strokeStyle='#7a5a44'; ctx.lineWidth=1.5; [[-4,4],[0,7],[4,2.5]].forEach(([dx,h])=>{ ctx.beginPath(); ctx.moveTo(x+dx,y+4); ctx.lineTo(x+dx,y+4-h); ctx.stroke(); }); }}
};

/* ---------- villes étrangères dessinées au zoom, comme la Cité des Arcanes ----------
   Une ville = un contour organique, des grandes rues rayonnant d'une place, un boulevard en anneau,
   des îlots découpés récursivement puis des lots ; une enceinte pour les capitales et quelques villes. */
const VT=new Map(); let VT_IMG=[];
function villeTissu(c){ let T=VT.get(c.nom); if(T) return T;
  const seed=[...c.nom].reduce((h,ch)=>(Math.imul(h,31)+ch.charCodeAt(0))>>>0,7), r=j=>tuHash(seed,j), cx=c.x, cy=c.y;
  const R=(c.cap?(/Marbre/.test(c.nom)?3.4:2.9):1.6)/KM*(.85+.3*r(1)), n=32, O=[];
  for(let i=0;i<n;i++){ const t=i/n*6.283, f=1+.15*Math.sin(t*2+r(2)*6)+.09*Math.sin(t*3+r(3)*6)+.07*(r(10+i)-.5); O.push(cx+Math.cos(t)*R*f, cy+Math.sin(t)*R*f); }
  const m=5+Math.floor(r(4)*4), a0=r(5)*6.283, angs=[]; for(let i=0;i<m;i++) angs.push(a0+(i+.3*r(20+i))/m*6.283); angs.push(angs[0]+6.283);
  const ilots=[], jardins=[], dehors=[];
  const gw=.034/KM, sw=.016/KM, rp=.11*R, rb=.55*R;
  const couper=(P,th,s,g)=>{ let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; const ux=Math.cos(th),uy=Math.sin(th);
    for(let q=0;q<P.length;q+=2){ const pu=P[q]*ux+P[q+1]*uy, pv=-P[q]*uy+P[q+1]*ux; u0=Math.min(u0,pu);u1=Math.max(u1,pu);v0=Math.min(v0,pv);v1=Math.max(v1,pv); }
    const phi=((u1-u0)>=(v1-v0)?th:th+Math.PI/2)+(tuHash(s,3)-.5)*.15, nx=Math.cos(phi), ny=Math.sin(phi);
    let c0=1e9,c1=-1e9; for(let q=0;q<P.length;q+=2){ const z=P[q]*nx+P[q+1]*ny; c0=Math.min(c0,z); c1=Math.max(c1,z); }
    const z=c0+(c1-c0)*(.38+tuHash(s,4)*.24), [A]=tuClip(P,nx,ny,z-g/2,1), [B]=tuClip(P,nx,ny,z+g/2,-1);
    return A.length<6||B.length<6?[null,null]:[A,B]; };
  const decouper=(P,th,s,d,lim)=>{ const size=Math.sqrt(tuArea(P))*KM;
    if(size<lim||d>12){ if(size<.03) return; const [qx,qy]=tuCentroid(P), dr=Math.hypot(qx-cx,qy-cy)/R;
      (tuHash(s,1)<.05+.3*Math.max(0,dr-.6)?jardins:ilots).push({P,th,s}); return; }
    const [A,B]=couper(P,th,s,d<2?sw*1.5:sw); if(!A){ ilots.push({P,th,s}); return; }
    decouper(A,th+(tuHash(s,5)-.5)*.2,(s*31+1)>>>0,d+1,lim); decouper(B,th+(tuHash(s,6)-.5)*.2,(s*31+2)>>>0,d+1,lim); };
  for(let i=0;i<m;i++){ const a=angs[i], b=angs[i+1], bis=(a+b)/2, bx=Math.cos(bis), by=Math.sin(bis);
    const na=[-Math.sin(a),Math.cos(a)], nb=[-Math.sin(b),Math.cos(b)];
    let [W1]=tuClip(O,na[0],na[1],na[0]*cx+na[1]*cy+gw/2,-1); if(W1.length<6) continue;
    [W1]=tuClip(W1,nb[0],nb[1],nb[0]*cx+nb[1]*cy-gw/2,1); if(W1.length<6) continue;
    [W1]=tuClip(W1,bx,by,bx*cx+by*cy+rp,-1); if(W1.length<6) continue;
    const [inn]=tuClip(W1,bx,by,bx*cx+by*cy+rb-gw/2,1), [out]=tuClip(W1,bx,by,bx*cx+by*cy+rb+gw/2,-1);
    if(inn.length>=6) decouper(inn,bis+Math.PI/2,(seed*13+i*2)>>>0,0,.17);
    if(out.length>=6) decouper(out,bis,(seed*13+i*2+1)>>>0,0,.25);
    dehors.push([cx+Math.cos(a)*R*1.05,cy+Math.sin(a)*R*1.05,cx+Math.cos(a)*R*1.6,cy+Math.sin(a)*R*1.6]); }
  let mur=null; if(c.cap||r(6)<.35){ mur=[]; for(let q=0;q<O.length;q+=2) mur.push(cx+(O[q]-cx)*1.03, cy+(O[q+1]-cy)*1.03); }
  const th=a0+Math.PI/m, ph=.4*rp, Z=R*1.7;
  T={R,O,ilots,jardins,dehors,mur,cap:c.cap,place:[cx,cy,rp*.9],palais:tuRect(cx+Math.cos(th)*rp*.15,cy+Math.sin(th)*rp*.15,ph,ph*.7,th),bb:[cx-Z,cy-Z,cx+Z,cy+Z],
    marbre:/Marbre/.test(c.nom), S:c.cap?1800:1000, img:null, cases:null};
  VT.set(c.nom,T); return T; }
const VCOUL={fond:'#efe9dd',ilot:'#e2d7c2',bord:'#c8b99b',marbreI:'#ece8e0',marbreB:'#c9c2b4',jardin:'#d4dcbd',mur:'#8f7b64',palais:'#b09d80'};
// dessin d'une ville dans g, au facteur s (px par unité de carte) ; avec ou sans lots
function peindreVille(g,T,s,cases,vue){ const C=VCOUL;
  g.lineJoin='round'; g.lineCap='round';
  g.beginPath(); T.dehors.forEach(d=>{ g.moveTo(d[0],d[1]); g.lineTo(d[2],d[3]); }); g.lineWidth=.8/s; g.strokeStyle='rgba(140,112,82,.35)'; g.stroke();
  g.beginPath(); tuPolyPath(g,T.O,0); g.fillStyle=C.fond; g.fill();
  const P=(L,pth=new Path2D())=>{ L.forEach(o=>tuPolyPath(pth,o.P,0)); return pth; };
  if(!cases){ const I=P(T.ilots); g.fillStyle=T.marbre?C.marbreI:C.ilot; g.fill(I); g.lineWidth=Math.max(.5/s,.006/KM); g.strokeStyle=T.marbre?C.marbreB:C.bord; g.stroke(I); g.fillStyle=C.jardin; g.fill(P(T.jardins)); }
  else for(const q of cases){ if(vue&&(q.bb[2]<vue[0]||q.bb[0]>vue[2]||q.bb[3]<vue[1]||q.bb[1]>vue[3])) continue;
    g.fillStyle=T.marbre?C.marbreI:C.ilot; g.fill(q.i); g.lineWidth=.6/s; g.strokeStyle=T.marbre?C.marbreB:C.bord; g.stroke(q.i); g.fillStyle=C.jardin; g.fill(q.j);
    if(s>=40){ const L=q.lp||construire(()=>q.l()); if(L){ g.globalAlpha*=Math.min(1,(s-40)/30); g.lineWidth=.45/s; g.strokeStyle='rgba(140,118,90,.4)'; g.stroke(L); g.globalAlpha=1; } } }
  const [px,py,pr]=T.place; g.beginPath(); g.arc(px,py,pr,0,7); g.fillStyle='#f3efe6'; g.fill();
  g.beginPath(); tuPolyPath(g,T.palais,0); g.fillStyle=T.marbre?'#d9d3c7':C.palais; g.fill();
  if(T.mur){ g.beginPath(); tuPolyPath(g,T.mur,0); g.lineWidth=Math.max(1.1/s,.018/KM); g.strokeStyle=C.mur; g.stroke();
    if(T.cap&&s>=2){ const w=Math.max(1.8/s,.035/KM); g.fillStyle=C.mur; for(let q=0;q<T.mur.length;q+=8) g.fillRect(T.mur[q]-w/2,T.mur[q+1]-w/2,w,w); } } }
// image de la ville (dessinée une fois) ; on n'en garde que quelques-unes
function villeImg(T){ if(T.img) return T.img; const S=T.S, Z=T.bb[2]-T.bb[0], s=S/Z, cv=document.createElement('canvas'); cv.width=cv.height=S;
  const g=cv.getContext('2d'); g.setTransform(s,0,0,s,-T.bb[0]*s,-T.bb[1]*s); peindreVille(g,T,s,null,null);
  T.img=cv; VT_IMG.push(T); if(VT_IMG.length>3){ const o=VT_IMG.shift(); o.img=null; } return cv; }
// au très fort zoom : îlots rangés par carreaux, lots calculés seulement pour les carreaux vus
function villeCases(T){ if(T.cases) return T.cases; const G=8, Z=T.bb[2]-T.bb[0], cs=Z/G, out=[];
  for(let i=0;i<G*G;i++){ const x=T.bb[0]+(i%G)*cs, y=T.bb[1]+Math.floor(i/G)*cs; out.push({bb:[x-cs*.3,y-cs*.3,x+cs*1.3,y+cs*1.3],I:[],i:new Path2D(),j:new Path2D(),lp:null,l(){ return this.lp||(this.lp=lotsDe(this.I)); }}); }
  const ou=o=>{ const [x,y]=tuCentroid(o.P); return out[Math.min(G-1,Math.max(0,Math.floor((y-T.bb[1])/cs)))*G+Math.min(G-1,Math.max(0,Math.floor((x-T.bb[0])/cs)))]; };
  T.ilots.forEach(o=>{ const q=ou(o); tuPolyPath(q.i,o.P,0); q.I.push(o); }); T.jardins.forEach(o=>tuPolyPath(ou(o).j,o.P,0));
  return T.cases=out; }
function lotsDe(L){ const p=new Path2D();
  const lotir=(P,th,s,d)=>{ if(Math.sqrt(tuArea(P))*KM<.05||d>5){ tuPolyPath(p,P,0); return; } let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; const ux=Math.cos(th),uy=Math.sin(th);
    for(let q=0;q<P.length;q+=2){ const pu=P[q]*ux+P[q+1]*uy, pv=-P[q]*uy+P[q+1]*ux; u0=Math.min(u0,pu);u1=Math.max(u1,pu);v0=Math.min(v0,pv);v1=Math.max(v1,pv); }
    const phi=(u1-u0)>=(v1-v0)?th:th+Math.PI/2, nx=Math.cos(phi), ny=Math.sin(phi); let c0=1e9,c1=-1e9; for(let q=0;q<P.length;q+=2){ const z=P[q]*nx+P[q+1]*ny; c0=Math.min(c0,z); c1=Math.max(c1,z); }
    const z=c0+(c1-c0)*(.4+tuHash(s,4)*.2), [A]=tuClip(P,nx,ny,z,1), [B]=tuClip(P,nx,ny,z,-1); if(A.length<6||B.length<6){ tuPolyPath(p,P,0); return; }
    lotir(A,th,(s*31+1)>>>0,d+1); lotir(B,th,(s*31+2)>>>0,d+1); };
  L.forEach(o=>lotir(o.P,o.th,(o.s*7+5)>>>0,0)); return p; }
function paintCites(M,k){ const vx0=-v.x/k, vy0=-v.y/k, vx1=(W-v.x)/k, vy1=(H-v.y)/k, a=Math.min(1,(k-.6)/.6);
  for(const c of M.cites){ const R=(c.cap?3.4:1.9)/KM*1.15*1.7; if(c.x+R<vx0||c.x-R>vx1||c.y+R<vy0||c.y-R>vy1) continue;
    const T=VT.get(c.nom)||construire(()=>villeTissu(c)); if(!T) continue; const Z=T.bb[2]-T.bb[0]; ctx.globalAlpha=a;
    if(Z*k*DPR<=T.S*1.25){ const im=T.img||construire(()=>villeImg(T)); if(im) ctx.drawImage(im,T.bb[0],T.bb[1],Z,Z); }
    else { const cs=T.cases||construire(()=>villeCases(T)); if(cs) peindreVille(ctx,T,k,cs,[vx0,vy0,vx1,vy1]); }
    ctx.globalAlpha=1; } }
/* ---------- campagne autour des villes étrangères : champs en couronnes, chemins depuis les portes, hameaux et fermes ----------
   La densité suit le climat (peu de champs au désert, clairières en forêt, rien en haute montagne) ;
   le dessin se fait dans le clip des terres, rien ne déborde sur la mer. */
const CAMP=new Map();
const nomGraine=(nom,g)=>[...nom].reduce((h,ch)=>(Math.imul(h,31)+ch.charCodeAt(0))>>>0,g);
function campagneR(c){ return (c.cap?24:13)*(.85+.3*tuHash(nomGraine(c.nom,11),1))/KM; }
// par classe de biome : [densité près de la ville, portée en km]
const CAMP_DENS={2:[.45,4],3:[.6,5],4:[.75,8],5:[.88,14],6:[.82,18],7:[.75,2.5],8:[.75,2],9:[.82,14],10:[.75,7],11:[.5,5],12:[.4,3],13:[.08,1]};
const CAMP_PAL={
  tempere:['#dfe3c4','#e8dfbd','#d6dfba','#e4e0c8','#d9d6b0','#cfdcb3'],
  sec:['#c8d49c','#d3dba8','#bfcf98','#dcd9a4','#cbd6a0'],
  steppe:['#e6dcae','#e0d6a2','#d8d8ac','#ebe1b8','#dcd3a0'],
  froid:['#d6dcc4','#dcdcc8','#cfd6bc','#e0ddc9'],
  jungle:['#d5deaf','#cad8a2','#dfe0b4','#c4d4a0']};
function bioteDe(M,X,Y){ const B=biomes(), D=BIOMES_DATA; if(!B) return 5; const x=(X-M.ox)*KM, y=(Y-M.oy)*KM, ci=Math.floor((x-D.x0)/D.pas), cj=Math.floor((y-D.y0)/D.pas);
  return ci<0||cj<0||ci>=D.w||cj>=D.h?0:B.cl[cj*D.w+ci]; }
function campagne(c){ let C=CAMP.get(c.nom); if(C) return C; const M=monde(), T=villeTissu(c), sd=nomGraine(c.nom,23), h=j=>tuHash(sd,j), cx=c.x, cy=c.y;
  const Rc=campagneR(c), R0=T.R*1.02, b0=bioteDe(M,cx,cy)&15;
  const pal=CAMP_PAL[b0===7||b0===8?'sec':b0===6||b0===9?'steppe':b0===2||b0===3||b0===4?'froid':b0===10?'jungle':'tempere'];
  const F=pal.map(()=>new Path2D()), haies=new Path2D(), champs=[], fermes=[];
  const bord=t=>Rc*(1+.2*Math.sin(t*3+h(1)*6)+.12*Math.sin(t*5+h(2)*6)+.06*Math.sin(t*11+h(3)*6));
  // grille des terres cultivées (cases de 0,4 km), pour ne pas semer d'arbres dessus
  const gc=.4/KM, gn=Math.ceil(Rc*2.8/gc), g0x=cx-gn*gc/2, g0y=cy-gn*gc/2, grille=new Uint8Array(gn*gn);
  const marquer=(P,bb)=>{ for(let y=Math.floor((bb[1]-g0y)/gc);y<=Math.floor((bb[3]-g0y)/gc);y++) for(let x=Math.floor((bb[0]-g0x)/gc);x<=Math.floor((bb[2]-g0x)/gc);x++){
    if(x<0||y<0||x>=gn||y>=gn) continue; if(tuInside(P,g0x+(x+.5)*gc,g0y+(y+.5)*gc)) grille[y*gn+x]=1; } };
  // bruit doux : les champs vont par grappes, entre des bois et des friches
  const bruit=(X,Y)=>{ const x=(X-cx)*KM, y=(Y-cy)*KM; return .5+.25*Math.sin(x*.31+h(5)*6)*Math.sin(y*.27+h(6)*6)+.15*Math.sin((x+y)*.71+h(7)*6)+.1*Math.sin((x-y)*1.3+h(8)*6); };
  const bboxDe=P=>{ let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18; for(let q=0;q<P.length;q+=2){ x0=Math.min(x0,P[q]); x1=Math.max(x1,P[q]); y0=Math.min(y0,P[q+1]); y1=Math.max(y1,P[q+1]); } return [x0,y0,x1,y1]; };
  // un champ : couleur, haie, parfois une ferme
  const champ=(P,th,s)=>{ const col=Math.floor(tuHash(s,2)*F.length); tuPolyPath(F[col],P,0); tuPolyPath(haies,P,0); const bb=bboxDe(P); marquer(P,bb);
    champs.push({P,bb,s,ang:tuHash(s,3)<.5?th:th+Math.PI/2,lan:null});
    if(tuHash(s,4)<.07){ const [fx,fy]=tuCentroid(P); fermes.push([fx,fy,.08/KM,.05/KM,th],[fx+Math.cos(th+1.57)*.09/KM,fy+Math.sin(th+1.57)*.09/KM,.06/KM,.06/KM,th]); } };
  // découpe d'un quartier agricole en champs, comme les îlots de la ville (sens propre à chaque quartier)
  const couper=(P,th,s,d,lim,p)=>{ const size=Math.sqrt(tuArea(P))*KM; if(size<.25) return;
    if(size<lim||d>10){ if(tuHash(s,1)<p) champ(P,th,s); return; }
    let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; const ux=Math.cos(th),uy=Math.sin(th);
    for(let q=0;q<P.length;q+=2){ const pu=P[q]*ux+P[q+1]*uy, pv=-P[q]*uy+P[q+1]*ux; u0=Math.min(u0,pu);u1=Math.max(u1,pu);v0=Math.min(v0,pv);v1=Math.max(v1,pv); }
    const phi=((u1-u0)>=(v1-v0)?th:th+Math.PI/2)+(tuHash(s,3)-.5)*.3, nx=Math.cos(phi), ny=Math.sin(phi);
    let c0=1e9,c1=-1e9; for(let q=0;q<P.length;q+=2){ const z=P[q]*nx+P[q+1]*ny; c0=Math.min(c0,z); c1=Math.max(c1,z); }
    const g=d<2?.03/KM:0, z=c0+(c1-c0)*(.3+tuHash(s,4)*.4), [A]=tuClip(P,nx,ny,z-g/2,1), [B]=tuClip(P,nx,ny,z+g/2,-1);
    if(A.length<6||B.length<6){ if(tuHash(s,1)<p) champ(P,th,s); return; }
    couper(A,th+(tuHash(s,5)-.5)*.25,(s*31+1)>>>0,d+1,lim,p); couper(B,th+(tuHash(s,6)-.5)*.25,(s*31+2)>>>0,d+1,lim,p); };
  // quartiers agricoles : bandes de 2,5 à 4,5 km, coupées en arcs de 3 à 6 km, bords ondulés
  const rr=[]; for(let r=R0;r<Rc*1.4;){ rr.push(r); r+=(2.5+2*h(40+rr.length))/KM; }
  const ond=(i,t)=>rr[i]*(1+.05*Math.sin(t*(3+i%4)+h(60+i)*6)+.03*Math.sin(t*(8+i%5)+h(90+i)*6));
  let nq=0;
  for(let i=0;i<rr.length-1;i++){ const rm=(rr[i]+rr[i+1])/2, n=Math.max(4,Math.round(6.2832*rm*KM/(3+3*h(120+i)))), dt=6.2832/n, off=h(150+i)*dt, jit=j=>(tuHash(sd*7+i,(j%n+n)%n)-.5)*.6;
    for(let j=0;j<n;j++){ const t0=off+(j+jit(j))*dt, t1=off+(j+1+jit(j+1))*dt, tm=(t0+t1)/2; if(rm>bord(tm)) continue;
      const X=cx+Math.cos(tm)*rm, Y=cy+Math.sin(tm)*rm, b=bioteDe(M,X,Y); if(!b) continue;
      const [base,L]=CAMP_DENS[b&15]||[.6,6], d=(rm-R0)*KM, pz=base*(b>=16?.8:1)*Math.exp(-Math.max(0,d-L*.4)/L), s=(sd*131+i*977+j)>>>0;
      // le quartier est cultivé ou laissé au bois selon le bruit ; dans un quartier cultivé, quelques champs en friche
      if(bruit(X,Y)*1.25>pz+.25&&d>2) continue;
      const P=[], m=Math.max(2,Math.ceil((t1-t0)*rm*KM/1));
      for(let q=0;q<=m;q++){ const t=t0+(t1-t0)*q/m, r=ond(i,t)+.02/KM; P.push(cx+Math.cos(t)*r,cy+Math.sin(t)*r); }
      for(let q=m;q>=0;q--){ const t=t0+(t1-t0)*q/m, r=ond(i+1,t)-.02/KM; P.push(cx+Math.cos(t)*r,cy+Math.sin(t)*r); }
      // un léger rétrécissement laisse un chemin entre les quartiers
      const [qx,qy]=tuCentroid(P), sh=1-.05/(Math.sqrt(tuArea(P))*KM); for(let q=0;q<P.length;q+=2){ P[q]=qx+(P[q]-qx)*sh; P[q+1]=qy+(P[q+1]-qy)*sh; }
      const lim=.8+.7*Math.min(1,d/12)+.3*tuHash(s,9), th=tm+(tuHash(s,8)<.5?0:Math.PI/2)+(tuHash(s,7)-.5)*.9;
      couper(P,th,s,0,lim,.88); nq++; } }
  // chemins depuis les portes, qui serpentent un peu ; hameaux le long
  const chemins=[], hameaux=[];
  T.dehors.forEach((dd,g)=>{ const a=Math.atan2(dd[3]-cy,dd[2]-cx); let x=cx+Math.cos(a)*T.R*1.5, y=cy+Math.sin(a)*T.R*1.5, hd=a, par=0, proch=(4+3*h(200+g))/KM; const L=[[x,y]];
    for(let q=0;q<80;q++){ hd+=(tuHash(sd+g*997,q)-.5)*.35; hd=a+(hd-a)*.8; const st=1.4/KM; x+=Math.cos(hd)*st; y+=Math.sin(hd)*st; par+=st; L.push([x,y]);
      if(par>=proch){ const cote=tuHash(sd+g,500+q)<.5?1:-1, hx=x+Math.cos(hd+cote*1.57)*.3/KM, hy=y+Math.sin(hd+cote*1.57)*.3/KM, nb=4+Math.floor(tuHash(sd+g,600+q)*5);
        for(let e=0;e<nb;e++){ const rq=.35/KM*Math.sqrt(tuHash(sd+g*31+q,e)), aq=tuHash(sd+g*37+q,e)*6.283, w=(.07+.04*tuHash(sd+g*41+q,e))/KM;
          hameaux.push([hx+Math.cos(aq)*rq,hy+Math.sin(aq)*rq,w,w*.7,hd+(tuHash(sd+g*43+q,e)-.5)*.6]); }
        proch=par+(5+4*tuHash(sd+g,700+q))/KM; }
      const r=Math.hypot(x-cx,y-cy); if(r>bord(Math.atan2(y-cy,x-cx))*1.08) break; }
    chemins.push(L); });
  const rect=(p,[x,y,w,l,t])=>tuPolyPath(p,tuRect(x,y,w/2,l/2,t),0);
  const hamP=new Path2D(), ferP=new Path2D(); hameaux.forEach(o=>rect(hamP,o)); fermes.forEach(o=>rect(ferP,o));
  C={c,T,pal,F,haies,champs,grille,gc,gn,g0x,g0y,R0:T.R*1.3,Rc:Rc*1.25,chemins,hameaux,fermes,hamP,ferP,lan:null};
  CAMP.set(c.nom,C); return C; }
// un point est-il cultivé (ou dans la ville) ? sert à ne pas semer d'arbres sur les champs
function campagneDans(C,X,Y){ if((X-C.c.x)**2+(Y-C.c.y)**2<C.R0*C.R0) return true; const x=Math.floor((X-C.g0x)/C.gc), y=Math.floor((Y-C.g0y)/C.gc);
  return x>=0&&y>=0&&x<C.gn&&y<C.gn&&!!C.grille[y*C.gn+x]; }
// lanières de culture : un seul tracé pour toute la campagne d'une ville, calculé au premier passage très près
function lanieres(C){ if(C.lan) return C.lan; const p=new Path2D();
  for(const o of C.champs){ const nx=Math.cos(o.ang), ny=Math.sin(o.ang); let c0=1e18,c1=-1e18;
    for(let q=0;q<o.P.length;q+=2){ const z=o.P[q]*nx+o.P[q+1]*ny; c0=Math.min(c0,z); c1=Math.max(c1,z); }
    const n=3+Math.floor(tuHash(o.s,6)*5); let reste=o.P;
    for(let i=1;i<n&&reste.length>=6;i++){ const z=c0+(c1-c0)*i/n, [A]=tuClip(reste,nx,ny,z,1), [B]=tuClip(reste,nx,ny,z,-1); if(i%2&&A.length>=6) tuPolyPath(p,A,0); reste=B; } }
  return C.lan=p; }
function paintCampagne(M,k,vx0,vy0,vx1,vy1){ const a=Math.min(1,(k-.3)/.15);
  for(const c of M.cites){ const Rm=campagneR(c)*1.4; if(c.x+Rm<vx0||c.x-Rm>vx1||c.y+Rm<vy0||c.y-Rm>vy1) continue; const C=CAMP.get(c.nom)||construire(()=>campagne(c)); if(!C) continue;
    ctx.globalAlpha=a*.92; C.F.forEach((p,i)=>{ ctx.fillStyle=C.pal[i]; ctx.fill(p); });
    if(k>=2.5){ ctx.globalAlpha=a*.35; ctx.fillStyle='rgba(120,128,72,.5)'; ctx.fill(lanieres(C)); }
    ctx.globalAlpha=a;
    if(k>=1.2){ ctx.lineWidth=.7/k; ctx.strokeStyle='rgba(120,130,90,.5)'; ctx.stroke(C.haies); }
    ctx.beginPath(); C.chemins.forEach(L=>tracerVu(L,vx0,vy0,vx1,vy1)); ctx.lineWidth=Math.max(1/k,.012/KM); ctx.strokeStyle='rgba(150,118,82,.8)'; ctx.stroke();
    // la ville elle-même, avant que son tissu ne paraisse
    if(k<.6){ ctx.beginPath(); tuPolyPath(ctx,C.T.O,0); ctx.fillStyle=VCOUL.ilot; ctx.fill(); ctx.lineWidth=1/k; ctx.strokeStyle=VCOUL.bord; ctx.stroke(); }
    // hameaux et fermes : de petits carrés tant qu'on ne voit pas leurs murs
    ctx.fillStyle='rgba(96,82,64,.85)';
    const pt=(L,kmin)=>{ if(k<kmin) return; const z=1.5/k; if(.07/KM>=z){ ctx.fill(L===C.hameaux?C.hamP:C.ferP); return; }
      for(const [x,y] of L){ if(x<vx0||x>vx1||y<vy0||y>vy1) continue; ctx.fillRect(x-z/2,y-z/2,z,z); } };
    pt(C.hameaux,.45); pt(C.fermes,1.2);
    ctx.globalAlpha=1; } }
// noms des villes étrangères au zoom (espace écran), cliquables
function nomsCites(M,k,txt){ for(const c of M.cites){ if(voile(c)) continue; const T=VT.get(c.nom), R=T?T.R:(c.cap?3.1:1.7)/KM, sx=c.x*k+v.x, sy=c.y*k+v.y, rr=R*k*1.1;
    if(sx+rr<0||sx-rr>W||sy+rr<0||sy-rr>H) continue;
    const fs=c.cap?16:14, y=Math.max(14,sy-rr-12); ctx.font=`600 ${fs}px ${SERIF}`; const w=ctx.measureText(c.nom).width;
    txt(c.nom,sx,y,ctx.font,INK,4); NAT_HIT.push([sx-w/2,y-fs*.7,sx+w/2,y+fs*.7,c]);
    if(rr<60) NAT_HIT.push([sx-rr,sy-rr,sx+rr,sy+rr,c]); } }

/* phares des Voiles (essai) : sur les îles extérieures de l'archipel, tournés vers les Voiles */
let PHARES=null;
function phares(){ if(PHARES) return PHARES; const A=archipel(), C=[];
  for(const I of A.iles){ let best=null, bd=-1; for(let q=0;q<I.P.length;q+=2){ const d=Math.hypot(I.P[q]-A.ox,I.P[q+1]-A.oy); if(d>bd){ bd=d; best=[I.P[q],I.P[q+1]]; } } if(best) C.push([...best,bd]); }
  C.sort((a,b)=>b[2]-a[2]); const out=[];
  for(const p of C){ const t=Math.atan2(p[1]-A.oy,p[0]-A.ox); if(out.every(q=>Math.abs(Math.atan2(Math.sin(q[3]-t),Math.cos(q[3]-t)))>.5)) out.push([p[0],p[1],p[2],t]); if(out.length>=10) break; }
  return PHARES=out; }
function paintPhares(M,k){ if(k<.12||k>=1.5) return; const a=Math.min(1,(k-.12)/.08);
  for(const [x,y,,t] of phares()){ const sx=x*k+v.x, sy=y*k+v.y; if(sx<-20||sy<-20||sx>W+20||sy>H+20) continue;
    ctx.globalAlpha=a; const ly=sy-9, g=ctx.createRadialGradient(sx,ly,0,sx,ly,40); g.addColorStop(0,'rgba(255,226,170,.95)'); g.addColorStop(1,'rgba(255,226,170,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.moveTo(sx,ly); ctx.arc(sx,ly,40,t-.28,t+.28); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(sx,ly,9,0,7); ctx.fill();
    ctx.fillStyle='#4d4036'; ctx.beginPath(); ctx.moveTo(sx-3.6,sy+4); ctx.lineTo(sx-2,sy-7); ctx.lineTo(sx+2,sy-7); ctx.lineTo(sx+3.6,sy+4); ctx.closePath(); ctx.fill();
    ctx.fillStyle=PARCH; ctx.fillRect(sx-2.8,sy-2.5,5.6,1.6); ctx.fillStyle='#c9602f'; ctx.fillRect(sx-2.2,sy-10.5,4.4,3.5); ctx.globalAlpha=1; } }

/* cartouche : rose des vents et titre, en bas à gauche */
function cartouche(){ const x=58, y=H-78;
  ctx.save(); ctx.globalAlpha=.9;
  ctx.strokeStyle='#5a4f43'; ctx.lineWidth=1; ctx.beginPath(); ctx.arc(x,y,24,0,7); ctx.stroke(); ctx.beginPath(); ctx.arc(x,y,18,0,7); ctx.stroke();
  for(let i=0;i<8;i++){ const t=i/8*6.283-1.571, L=i%2?16:32, w=i%2?3:5.5; for(const sd of [1,-1]){ ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+Math.cos(t)*L,y+Math.sin(t)*L); ctx.lineTo(x+Math.cos(t+sd*1.571)*w,y+Math.sin(t+sd*1.571)*w); ctx.closePath();
    ctx.fillStyle=sd>0?(i===0?ACC:'#5a4f43'):PARCH; ctx.fill(); ctx.lineWidth=.8; ctx.strokeStyle='#5a4f43'; ctx.stroke(); } }
  ctx.font=`700 12px ${DISPLAY}`; ctx.textAlign='center'; ctx.fillStyle=INK; ctx.lineWidth=3; ctx.strokeStyle='rgba(251,250,248,.85)'; ctx.strokeText('N',x,y-42); ctx.fillText('N',x,y-42);
  ctx.textAlign='left'; ctx.font=`700 17px ${DISPLAY}`; ctx.strokeText('Le monde connu',x+44,y-4); ctx.fillText('Le monde connu',x+44,y-4);
  ctx.font=`italic 400 12px ${SERIF}`; ctx.fillStyle='#5a4f43'; ctx.strokeText('au-delà des Voiles, depuis les Arcanes',x+44,y+14); ctx.fillText('au-delà des Voiles, depuis les Arcanes',x+44,y+14);
  ctx.restore(); }

/* fiches des lieux du monde */
let ARC_KM2=0;
function arcanesKm2(){ if(!ARC_KM2){ for(let i=0;i<D.cells.length;i++) ARC_KM2+=tuArea(tuRing(i))*KM*KM; } return ARC_KM2; }
const fmtN=x=>Math.round(x).toLocaleString('fr-FR');
const regLien=nom=>`<p style="margin-top:14px"><a href="#" class="reg-lien" data-nom="${esc(nom)}" style="color:#8a2a22">Chercher « ${esc(nom)} » dans le Registre →</a></p>`;
const trajetTxt=c=>c.traj?`${String(c.traj.mer).replace('.',',')} jours de mer${c.traj.terre>.2?` puis ${String(c.traj.terre).replace('.',',')} jours de route`:''} (≈ ${fmtN(c.traj.km)} km)`:'';
function lienCites(L){ return L.map(c=>`<a href="#" data-cite="${esc(c.nom)}" style="color:inherit">${esc(c.nom)}</a>`).join(', '); }
function brancherCites(){ document.querySelectorAll('#side [data-cite]').forEach(a=>a.onclick=e=>{ e.preventDefault(); const c=monde().cites.find(c=>c.nom===a.dataset.cite); if(c) mondeAller(c); }); }
const NOTE_PROP='<p style="color:var(--mute);font-size:12px">Place, nom et trajet : propositions, rien au Registre.</p>';
function showNation(N){ if(N.type&&N.type!=='nation') return showLieuMonde(N);
  const f=N.f, row=(t,x)=>x&&x!=='/'?`<dt>${t}</dt><dd>${esc(x)}</dd>`:'', cap=N.cites.find(c=>c.cap), aut=N.cites.filter(c=>!c.cap);
  const sup=N.km2?`≈ ${fmtN(N.km2)} km² (${String(Math.round(N.km2/arcanesKm2()*10)/10).replace('.',',')} fois les Arcanes)`:'';
  selected=null; MONDE_SEL=cap||null;
  openSide(N.nom,['Nation','Au-delà des Voiles'],`<dl>${sup?`<dt>Superficie</dt><dd>${sup}</dd>`:''}${cap?`<dt>Capitale</dt><dd>${lienCites([cap])}</dd>`:''}${aut.length?`<dt>Autres villes</dt><dd>${lienCites(aut)}</dd>`:''}${cap&&cap.traj?`<dt>Depuis le Grand Port</dt><dd>${trajetTxt(cap)}</dd>`:''}${row('Territoire',f[1])}${row('Gouvernement',f[2])}${row('Culture',f[3])}${row('Rapport à la magie',f[4])}${row('Armée',f[5])}${mjOn?row('Menace',f[0])+row('Points de conflit',f[6])+row('Atout',f[7])+row('Faiblesse',f[8]):''}</dl>${regLien(N.nom)}<p style="color:var(--mute);font-size:12px">Codex Arcana, onglet Nations. Place, villes et trajets sur la carte : propositions.</p>`);
  brancherCites(); requestDraw(); }
function showLieuMonde(o){ selected=null; const M=monde();
  if(o.type==='ville'){ MONDE_SEL=o; const aut=o.N?o.N.cites.filter(c=>c!==o):[];
    openSide(o.nom,[o.cap?'Capitale':'Ville',o.N?o.N.nom:'Au-delà des Voiles'],`<dl>${o.traj?`<dt>Depuis le Grand Port</dt><dd>${trajetTxt(o)}<br><small style="color:var(--mute)">Mer : 150 km par jour ; route : 30 km par jour, moins en montagne. Trajet tracé sur la carte.</small></dd>`:''}${o.N?`<dt>Nation</dt><dd><a href="#" id="mvNat" style="color:inherit">${esc(o.N.nom)}</a></dd>`:''}${aut.length?`<dt>Autres villes</dt><dd>${lienCites(aut)}</dd>`:''}</dl>${regLien(o.nom)}${NOTE_PROP}`);
    const a=document.getElementById('mvNat'); if(a) a.onclick=e=>{ e.preventDefault(); showNation(o.N); }; brancherCites(); requestDraw(); return; }
  MONDE_SEL=null;
  if(o.type==='geo'){ openSide(o.nom,[GEO_MOT[o.k],o.nat||'Hors des nations'],`<p>${esc(GEO_DESC[o.k])}</p>${NOTE_PROP}`); requestDraw(); return; }
  const T={merv:['Merveille',o.d||''],ely:['Ruines élythéennes','Une ancienne cité élythéenne, bien antérieure aux royaumes d’aujourd’hui.'],
    bast:['Bastion scellé des Arcanes','Un ancien bastion des Arcanes, scellé depuis des siècles.'],ruine:['Ruines des Arcanes','Les restes d’un ancien établissement des Arcanes, hors des Voiles.']}[o.type]||['Lieu',''];
  const cas=o.secret&&mjOn?`<label style="display:flex;gap:8px;align-items:center;margin:8px 0"><input type="checkbox" id="mDecouv" ${decouvert(o)?'checked':''}> Découvert par les joueurs</label><p style="color:var(--mute);font-size:12px">Tant qu’il n’est pas découvert, les joueurs ne le voient pas. Pensez à exporter les découvertes pour les publier.</p>`:'';
  openSide(o.nom.replace(/^./,ch=>ch.toUpperCase()),[T[0],'Au-delà des Voiles'],`<p>${esc(T[1])}</p>${cas}${o.type!=='ruine'?regLien(o.nom):''}${NOTE_PROP}`);
  const cb=document.getElementById('mDecouv'); if(cb) cb.onchange=()=>{ const L=DECOUV.lieux.filter(n=>n!==o.nom); if(cb.checked) L.push(o.nom); DECOUV.lieux=L; decouvChange(); };
  requestDraw(); }
// recherche : les lieux du monde s'ajoutent à ceux de l'île
const GEO_MOT={monts:'Chaîne de montagnes',desert:'Désert',foret:'Forêt',jungle:'Forêt tropicale',taiga:'Taïga',fleuve:'Fleuve'};
const GEO_DESC={monts:'Une chaîne née de la collision de deux plaques.',desert:'Un désert à l’abri des pluies, sous les hautes pressions des tropiques ou derrière une chaîne.',foret:'Une grande forêt, sous un climat assez humide.',jungle:'Une forêt dense et chaude, nourrie par les pluies de mousson ou de l’équateur.',taiga:'Une forêt de conifères des terres froides.',fleuve:'Un des grands fleuves du continent.'};
function mondeItems(){ if(!mondePret()) return []; const M=monde(), out=[], it=(nom,sub,col,o)=>out.push({k:'w',id:'w:'+nom,nom,sub,col,o});
  M.nations.forEach(N=>it(N.nom,'Nation',N.teinte,N));
  M.cites.forEach(c=>it(c.nom,(c.cap?'Capitale':'Ville')+(c.N?' · '+c.N.nom:''),PARCH,c));
  M.geo.forEach(o=>it(o.nom,GEO_MOT[o.k],'#8a7a62',o));
  M.merv.forEach(o=>it(o.nom,'Merveille',GLYPHES.merv.c,o)); M.ely.forEach(o=>it(o.nom,'Ruines élythéennes',GLYPHES.ely.c,o));
  M.bast.forEach(o=>it(o.nom,'Bastion scellé des Arcanes',GLYPHES.bast.c,o)); M.mers.forEach(o=>it(o.nom.replace(/^./,ch=>ch.toUpperCase()),o.detroit?'Détroit':'Mer',GLYPHES.ely.c,o));
  return out.filter(x=>!voile(x.o)); }
function mondeAller(o){ const kk=o.type==='geo'?(o.k==='fleuve'?.04:.02):o.type==='nation'?.025:o.type==='ville'?(o.cap?.9:1.3):o.type==='mer'?.015:.06;
  const x=o.type==='nation'&&o.cites.length?o.cites.find(c=>c.cap)||o:o; tuVoir(x.x,x.y,kk);
  if(o.type!=='mer') showNation(o); }
/* ---------- biomes des continents : teinte douce + semis d'icônes (Azgaar, style « illustrated », MIT) ----------
   Une case = 30 km. Classe : 1 glace 2 toundra 3 taïga froide 4 taïga 5 forêt 6 steppe 7 désert 8 désert chaud
   9 savane 10 jungle 11 marais 12 montagne 13 montagne enneigée ; +16 = collines. */
let BIOMES=null;
const BIO_TEINTE=[null,'#eef1f0','#d8d7c6','#b7c3ad','#a8bb9c','#b3c79a','#dfd6a8','#ecdcb0','#efd39c','#dccf98','#9cbd8c','#a7baa4','#c7b79e','#ece9e2'];
function biomes(){ if(BIOMES) return BIOMES.pret?BIOMES:null; if(!BIOMES_DATA) return null;
  const D=BIOMES_DATA; BIOMES={pret:false};
  const ic={}, noms=Object.keys(D.ic); let reste=noms.length+1;
  const fini=()=>{ if(--reste) return; construireBiomes(img,ic); BIOMES.pret=true; majInc(); requestDraw(); };
  noms.forEach(n=>{ const im=new Image(); im.onload=()=>{ const c=document.createElement('canvas'); c.width=c.height=96; c.getContext('2d').drawImage(im,0,0,96,96); ic[n]=c; fini(); }; im.onerror=fini; im.src=D.ic[n]; });
  const img=new Image(); img.onload=fini; img.src=D.png; return null; }
function construireBiomes(img,ic){ const D=BIOMES_DATA, M=monde(), w=D.w, h=D.h;
  const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); x.drawImage(img,0,0);
  const px=x.getImageData(0,0,w,h).data, cl=new Uint8Array(w*h); for(let i=0;i<w*h;i++) cl[i]=px[i*4];
  // teinte
  const t=x.createImageData(w,h); for(let i=0;i<w*h;i++){ const b=cl[i]&15; if(!b) continue; const v=parseInt(BIO_TEINTE[b].slice(1),16);
    t.data[i*4]=v>>16; t.data[i*4+1]=v>>8&255; t.data[i*4+2]=v&255; t.data[i*4+3]=255; }
  x.putImageData(t,0,0);
  // adoucie : agrandie deux fois avec un léger flou, pour effacer les marches des cases
  const c2=document.createElement('canvas'); c2.width=w*2; c2.height=h*2; const x2=c2.getContext('2d'); x2.filter='blur(1.6px)'; x2.imageSmoothingEnabled=true; x2.drawImage(c,0,0,w*2,h*2);
  // semis : une case sur deux, en quinconce ; niveaux 0 (240 km), 1 (120 km), 2 (60 km)
  const L=[], H=(i,s)=>tuHash(i*7+s,13), pick=(a,n)=>a+'-'+(1+Math.floor(n*0));
  const has=n=>ic[n]?n:ic[n.replace(/-\d+$/,'-1')]?n.replace(/-\d+$/,'-1'):null;
  for(let j=0;j<h;j+=2) for(let i=(j/2%2);i<w;i+=2){ const q=j*w+i, v=cl[q]; if(!v) continue;
    const b=v&15, col=v>=16, r=H(q,1), r2=H(q,2); let n=null, s=1.5;
    if(b===12||b===13){ n=(b===13?'mountSnow-':'mount-')+(1+Math.floor(r2*6)); s=2.1; }
    else if(col&&r<.5){ n='hill-'+(1+Math.floor(r2*4)); s=1.5; }
    else if(b===3) n='coniferSnow-1';
    else if(b===4) n='conifer-'+(1+Math.floor(r2*2));
    else if(b===5){ if(r<.88) n='deciduous-'+(1+Math.floor(r2*2)); }
    else if(b===10) n=r<.4?'palm-1':'deciduous-'+(1+Math.floor(r2*2));
    else if(b===9){ if(r<.45){ n='acacia-1'; s=1.7; } else if(r<.7){ n='grass-1'; s=1.3; } }
    else if(b===6){ if(r<.4){ n='grass-1'; s=1.3; } }
    else if(b===7){ if(r<.5){ n='dune-1'; s=1.4; } }
    else if(b===8){ if(r<.5){ n='dune-1'; s=1.4; } else if(r<.65) n='cactus-'+(1+Math.floor(r2*3)); }
    else if(b===11) n='swamp-'+(1+Math.floor(r2*2));
    else if(b===2){ if(r<.12){ n='grass-1'; s=1.2; } else if(r<.18) n='deadTree-'+(1+Math.floor(r2*2)); }
    n=n&&has(n); if(!n) continue;
    const niv=(i%8===0&&j%8===0)?0:(i%4===0&&j%4===0)?1:2;
    const kx=D.x0+(i+.5+(H(q,3)-.5)*1.3)*D.pas, ky=D.y0+(j+.5+(H(q,4)-.5)*1.3)*D.pas, [X,Y]=M.P(kx,ky);
    L.push({x:X,y:Y,c:ic[n],s,niv,inc:false}); }
  L.sort((a,b)=>a.y-b.y);
  const tc=document.createElement('canvas').getContext('2d'); if(MONDE_DATA.inc) L.forEach(o=>o.inc=tc.isPointInPath(M.inc,o.x,o.y,'evenodd'));
  const [X0,Y0]=M.P(D.x0,D.y0);
  Object.assign(BIOMES,{cl,icn:ic,teinte:c2,X0,Y0,Wm:w*D.pas/KM,Hm:h*D.pas/KM,ic:L}); }
// teinte des biomes, sous les territoires (dans le clip des terres)
function paintBiomesTeinte(k){ const B=biomes(); if(!B) return; ctx.save(); ctx.globalAlpha=.75; ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
  // de près, seule la partie vue est posée, en lissage simple : l'agrandissement en lissage fin coûtait 25 ms par image
  const T=B.teinte, sx=T.width/B.Wm, sy=T.height/B.Hm, vx0=-v.x/k, vy0=-v.y/k, vx1=(W-v.x)/k, vy1=(H-v.y)/k;
  if(k<.1) ctx.drawImage(T,B.X0,B.Y0,B.Wm,B.Hm);
  else { ctx.imageSmoothingQuality='low'; const a=Math.max(0,Math.floor((vx0-B.X0)*sx)-2), b=Math.max(0,Math.floor((vy0-B.Y0)*sy)-2), c=Math.min(T.width,Math.ceil((vx1-B.X0)*sx)+2), d=Math.min(T.height,Math.ceil((vy1-B.Y0)*sy)+2);
    if(c>a&&d>b) ctx.drawImage(T,a,b,c-a,d-b,B.X0+a/sx,B.Y0+b/sy,(c-a)/sx,(d-b)/sy); }
  ctx.restore(); }
// icônes : niveaux montrés selon l'écart à l'écran ; taille plafonnée
function paintBiomesIcones(k,vx0,vy0,vx1,vy1,G){ const B=biomes(); if(!B) return false; const ppk=k/KM;
  if(k>=.08) return paintIconesFines(B,k,vx0,vy0,vx1,vy1,G);
  let nmax=-1; for(let n=0;n<3;n++) if(60*Math.pow(2,2-n)*ppk>=13) nmax=n; if(nmax<0) return true;
  const ecart=60*Math.pow(2,2-nmax)*ppk, taille=Math.min(30,ecart*1.05)/k, m=taille*2;
  const a=Math.min(1,(k-.012)/.006); ctx.save(); ctx.globalAlpha=a;
  for(const o of B.ic){ if(o.niv>nmax||o.y<vy0-m||o.y>vy1+m||o.x<vx0-m||o.x>vx1+m) continue; if(o.inc&&!mjOn) continue;
    const t=taille*o.s/1.5; ctx.drawImage(o.c,o.x-t/2,o.y-t*.82,t,t); }
  ctx.restore(); return true; }
// même choix d'icône que le semis de base, pour un point quelconque
function choixIcone(v,r,r2){ const b=v&15, col=v>=16; let n=null, s=1.5;
  if(b===12||b===13){ n=(b===13?'mountSnow-':'mount-')+(1+Math.floor(r2*6)); s=2.1; }
  else if(col&&r<.5){ n='hill-'+(1+Math.floor(r2*4)); s=1.5; }
  else if(b===3) n='coniferSnow-1'; else if(b===4) n='conifer-'+(1+Math.floor(r2*2));
  else if(b===5){ if(r<.88) n='deciduous-'+(1+Math.floor(r2*2)); }
  else if(b===10) n=r<.4?'palm-1':'deciduous-'+(1+Math.floor(r2*2));
  else if(b===9){ if(r<.45){ n='acacia-1'; s=1.7; } else if(r<.7){ n='grass-1'; s=1.3; } }
  else if(b===6){ if(r<.4){ n='grass-1'; s=1.3; } }
  else if(b===7){ if(r<.5){ n='dune-1'; s=1.4; } }
  else if(b===8){ if(r<.5){ n='dune-1'; s=1.4; } else if(r<.65) n='cactus-'+(1+Math.floor(r2*3)); }
  else if(b===11) n='swamp-'+(1+Math.floor(r2*2));
  else if(b===2){ if(r<.12){ n='grass-1'; s=1.2; } else if(r<.18) n='deadTree-'+(1+Math.floor(r2*2)); }
  return n?[n,s]:null; }
/* de près : semis calculé dans la vue, sur un réseau emboîté (60, 30, 15 … km) ; chaque point garde sa place d'un zoom à l'autre.
   Un masque de la vue (terre, voile) écarte les icônes en mer, à cheval sur la côte ou sous la terra incognita. */
let MASQUE=null;
function masqueVue(M,G,k){ const key=G.key+'|'+DECOUV.maj+'|'+DECOUV.traits.length+'|'+W+'x'+H; if(MASQUE&&MASQUE.key===key) return MASQUE;
  const f=3, mw=Math.ceil(W/f), mh=Math.ceil(H/f), c=document.createElement('canvas'); c.width=mw; c.height=mh; const g=c.getContext('2d',{willReadFrequently:true});
  g.setTransform(k/f,0,0,k/f,v.x/f,v.y/f); g.fillStyle='#f00'; g.fill(G.p,'evenodd');
  const terre=g.getImageData(0,0,mw,mh).data; g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,mw,mh); g.setTransform(k/f,0,0,k/f,v.x/f,v.y/f);
  let voile=null; if(MONDE_DATA.inc){ g.fillStyle='#0f0'; g.fill(M.inc,'evenodd');
    for(const [t,pts,r] of DECOUV.traits){ g.globalCompositeOperation=t==='lever'?'destination-out':'source-over'; g.beginPath(); for(const [x,y] of pts){ const [X,Y]=M.P(x,y), R=r/KM; g.moveTo(X+R,Y); g.arc(X,Y,R,0,6.2832); } g.fill(); }
    g.globalCompositeOperation='source-over'; voile=g.getImageData(0,0,mw,mh).data; }
  return MASQUE={key,f,mw,mh,terre,voile}; }
function paintIconesFines(B,k,vx0,vy0,vx1,vy1,G){ if(!G||G.vide) return true; const M=monde(), D=BIOMES_DATA, ppk=k/KM, Q=masqueVue(M,G,k);
  let n=2; while(n<9&&60/Math.pow(2,n-1)*ppk>=20) n++; const pas=60/Math.pow(2,n-2), ecart=pas*ppk, taille=Math.min(30,ecart*1.05);
  // champs des villes : pas d'arbres dessus
  const villes=M.cites.filter(c=>c.x>vx0-60/KM&&c.x<vx1+60/KM&&c.y>vy0-60/KM&&c.y<vy1+60/KM).map(c=>[c.x,c.y,campagneR(c)*(k>=.3?1.4:.9),k>=.3?CAMP.get(c.nom)||construire(()=>campagne(c)):null]);
  const x0=(vx0-M.ox)*KM-pas, x1=(vx1-M.ox)*KM+pas, y0=(vy0-M.oy)*KM-pas, y1=(vy1-M.oy)*KM+pas;
  const i0=Math.floor(x0/pas), i1=Math.ceil(x1/pas), j0=Math.floor(y0/pas), j1=Math.ceil(y1/pas);
  if((i1-i0)*(j1-j0)>40000) return true;
  ctx.save(); ctx.setTransform(1,0,0,1,0,0);
  for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){
    // niveau d'origine du point : le plus grossier qui le contient (pour un tremblé stable)
    let h=0, ii=i, jj=j; while(h<n-2&&ii%2===0&&jj%2===0){ ii/=2; jj/=2; h++; } const sp=pas*Math.pow(2,h), sd=(ii*73856093^jj*19349663^(n-2-h)*83492791)>>>0;
    const x=i*pas+(tuHash(sd,1)-.5)*sp*.7, y=j*pas+(tuHash(sd,2)-.5)*sp*.7;
    const ci=Math.floor((x-D.x0)/D.pas), cj=Math.floor((y-D.y0)/D.pas); if(ci<0||cj<0||ci>=D.w||cj>=D.h) continue; const cv=B.cl[cj*D.w+ci]; if(!cv) continue;
    const X=M.ox+x/KM, Y=M.oy+y/KM, sx=X*k+v.x, sy=Y*k+v.y; if(sx<-40||sy<-40||sx>W+40||sy>H+40) continue;
    const mx=Math.floor(sx/Q.f), my=Math.floor(sy/Q.f); if(mx<0||my<0||mx>=Q.mw||my>=Q.mh) continue; const q=(my*Q.mw+mx)*4;
    if(!Q.terre[q]) continue; if(Q.voile&&Q.voile[q+1]&&!mjOn) continue;
    let pres=false; for(const [cx,cy,r,C] of villes) if((X-cx)**2+(Y-cy)**2<r*r&&(!C||campagneDans(C,X,Y))){ pres=true; break; } if(pres) continue;
    const ch=choixIcone(cv,tuHash(sd,3),tuHash(sd,4)); if(!ch) continue; const im=B.icn[ch[0]]||B.icn[ch[0].replace(/-\d+$/,'-1')]; if(!im) continue;
    const t=Math.round(taille*ch[1]/1.5*DPR), c=iconeA(im,t); ctx.drawImage(c,Math.round(sx*DPR-t/2),Math.round(sy*DPR-t*.82)); }
  ctx.restore(); return true; }
// icône déjà réduite à la taille voulue (en pixels de l'écran) : la poser ne coûte plus qu'une copie
function iconeA(im,t){ const T=im._t||(im._t=new Map()); let c=T.get(t); if(c) return c;
  c=document.createElement('canvas'); c.width=c.height=Math.max(1,t); const g=c.getContext('2d'); g.imageSmoothingQuality='high'; g.drawImage(im,0,0,t,t); T.set(t,c); return c; }
/* légendes repliables : l'état est retenu dans le navigateur */
function pliRestaurer(el){ let f=false; try{ f=localStorage.getItem('arc-pli-'+el.id)==='1'; }catch(e){} el.classList.toggle('ferme',f); }
document.addEventListener('click',e=>{ const h=e.target.closest&&e.target.closest('h4.pli'); if(!h) return; const el=h.parentElement, f=!el.classList.contains('ferme');
  el.classList.toggle('ferme',f); try{ localStorage.setItem('arc-pli-'+el.id,f?'1':'0'); }catch(e){} });
/* légende des biomes, en vue du monde */
const BIO_LEG=[['Glace et toundra',2,'grass-1'],['Taïga',4,'conifer-1'],['Forêt',5,'deciduous-1'],['Jungle',10,'palm-1'],['Savane',9,'acacia-1'],['Steppe',6,'grass-1'],['Désert',8,'dune-1'],['Marais',11,'swamp-1'],['Collines',6,'hill-1'],['Montagnes',12,'mount-1']];
function legendeMonde(){ const el=document.getElementById('legMonde'); if(!el||el.dataset.ok||!BIOMES_DATA) return; el.dataset.ok='1';
  el.innerHTML='<h4 class="pli" title="Replier ou déplier">Climats et reliefs<span class="pli-i"></span></h4><div class="pli-c">'+
    BIO_LEG.map(([n,c,i])=>`<div class="row"><span class="sw" style="background:${BIO_TEINTE[c]}"></span><img alt="" src="${BIOMES_DATA.ic[i]}">${n}</div>`).join('')+'</div>';
  pliRestaurer(el); }
setTimeout(legendeMonde,0);
/* ---------- découvertes : terra incognita levée ou reposée au pinceau, lieux secrets découverts ----------
   Publiées dans data/decouvertes.json (lu par tous) ; le brouillon du MJ reste dans son navigateur tant qu'il n'est pas publié. */
let DECOUV={maj:0,lieux:[],traits:[]}, VOILE_OUTIL=null, VOILE_R=400, VOILE_TRAIT=null;
const decouvert=o=>DECOUV.lieux.includes(o.nom);
function incDe(M,X,Y){ let v=M.dedans(X,Y); if(!DECOUV.traits.length) return v; const x=(X-M.ox)*KM, y=(Y-M.oy)*KM;
  for(const [t,pts,r] of DECOUV.traits) for(const [a,b] of pts) if(Math.abs(a-x)<r&&Math.abs(b-y)<r&&(a-x)**2+(b-y)**2<r*r){ v=t==='poser'; break; }
  return v; }
function majInc(){ if(!MONDE) return; const M=MONDE;
  for(const o of [...M.cites,...M.merv,...M.ely,...M.bast,...M.ruinesA,...M.mers,...M.villes,...M.royaumes,...M.noms,...M.geo]) o.inc=incDe(M,o.x,o.y);
  for(const q of [...M.selyar,...M.volc]) q.inc=incDe(M,q[0],q[1]);
  if(BIOMES&&BIOMES.pret) for(const o of BIOMES.ic) o.inc=incDe(M,o.x,o.y); }
function decouvChange(local=true){ if(local){ DECOUV.maj=Date.now(); try{ localStorage.setItem('arc-decouvertes',JSON.stringify(DECOUV)); }catch(e){} }
  majInc(); voileInfo(); requestDraw(); }
(async()=>{ let pub=null; try{ const r=await fetch('data/decouvertes.json',{cache:'no-store'}); if(r.ok) pub=await r.json(); }catch(e){}
  let loc=null; try{ loc=JSON.parse(localStorage.getItem('arc-decouvertes')||'null'); }catch(e){}
  const ok=d=>d&&Array.isArray(d.lieux)&&Array.isArray(d.traits);
  const d=ok(loc)&&(!ok(pub)||(loc.maj||0)>(pub.maj||0))?loc:ok(pub)?pub:null;
  if(d){ DECOUV={maj:d.maj||0,lieux:d.lieux,traits:d.traits}; decouvChange(false); } })();
// panneau du MJ en vue du monde
function voileInfo(){ const i=document.getElementById('vInfo'); if(i) i.textContent=DECOUV.traits.length?`${DECOUV.traits.length} trait${DECOUV.traits.length>1?'s':''} · ${DECOUV.lieux.length} lieu${DECOUV.lieux.length>1?'x':''} découvert${DECOUV.lieux.length>1?'s':''}`:(DECOUV.lieux.length?`${DECOUV.lieux.length} lieu${DECOUV.lieux.length>1?'x':''} découvert${DECOUV.lieux.length>1?'s':''}`:''); }
function voileOutil(t){ VOILE_OUTIL=VOILE_OUTIL===t?null:t; document.getElementById('vLever').classList.toggle('on',VOILE_OUTIL==='lever'); document.getElementById('vPoser').classList.toggle('on',VOILE_OUTIL==='poser');
  cv.style.cursor=VOILE_OUTIL?'crosshair':''; }
setTimeout(()=>{ const $i=id=>document.getElementById(id); if(!$i('mjMonde')) return;
  $i('vLever').onclick=()=>voileOutil('lever'); $i('vPoser').onclick=()=>voileOutil('poser');
  $i('vTaille').oninput=e=>{ VOILE_R=+e.target.value; $i('vTailleV').textContent=VOILE_R+' km'; };
  $i('vAnnul').onclick=()=>{ if(DECOUV.traits.length){ DECOUV.traits.pop(); decouvChange(); } };
  $i('vExport').onclick=async()=>{ const b=new Blob([JSON.stringify(DECOUV)],{type:'application/json'}), fn='decouvertes.json';
    let dl=null; try{ dl=window.claude&&window.claude.use?await window.claude.use('downloads'):null; }catch(e){}
    if(dl){ try{ await dl.save({filename:fn,data:b}); }catch(e){} return; }
    const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download=fn; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),4000); };
  voileInfo(); },0);
// le pinceau prend la main sur la carte (avant le glisser et les clics)
const surCarte=e=>e.target===cv&&VOILE_OUTIL&&mjOn&&enMonde();
function voilePoint(e){ if(!MONDE) return; const M=monde(), [X,Y]=toWorld(e.clientX,e.clientY), x=Math.round((X-M.ox)*KM), y=Math.round((Y-M.oy)*KM), L=VOILE_TRAIT[1], d=L.length?L[L.length-1]:null;
  if(!d||Math.hypot(d[0]-x,d[1]-y)>VOILE_R/3){ L.push([x,y]); majInc(); requestDraw(); } }
addEventListener('pointerdown',e=>{ if(!surCarte(e)||e.button!==0) return; e.stopImmediatePropagation(); e.preventDefault(); cv.setPointerCapture(e.pointerId);
  VOILE_TRAIT=[VOILE_OUTIL,[],VOILE_R]; DECOUV.traits.push(VOILE_TRAIT); voilePoint(e); },true);
addEventListener('pointermove',e=>{ if(!VOILE_TRAIT) return; e.stopImmediatePropagation(); voilePoint(e); },true);
addEventListener('pointerup',e=>{ if(!VOILE_TRAIT) return; e.stopImmediatePropagation(); VOILE_TRAIT=null; decouvChange(); },true);
/* ---------- distance sur les continents : par mer et par terre, en jours ----------
   Grille des biomes (30 km) : mer 150 km par jour, route 30 km par jour, plus lent en montagne, en forêt dense et au désert ;
   une demi-journée pour embarquer ou débarquer. */
let MDIST=null;
const MD_COUT=[.2,1.5,1.3,1.3,1.2,1.2,1,1.3,1.3,1.1,1.6,1.8,2.4,3];
function mondeDistClic(X,Y){ if(!mondePret()) mondeCharger(); const B=biomes(); if(!B||!B.cl){ $('#dist').innerHTML='<small>Carte du monde en cours de chargement…</small>'; return; }
  const M=monde(), x=(X-M.ox)*KM, y=(Y-M.oy)*KM;
  if(!MDIST||MDIST.L){ MDIST={A:[x,y]}; $('#dist').innerHTML='<small>Cliquez sur le point d’arrivée</small>'; requestDraw(); return; }
  MDIST.B=[x,y]; const r=mondeChemin(MDIST.A,MDIST.B); if(!r){ $('#dist').innerHTML='<small>Hors de la carte du monde</small>'; MDIST=null; return; }
  MDIST.L=r.L.map(([a,b])=>M.P(a,b)); const j=r.mer+r.terre+r.ports;
  $('#dist').innerHTML=`<b>${j<1?'moins d’un jour':Math.round(j*10)/10+' jours'}</b><small>${r.kmMer?`mer ${Math.round(r.kmMer)} km (${Math.round(r.mer*10)/10} j)`:''}${r.kmMer&&r.kmTerre?' · ':''}${r.kmTerre?`terre ${Math.round(r.kmTerre)} km (${Math.round(r.terre*10)/10} j)`:''}${r.ports?` · ${r.ports/.5} escale${r.ports>.5?'s':''}`:''}</small><small>Mer 150 km par jour ; route 30 km par jour, moins en montagne, en forêt dense et au désert.</small>`;
  requestDraw(); }
function mondeChemin(A,Bp){ const D=BIOMES_DATA, B=BIOMES, w=D.w, h=D.h, cl=B.cl;
  const cel=([x,y])=>{ const i=Math.floor((x-D.x0)/D.pas), j=Math.floor((y-D.y0)/D.pas); return i<0||j<0||i>=w||j>=h?-1:j*w+i; };
  const s=cel(A), t=cel(Bp); if(s<0||t<0) return null;
  const cout=c=>{ const v=cl[c]; return MD_COUT[v&15]*(v>=16?1.3:1); };   // jours par case (30 km)
  const N=w*h, g=new Float32Array(N).fill(1e9), from=new Int32Array(N).fill(-1), shut=new Uint8Array(N);
  const tx=t%w, ty=(t/w)|0, hh=c=>Math.hypot(c%w-tx,((c/w)|0)-ty)*.2;
  const heap=[], push=(c,f)=>{ heap.push([f,c]); let i=heap.length-1; while(i>0){ const p=(i-1)>>1; if(heap[p][0]<=heap[i][0]) break; [heap[p],heap[i]]=[heap[i],heap[p]]; i=p; } },
    pop=()=>{ const top=heap[0], last=heap.pop(); if(heap.length){ heap[0]=last; let i=0; for(;;){ const l=2*i+1, r=l+1; let m=i; if(l<heap.length&&heap[l][0]<heap[m][0]) m=l; if(r<heap.length&&heap[r][0]<heap[m][0]) m=r; if(m===i) break; [heap[m],heap[i]]=[heap[i],heap[m]]; i=m; } } return top; };
  g[s]=0; push(s,hh(s)); const NB=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
  while(heap.length){ const [,c]=pop(); if(shut[c]) continue; if(c===t) break; shut[c]=1; const cx=c%w, cy=(c/w)|0, mc=cl[c]===0;
    for(const [dx,dy,f] of NB){ const nx=cx+dx, ny=cy+dy; if(nx<0||ny<0||nx>=w||ny>=h) continue; const n=ny*w+nx; if(shut[n]) continue;
      const mn=cl[n]===0, k=f*(cout(c)+cout(n))/2+(mc!==mn?.5:0), ng=g[c]+k; if(ng<g[n]){ g[n]=ng; from[n]=c; push(n,ng+hh(n)); } } }
  if(from[t]<0&&s!==t) return null;
  const P=[]; for(let c=t;c>=0;c=from[c]){ P.push(c); if(c===s) break; } P.reverse();
  let mer=0, terre=0, ports=0, kmMer=0, kmTerre=0; const L=[A];
  for(let i=1;i<P.length;i++){ const a=P[i-1], b=P[i], d=Math.hypot(a%w-b%w,((a/w)|0)-((b/w)|0)), j=d*(cout(a)+cout(b))/2, ma=cl[a]===0, mb=cl[b]===0;
    if(ma&&mb){ mer+=j; kmMer+=d*D.pas; } else { terre+=j; kmTerre+=d*D.pas; } if(ma!==mb) ports+=.5;
    if(i%2===0||i===P.length-1) L.push([D.x0+(b%w+.5)*D.pas,D.y0+(((b/w)|0)+.5)*D.pas]); }
  L.push(Bp); return {L,mer,terre,ports,kmMer,kmTerre}; }
function paintMondeDist(k){ if(!MDIST||tool!=='dist') return; const M=monde();
  if(MDIST.L){ ctx.beginPath(); MDIST.L.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y)); ctx.lineWidth=4/k; ctx.strokeStyle='rgba(251,250,248,.85)'; ctx.stroke(); ctx.setLineDash([7/k,5/k]); ctx.lineWidth=2/k; ctx.strokeStyle=ACC; ctx.stroke(); ctx.setLineDash([]); }
  for(const p of [MDIST.A,MDIST.B]) if(p){ const [X,Y]=M.P(p[0],p[1]); ctx.beginPath(); ctx.arc(X,Y,5/k,0,7); ctx.fillStyle=ACC; ctx.fill(); ctx.lineWidth=1.5/k; ctx.strokeStyle=PARCH; ctx.stroke(); } }

/* ---------- calculs d'avance, quand le navigateur est libre : ce qu'il faudra au prochain cran de zoom ----------
   (champs de l'archipel, campagne et images des villes étrangères, lots des îlots), une tâche à la fois. */
let PREP=0;
function prepPlus(){ if(PREP) return; const ric=window.requestIdleCallback||(f=>setTimeout(()=>f({timeRemaining:()=>8}),80));
  PREP=ric(dl=>{ PREP=0; for(;;){ const t=prepTache(); if(!t) return; t(); if(dl.timeRemaining()<6) break; } prepPlus(); },{timeout:3000}); }
function prepTache(){ if(!W) return null; const k=v.k, ex=.5*Math.max(W,H)/k, vx0=-v.x/k-ex, vy0=-v.y/k-ex, vx1=(W-v.x)/k+ex, vy1=(H-v.y)/k+ex;
  const vu=(x,y,r)=>x+r>=vx0&&x-r<=vx1&&y+r>=vy0&&y-r<=vy1;
  if(k>=1.1&&k<2.2){ const A=archipel(); for(const I of A.iles) if(!I.ch&&ileVue(I,vx0,vy0,vx1,vy1)) return ()=>champsIle(I); }
  if(!MONDE) return null; const M=MONDE;
  if(k>=.12&&k<.3) for(const c of M.cites) if(!CAMP.has(c.nom)&&!voile(c)&&vu(c.x,c.y,campagneR(c)*1.4)) return ()=>campagne(c);
  if(k>=.3&&k<.6){ const L=M.cites.filter(c=>vu(c.x,c.y,(c.cap?3.4:1.9)/KM*2)); if(L.length<=3) for(const c of L){ const T=VT.get(c.nom); if(!T) return ()=>villeTissu(c); if(!T.img) return ()=>villeImg(T); } }
  if(k>=12&&k<40) for(const c of M.cites){ const T=VT.get(c.nom); if(!T||!vu(c.x,c.y,T.R*1.2)) continue; if(!T.cases) return ()=>villeCases(T);
    for(const q of T.cases) if(!q.lp&&q.bb[2]>=vx0&&q.bb[0]<=vx1&&q.bb[3]>=vy0&&q.bb[1]<=vy1) return ()=>q.l(); }
  return null; }
