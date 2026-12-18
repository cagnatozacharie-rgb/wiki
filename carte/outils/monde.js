/* ---------- le monde au-delà des Voiles : continents, au dézoom ----------
   Géographie issue d'une simulation de plaques tectoniques et d'érosion (PyPlatec, graine 3), vectorisée :
   côtes, collines, montagnes, fleuves (écoulement jusqu'à la mer). Coordonnées en km depuis le centre de l'île,
   x vers l'est, y vers le sud. Aucune terre à moins de 1 000 km des côtes des Arcanes.
   Les noms viennent du canon ; leur place sur ces terres est une proposition (rien au Registre). */
let MONDE=null;
// cadre du monde sans construire le monde (pour le dézoom minimal)
function mondeBB(){ const A=archipel(), P=(x,y)=>[A.ox+x/KM, A.oy+y/KM], [x0,y0]=P(MONDE_DATA.bb[0],MONDE_DATA.bb[1]), [x1,y1]=P(MONDE_DATA.bb[2],MONDE_DATA.bb[3]); return [x0,y0,x1,y1]; }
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
  const fleuves=[[],[],[]]; Dm.f.forEach(a=>{ const w=a[0]>14000?2:a[0]>3500?1:0; fleuves[w].push(path(chaikin(dec(a,1),2),false)); });
  const fl=fleuves.map(list=>{ const p=new Path2D(); list.forEach(q=>p.addPath(q)); return p; });
  // les Voiles : un anneau mouvant à ~330 km
  const voile=dk=>{ const L=[]; for(let j=0;j<=240;j++){ const t=j/240*6.283, r=330+45*Math.sin(t*3+1.1)+28*Math.sin(t*7+.3)+14*Math.sin(t*13+2)+dk; L.push(P(Math.cos(t)*r,Math.sin(t)*r)); } return path(L,true); };
  const voiles=[voile(-40),voile(0),voile(40)];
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
  [...cites,...merv,...ely,...bast,...ruinesA,...mers,...villes,...royaumes,...noms].forEach(o=>o.inc=dedans(o.x,o.y));
  selyar.forEach(q=>q.inc=dedans(q[0],q[1])); volc.forEach(q=>q.inc=dedans(q[0],q[1]));
  return MONDE={inc,incL,lod,get terres(){ return lod(3).rings.map(R=>({L:R.F,bb:R.bb})); },cites,routesT,merv,ely,bast,ruinesA,mers,nations,collines,monts,plateau,crêtes,fl,voiles,villes,selyar,volc,royaumes,noms,routes,bb:[x0,y0,x1,y1],ox,oy,P}; }
/* côtes à dessiner pour la vue : niveau de détail selon le zoom ; au-delà d'un certain zoom,
   chaque contour est découpé au cadre de la vue (plus une marge), pour ne tracer que ce qui se voit */
let GEO_V=null;
// trace seulement les segments d'une ligne qui touchent la vue (les pointillés d'une longue route hors champ coûtent cher)
function tracerVu(L,x0,y0,x1,y1){ const m=(x1-x0)*.05; x0-=m; y0-=m; x1+=m; y1+=m; let ouvert=false;
  for(let i=1;i<L.length;i++){ const a=L[i-1], b=L[i];
    if(Math.max(a[0],b[0])<x0||Math.min(a[0],b[0])>x1||Math.max(a[1],b[1])<y0||Math.min(a[1],b[1])>y1){ ouvert=false; continue; }
    if(!ouvert){ ctx.moveTo(a[0],a[1]); ouvert=true; } ctx.lineTo(b[0],b[1]); } }
function mondeGeo(M,k,vx0,vy0,vx1,vy1){ const l=k<.03?0:k<.1?1:k<.35?2:3, L=M.lod(l);
  if(k<.03) return {p:L.tout,vide:false};
  const key=[l,Math.round(vx0),Math.round(vy0),Math.round(vx1),Math.round(vy1)].join(); if(GEO_V&&GEO_V.key===key) return GEO_V;
  const m=140/k, x0=vx0-m, y0=vy0-m, x1=vx1+m, y1=vy1+m, p=new Path2D(); let n=0;
  for(const R of L.rings){ if(R.bb[2]<x0||R.bb[0]>x1||R.bb[3]<y0||R.bb[1]>y1) continue; let F=R.flat;
    if(R.bb[0]<x0||R.bb[2]>x1||R.bb[1]<y0||R.bb[3]>y1){ [F]=tuClip(F,1,0,x1,1); if(F.length>=6) [F]=tuClip(F,1,0,x0,-1); if(F.length>=6) [F]=tuClip(F,0,1,y1,1); if(F.length>=6) [F]=tuClip(F,0,1,y0,-1); }
    if(F.length<6) continue; tuPolyPath(p,F,0); n++; }
  return GEO_V={key,p,vide:!n}; }
/* les Voiles, peintes une fois dans trois images, puis posées (et animées) à chaque dessin */
let VOILES_IMG=null;
function voilesImg(M){ if(VOILES_IMG) return VOILES_IMG; const H=500/KM, S=1280, s=S/(2*H);
  const C=[['rgba(118,168,176,.16)',70],['rgba(140,128,186,.13)',40],['rgba(170,200,205,.22)',14]];
  VOILES_IMG={H,c:[0,1,2].map(j=>{ const cv=document.createElement('canvas'); cv.width=cv.height=S; const g=cv.getContext('2d');
    g.setTransform(s,0,0,s,S/2-M.ox*s,S/2-M.oy*s); g.lineJoin='round';
    for(const i of [(j+2)%3,j]){ g.strokeStyle=C[i][0]; g.lineWidth=C[i][1]/KM; g.stroke(M.voiles[j]); } return cv; })};
  const u=document.createElement('canvas'); u.width=u.height=S; const g=u.getContext('2d'); VOILES_IMG.c.forEach(cv=>g.drawImage(cv,0,0)); VOILES_IMG.un=u; return VOILES_IMG; }
function paintMonde(){ if(v.k>=.6&&!enMonde()) return; const M=monde(), k=v.k, vx0=-v.x/k, vy0=-v.y/k, vx1=(W-v.x)/k, vy1=(H-v.y)/k;
  ctx.save(); ctx.setTransform(DPR*k,0,0,DPR*k,v.x*DPR,v.y*DPR); ctx.lineJoin='round'; ctx.lineCap='round';
  // les Voiles, comme une aurore sur la mer ; elles ondulent lentement en vue lointaine
  if(k<.6){ const VI=voilesImg(M), anim=MOUV&&k<KW, t=anim?performance.now()/1000:0, a=Math.min(1,(.6-k)/.3);
    if(!anim){ ctx.globalAlpha=a; ctx.drawImage(VI.un,M.ox-VI.H,M.oy-VI.H,2*VI.H,2*VI.H); ctx.globalAlpha=1; }
    else VI.c.forEach((cv,j)=>{ const s=1+.018*Math.sin(t*.45+j*2.1), r=anim?.75+.25*Math.sin(t*.7+j*1.7):1;
      ctx.save(); ctx.globalAlpha=a*r; ctx.translate(M.ox,M.oy); if(anim){ ctx.scale(s,s); ctx.rotate(.012*Math.sin(t*.2+j)); } ctx.drawImage(cv,-VI.H,-VI.H,2*VI.H,2*VI.H); ctx.restore(); });
    if(anim&&!VOILE_T) VOILE_T=setTimeout(()=>{ VOILE_T=0; if(v.k<KW) requestDraw(); },160); }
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
  ctx.strokeStyle='#9fb5bb'; [.8,1.3,2].forEach((w,i)=>{ if(i===0&&!Z2) return; ctx.lineWidth=Math.max(w/k,w*1.5/KM); ctx.stroke(M.fl[i]); });
  // routes de terre entre les villes
  ctx.setLineDash([4/k,3/k]); ctx.lineWidth=Math.max(1/k,.05/KM); ctx.strokeStyle='rgba(122,92,62,.55)'; ctx.beginPath(); M.routesT.forEach(L=>tracerVu(L,vx0,vy0,vx1,vy1)); ctx.stroke(); ctx.setLineDash([]); }
  if(k>=.6) paintCites(M,k);
  ctx.restore();
  ctx.lineWidth=1.1/k; ctx.strokeStyle=BORDER; ctx.stroke(G.p);
  // trajet depuis le Grand Port vers la ville choisie
  if(MONDE_SEL&&MONDE_SEL.traj){ const L=MONDE_SEL.traj.L; ctx.beginPath(); tracerVu(L,vx0,vy0,vx1,vy1);
    ctx.lineWidth=4/k; ctx.strokeStyle='rgba(251,250,248,.8)'; ctx.stroke(); ctx.setLineDash([7/k,5/k]); ctx.lineWidth=2/k; ctx.strokeStyle=ACC; ctx.stroke(); ctx.setLineDash([]); }
  // montagnes et volcans
  if(!Z1){ paintInconnu(M,k); ctx.restore(); return; }
  const hz=Math.max(16/KM,5/k);
  ctx.save(); ctx.clip(G.p,'evenodd'); const bioOk=paintBiomesIcones(k,vx0,vy0,vx1,vy1); ctx.restore();
  ctx.lineWidth=1.1/k; ctx.strokeStyle='rgba(96,86,72,.75)';
  if(!bioOk){ ctx.beginPath(); for(let i=0;i<M.crêtes.length;i+=2){ const x=M.crêtes[i], y=M.crêtes[i+1]; if(x<vx0-hz||x>vx1+hz||y<vy0-hz||y>vy1+hz) continue; const h=hz*(.8+tuHash(i,7)*.5); ctx.moveTo(x-h*.8,y+h*.35); ctx.lineTo(x,y-h*.6); ctx.lineTo(x+h*.8,y+h*.35); } ctx.stroke(); }
  ctx.strokeStyle='rgba(138,62,40,.85)'; for(const q of M.volc){ if(voile(q)) continue; const [x,y]=q, h=hz*1.2; ctx.beginPath(); ctx.moveTo(x-h,y+h*.45); ctx.lineTo(x-h*.2,y-h*.6); ctx.lineTo(x+h*.2,y-h*.6); ctx.lineTo(x+h,y+h*.45); ctx.stroke(); }
  paintInconnu(M,k);
  ctx.restore(); }
/* noms du monde, en espace écran (après les noms de l'île) */
function paintMondeNoms(){ const k=v.k; NAT_HIT=[];
  if(k>=.6&&!enMonde()){ ctx.save(); ctx.setTransform(DPR,0,0,DPR,0,0); paintPhares(null,k); ctx.restore(); return; }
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
    if(k>=.045){ const lab=o.type==='ely'?o.nom+' (élythéenne)':o.nom; ctx.font=`italic 500 11px ${SERIF}`; const w=ctx.measureText(lab).width; if(txt(lab,sx,sy+14,ctx.font,st.c,3)) NAT_HIT.push([sx-w/2,sy+7,sx+w/2,sy+21,o]); } }

  // royaumes disparus : noms anciens, plus discrets, au zoom
  if(k>=.03) for(const R of M.royaumes){ if(voile(R)) continue; const fs=Math.round(Math.min(16,10+k*30)); txt(R.nom,R.x*k+v.x,R.y*k+v.y,`italic 400 ${fs}px ${SERIF}`,'rgba(120,100,85,.7)',3); }
  if(k>=.022){ for(const q of M.selyar){ if(voile(q)) continue; const sx=q[0]*k+v.x, sy=q[1]*k+v.y; ctx.beginPath(); ctx.arc(sx,sy,2.6,0,7); ctx.fillStyle=INK; ctx.fill(); }
    const s0=M.selyar[2]; if(!voile(s0)) txt('cités selyar',s0[0]*k+v.x+44,s0[1]*k+v.y,`italic 400 12px ${SERIF}`,'#5a4f43',3);
    for(const c of M.villes){ if(voile(c)) continue; const sx=c.x*k+v.x, sy=c.y*k+v.y; if(sx<-80||sy<-30||sx>W+80||sy>H+30) continue;
      if(c.t==='ville'){ ctx.beginPath(); ctx.arc(sx,sy,3.4,0,7); ctx.fillStyle=PARCH; ctx.fill(); ctx.lineWidth=1.6; ctx.strokeStyle=INK; ctx.stroke(); txt(c.nom,sx,sy-11,`600 12px ${SERIF}`,INK,3.5); }
      else if(c.t==='ruine'){ ctx.strokeStyle=ACC; ctx.lineWidth=1.6; for(let j=0;j<4;j++){ const x=sx-6+j*4; ctx.beginPath(); ctx.moveTo(x,sy+4); ctx.lineTo(x,sy-5); ctx.stroke(); } txt(c.nom+' (ruines)',sx,sy-14,`italic 600 12px ${SERIF}`,ACC,3.5); }
      else txt(c.nom,sx,sy,`italic 400 12px ${SERIF}`,'#5a4f43',3); } }
  if(k<KW&&MONDE_DATA.inc) for(const [x,y] of M.incL){ const fs=Math.round(Math.min(22,12+k*150)); txt('Terra incognita',x*k+v.x,y*k+v.y,`italic 500 ${fs}px ${SERIF}`,'rgba(110,96,80,.75)',3); }
  if(k<KW) cartouche();
  ctx.restore(); }
/* l'île vue de loin : une seule terre, sans maisons ni couleurs */
let COTE_P=null;
function paintIleSimple(){ if(!COTE_P){ COTE_P=new Path2D(); cote().forEach(E=>E.forEach(e=>{ COTE_P.moveTo(e[0],e[1]); COTE_P.lineTo(e[2],e[3]); })); }
  ctx.save(); ctx.setTransform(DPR*v.k,0,0,DPR*v.k,v.x*DPR,v.y*DPR); ctx.lineJoin='round'; ctx.lineCap='round';
  ctx.fillStyle='#e9e4d6'; ctx.fill(allPath); paintIslets(ctx,1/v.k); ctx.fillStyle='#e9e4d6'; ctx.fill(isletPath);
  ctx.lineWidth=1.1/v.k; ctx.strokeStyle=BORDER; ctx.stroke(COTE_P); ctx.restore(); }

let NAT_HIT=[], MONDE_SEL=null, VOILE_T=0;
// caché aux joueurs : un lieu dans la terra incognita (le MJ voit tout)
const voile=o=>o&&o.inc&&!mjOn;
function paintInconnu(M,k){ if(!MONDE_DATA.inc) return; const a=mjOn?.38:.94;
  ctx.save(); ctx.globalAlpha=a*.35; ctx.strokeStyle='#ece6d8'; for(const w of [60,30]){ ctx.lineWidth=w/k; ctx.stroke(M.inc); }
  ctx.globalAlpha=a; ctx.fillStyle='#ece6d8'; ctx.fill(M.inc,'evenodd'); ctx.restore(); }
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
    if(s>=40){ g.globalAlpha*=Math.min(1,(s-40)/30); g.lineWidth=.45/s; g.strokeStyle='rgba(140,118,90,.4)'; g.stroke(q.l()); g.globalAlpha=1; } }
  const [px,py,pr]=T.place; g.beginPath(); g.arc(px,py,pr,0,7); g.fillStyle='#f3efe6'; g.fill();
  g.beginPath(); tuPolyPath(g,T.palais,0); g.fillStyle=T.marbre?'#d9d3c7':C.palais; g.fill();
  if(T.mur){ g.beginPath(); tuPolyPath(g,T.mur,0); g.lineWidth=Math.max(1.1/s,.018/KM); g.strokeStyle=C.mur; g.stroke();
    if(T.cap&&s>=2){ const w=Math.max(1.8/s,.035/KM); g.fillStyle=C.mur; for(let q=0;q<T.mur.length;q+=8) g.fillRect(T.mur[q]-w/2,T.mur[q+1]-w/2,w,w); } } }
// image de la ville (dessinée une fois) ; on n'en garde que quelques-unes
function villeImg(T){ if(T.img) return T.img; const S=T.S, Z=T.bb[2]-T.bb[0], s=S/Z, cv=document.createElement('canvas'); cv.width=cv.height=S;
  const g=cv.getContext('2d'); g.setTransform(s,0,0,s,-T.bb[0]*s,-T.bb[1]*s); peindreVille(g,T,s,null,null);
  T.img=cv; VT_IMG.push(T); if(VT_IMG.length>6){ const o=VT_IMG.shift(); o.img=null; } return cv; }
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
    const T=villeTissu(c), Z=T.bb[2]-T.bb[0]; ctx.globalAlpha=a;
    if(Z*k*DPR<=T.S*1.25) ctx.drawImage(villeImg(T),T.bb[0],T.bb[1],Z,Z);
    else peindreVille(ctx,T,k,villeCases(T),[vx0,vy0,vx1,vy1]);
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
  const T={merv:['Merveille',o.d||''],ely:['Ruines élythéennes','Une ancienne cité élythéenne, bien antérieure aux royaumes d’aujourd’hui.'],
    bast:['Bastion scellé des Arcanes','Un ancien bastion des Arcanes, scellé depuis des siècles.'],ruine:['Ruines des Arcanes','Les restes d’un ancien établissement des Arcanes, hors des Voiles.']}[o.type]||['Lieu',''];
  openSide(o.nom.replace(/^./,ch=>ch.toUpperCase()),[T[0],'Au-delà des Voiles'],`<p>${esc(T[1])}</p>${o.type!=='ruine'?regLien(o.nom):''}${NOTE_PROP}`); requestDraw(); }
// recherche : les lieux du monde s'ajoutent à ceux de l'île
function mondeItems(){ const M=monde(), out=[], it=(nom,sub,col,o)=>out.push({k:'w',id:'w:'+nom,nom,sub,col,o});
  M.nations.forEach(N=>it(N.nom,'Nation',N.teinte,N));
  M.cites.forEach(c=>it(c.nom,(c.cap?'Capitale':'Ville')+(c.N?' · '+c.N.nom:''),PARCH,c));
  M.merv.forEach(o=>it(o.nom,'Merveille',GLYPHES.merv.c,o)); M.ely.forEach(o=>it(o.nom,'Ruines élythéennes',GLYPHES.ely.c,o));
  M.bast.forEach(o=>it(o.nom,'Bastion scellé des Arcanes',GLYPHES.bast.c,o)); M.mers.forEach(o=>it(o.nom.replace(/^./,ch=>ch.toUpperCase()),o.detroit?'Détroit':'Mer',GLYPHES.ely.c,o));
  return out.filter(x=>!voile(x.o)); }
function mondeAller(o){ const kk=o.type==='nation'?.025:o.type==='ville'?(o.cap?.9:1.3):o.type==='mer'?.015:.06;
  const x=o.type==='nation'&&o.cites.length?o.cites.find(c=>c.cap)||o:o; tuVoir(x.x,x.y,kk);
  if(o.type!=='mer') showNation(o); }
/* ---------- biomes des continents : teinte douce + semis d'icônes (Azgaar, style « illustrated », MIT) ----------
   Une case = 30 km. Classe : 1 glace 2 toundra 3 taïga froide 4 taïga 5 forêt 6 steppe 7 désert 8 désert chaud
   9 savane 10 jungle 11 marais 12 montagne 13 montagne enneigée ; +16 = collines. */
let BIOMES=null;
const BIO_TEINTE=[null,'#eef1f0','#d8d7c6','#b7c3ad','#a8bb9c','#b3c79a','#dfd6a8','#ecdcb0','#efd39c','#dccf98','#9cbd8c','#a7baa4','#c7b79e','#ece9e2'];
function biomes(){ if(BIOMES) return BIOMES.pret?BIOMES:null;
  const D=BIOMES_DATA; BIOMES={pret:false};
  const ic={}, noms=Object.keys(D.ic); let reste=noms.length+1;
  const fini=()=>{ if(--reste) return; construireBiomes(img,ic); BIOMES.pret=true; requestDraw(); };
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
  Object.assign(BIOMES,{teinte:c2,X0,Y0,Wm:w*D.pas/KM,Hm:h*D.pas/KM,ic:L}); }
// teinte des biomes, sous les territoires (dans le clip des terres)
function paintBiomesTeinte(k){ const B=biomes(); if(!B) return; ctx.save(); ctx.globalAlpha=.75; ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
  ctx.drawImage(B.teinte,B.X0,B.Y0,B.Wm,B.Hm); ctx.restore(); }
// icônes : niveaux montrés selon l'écart à l'écran ; taille plafonnée
function paintBiomesIcones(k,vx0,vy0,vx1,vy1){ const B=biomes(); if(!B) return false; const ppk=k/KM;
  let nmax=-1; for(let n=0;n<3;n++) if(60*Math.pow(2,2-n)*ppk>=13) nmax=n; if(nmax<0) return true;
  const ecart=60*Math.pow(2,2-nmax)*ppk, taille=Math.min(30,ecart*1.05)/k, m=taille*2;
  const a=Math.min(1,(k-.012)/.006); ctx.save(); ctx.globalAlpha=a;
  for(const o of B.ic){ if(o.niv>nmax||o.y<vy0-m||o.y>vy1+m||o.x<vx0-m||o.x>vx1+m) continue; if(o.inc&&!mjOn) continue;
    const t=taille*o.s/1.5; ctx.drawImage(o.c,o.x-t/2,o.y-t*.82,t,t); }
  ctx.restore(); return true; }
