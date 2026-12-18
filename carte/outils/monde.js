/* ---------- le monde au-delà des Voiles : continents, au dézoom ----------
   Géographie issue d'une simulation de plaques tectoniques et d'érosion (PyPlatec, graine 3), vectorisée :
   côtes, collines, montagnes, fleuves (écoulement jusqu'à la mer). Coordonnées en km depuis le centre de l'île,
   x vers l'est, y vers le sud. Aucune terre à moins de 1 000 km des côtes des Arcanes.
   Les noms viennent du canon ; leur place sur ces terres est une proposition (rien au Registre). */
let MONDE=null;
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
  const terres=Dm.c.map((a,i)=>{ const L=frac(dec(a),3,.55,i+1); return {L,bb:bbOf(L)}; });
  const cotes=new Path2D(); terres.forEach(T=>path(T.L,true,cotes));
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
  const routesT=new Path2D(); m2.routes.forEach(a=>{ const L=decI(a); if(L.length>1) path(chaikin(L,2),false,routesT); });
  const pt=(type,nom,x,y,d)=>{ const [X,Y]=P(x,y); return {type,nom,x:X,y:Y,d}; };
  const merv=m2.merv.map(([n,x,y,d])=>pt('merv',n,x,y,d)), ely=m2.ely.map(([n,x,y])=>pt('ely',n,x,y)),
    bast=m2.bast.map(([n,x,y])=>pt('bast',n,x,y)), ruinesA=m2.ruines.map(([x,y])=>pt('ruine','ruines arcaniques',x,y));
  // mers et détroits (noms proposés, sauf le détroit d'Eren)
  const eren=villes.find(c=>c.nom==='Eren');
  const mers=[['Haelyssar',0,1500,1],['Astréane',-2770,-1800,.8],['Caelmar',415,-3700,1],['Tarsys',-300,2500,.9],['Thaelmar',3500,2400,.9]].map(([n,x,y,s])=>{ const [X,Y]=P(x,y); return {type:'mer',nom:n,x:X,y:Y,s}; });
  if(eren) mers.push({type:'mer',nom:'détroit d’Eren',x:eren.x+90/KM,y:eren.y-70/KM,s:.5,detroit:true});
  const noms=Dm.terres.map(([n,x,y])=>{ const [X,Y]=P(x,y); return {nom:n,x:X,y:Y}; });
  // routes de mer depuis le Grand Port, au travers des Voiles
  const gp=D.lieux.find(l=>/grand port/i.test(l.nom)), g0=gp?[gp.x,gp.y]:P(0,-120);
  const buts=[villes.find(c=>c.nom==='Velkar'),villes.find(c=>c.nom==='Edran'),villes.find(c=>c.nom==='Eren'),{x:selyar[0][0],y:selyar[0][1]}];
  const routes=buts.map((b,i)=>{ const mx=(g0[0]+b.x)/2, my=(g0[1]+b.y)/2, dx=b.x-g0[0], dy=b.y-g0[1], c=.1*(i%2?1:-1);
    const p=new Path2D(); p.moveTo(g0[0],g0[1]); p.quadraticCurveTo(mx-dy*c,my+dx*c,b.x,b.y); return p; });
  const [x0,y0]=P(-5000,-4000), [x1,y1]=P(5300,5000);
  return MONDE={cites,routesT,merv,ely,bast,ruinesA,mers,nations,terres,cotes,collines,monts,plateau,crêtes,fl,voiles,villes,selyar,volc,royaumes,noms,routes,bb:[x0,y0,x1,y1],ox,oy,P}; }
function paintMonde(){ const M=monde(), k=v.k, vx0=-v.x/k, vy0=-v.y/k, vx1=(W-v.x)/k, vy1=(H-v.y)/k;
  if(!M.terres.some(T=>!(T.bb[2]<vx0||T.bb[0]>vx1||T.bb[3]<vy0||T.bb[1]>vy1))&&k>.6) return;
  ctx.save(); ctx.setTransform(DPR*k,0,0,DPR*k,v.x*DPR,v.y*DPR); ctx.lineJoin='round'; ctx.lineCap='round';
  // les Voiles, comme une aurore sur la mer
  if(k<.6){ const t=MOUV?performance.now()/1000:0, a=Math.min(1,(.6-k)/.3);
    // les Voiles ondulent lentement : chaque anneau respire et change d'éclat
    [['rgba(118,168,176,.16)',70],['rgba(140,128,186,.13)',40],['rgba(170,200,205,.22)',14]].forEach(([c,w],i)=>{ ctx.strokeStyle=c; ctx.lineWidth=w/KM;
      [i%3,(i+1)%3].forEach((j,q)=>{ const s=1+.018*Math.sin(t*.45+j*2.1+q), r=.75+.25*Math.sin(t*.7+j*1.7+i);
        ctx.save(); ctx.globalAlpha=a*r; ctx.translate(M.ox,M.oy); ctx.scale(s,s); ctx.rotate(.012*Math.sin(t*.2+j)); ctx.translate(-M.ox,-M.oy); ctx.stroke(M.voiles[j]); ctx.restore(); }); });
    ctx.globalAlpha=1; if(MOUV&&!VOILE_T) VOILE_T=setTimeout(()=>{ VOILE_T=0; if(v.k<.6) requestDraw(); },110); }
  if(k<.5&&k>=.024){ ctx.setLineDash([6/k,6/k]); ctx.lineWidth=1.2/k; ctx.strokeStyle='rgba(74,90,96,.45)'; M.routes.forEach(p=>ctx.stroke(p)); ctx.setLineDash([]); }
  for(const [w,col] of [[60,'#d3dcde'],[30,'#dbe3e4'],[12,'#e4eaeb']]){ ctx.lineWidth=Math.max(w/KM,w/12/k); ctx.strokeStyle=col; ctx.stroke(M.cotes); }
  ctx.fillStyle='#e9e4d6'; ctx.fill(M.cotes,'evenodd');
  ctx.save(); ctx.clip(M.cotes,'evenodd');
  for(const N of M.nations){ ctx.globalAlpha=.2; ctx.fillStyle=N.teinte; ctx.fill(N.zone,'evenodd'); ctx.globalAlpha=.55; ctx.lineWidth=1.2/k; ctx.strokeStyle=N.teinte; ctx.stroke(N.zone); ctx.globalAlpha=1; }
  const Z1=k>=.024, Z2=k>=.035;    // le plus large : territoires et capitales seulement
  if(Z1){ ctx.fillStyle='rgba(176,150,112,.22)'; ctx.fill(M.collines,'evenodd');
  if(M.plateau){ ctx.fillStyle='rgba(176,106,84,.26)'; ctx.fill(M.plateau); }   // pierre rouge de Kharad
  ctx.fillStyle='rgba(140,112,86,.28)'; ctx.fill(M.monts,'evenodd');
  ctx.strokeStyle='#9fb5bb'; [.8,1.3,2].forEach((w,i)=>{ if(i===0&&!Z2) return; ctx.lineWidth=Math.max(w/k,w*1.5/KM); ctx.stroke(M.fl[i]); });
  // routes de terre entre les villes
  ctx.setLineDash([4/k,3/k]); ctx.lineWidth=Math.max(1/k,.05/KM); ctx.strokeStyle='rgba(122,92,62,.55)'; ctx.stroke(M.routesT); ctx.setLineDash([]); }
  if(k>=.6) paintCites(M,k);
  ctx.restore();
  ctx.lineWidth=1.1/k; ctx.strokeStyle=BORDER; ctx.stroke(M.cotes);
  // trajet depuis le Grand Port vers la ville choisie
  if(MONDE_SEL&&MONDE_SEL.traj){ const L=MONDE_SEL.traj.L; ctx.beginPath(); ctx.moveTo(L[0][0],L[0][1]); L.forEach(q=>ctx.lineTo(q[0],q[1]));
    ctx.lineWidth=4/k; ctx.strokeStyle='rgba(251,250,248,.8)'; ctx.stroke(); ctx.setLineDash([7/k,5/k]); ctx.lineWidth=2/k; ctx.strokeStyle=ACC; ctx.stroke(); ctx.setLineDash([]); }
  // montagnes et volcans
  if(!Z1){ ctx.restore(); return; }
  const hz=Math.max(16/KM,5/k);
  ctx.lineWidth=1.1/k; ctx.strokeStyle='rgba(96,86,72,.75)';
  for(let i=0;i<M.crêtes.length;i+=2){ const x=M.crêtes[i], y=M.crêtes[i+1], h=hz*(.8+tuHash(i,7)*.5); ctx.beginPath(); ctx.moveTo(x-h*.8,y+h*.35); ctx.lineTo(x,y-h*.6); ctx.lineTo(x+h*.8,y+h*.35); ctx.stroke(); }
  ctx.strokeStyle='rgba(138,62,40,.85)'; for(const [x,y] of M.volc){ const h=hz*1.2; ctx.beginPath(); ctx.moveTo(x-h,y+h*.45); ctx.lineTo(x-h*.2,y-h*.6); ctx.lineTo(x+h*.2,y-h*.6); ctx.lineTo(x+h,y+h*.45); ctx.stroke(); }
  ctx.restore(); }
/* noms du monde, en espace écran (après les noms de l'île) */
function paintMondeNoms(){ const M=monde(), k=v.k; NAT_HIT=[];
  ctx.save(); ctx.setTransform(DPR,0,0,DPR,0,0); ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineJoin='round';
  const txt=(t,sx,sy,font,col,halo)=>{ ctx.font=font; const w=ctx.measureText(t).width, fs=parseFloat(font.match(/(\d+(\.\d+)?)px/)[1]);
    if(sx<-w||sx>W+w||sy<-30||sy>H+30||!occFree(sx,sy,w/2+2,fs*.6)) return false; occMark(sx,sy,w/2+2,fs*.6);
    ctx.lineWidth=halo; ctx.strokeStyle='rgba(251,250,248,.85)'; ctx.strokeText(t,sx,sy); ctx.fillStyle=col; ctx.fillText(t,sx,sy); return true; };
  const caps=(t,sx,sy,fs,col)=>{ ctx.font=`600 ${fs}px ${DISPLAY}`; const T=t.toUpperCase(), sp=fs*.35; let tw=0; const ws=[...T].map(c=>{ const w=ctx.measureText(c).width; tw+=w+sp; return w; }); tw-=sp;
    if(!occFree(sx,sy,tw/2,fs*.6)) return; occMark(sx,sy,tw/2,fs*.6); let x=sx-tw/2; [...T].forEach((c,i)=>{ ctx.lineWidth=3; ctx.strokeStyle='rgba(251,250,248,.7)'; ctx.strokeText(c,x+ws[i]/2,sy); ctx.fillStyle=col; ctx.fillText(c,x+ws[i]/2,sy); x+=ws[i]+sp; }); };
  paintPhares(M,k);
  if(k>=.6){ nomsCites(M,k,txt); ctx.restore(); return; }
  // l'île et son archipel, quand ils ne sont plus qu'une île
  if(k<KW){ const A=archipel(), sx=M.ox*k+v.x, sy=A.bb[3]*k+v.y+16; ctx.font=`700 ${Math.round(13+k*30)}px ${DISPLAY}`; txt('Les Arcanes',sx,sy,ctx.font,INK,4); }
  if(k<.6){ const R=M.P(0,-372), sx=R[0]*k+v.x, sy=R[1]*k+v.y; txt('Les Voiles',sx,sy,`italic 500 ${Math.round(12+k*8)}px ${SERIF}`,'rgba(86,96,140,.85)',3); }
  if(k<.2&&k>=.024) for(const T of M.noms){ const fs=Math.round(Math.min(26,14+k*90)); caps(T.nom,T.x*k+v.x,T.y*k+v.y,fs,'rgba(58,53,46,.55)'); }
  // mers et détroits
  if(k>=.024) for(const S of M.mers){ if(S.detroit&&k<.045) continue; const fs=Math.round(Math.min(S.detroit?13:20,(S.detroit?10:12)+k*60*S.s));
    txt(S.nom,S.x*k+v.x,S.y*k+v.y,`italic 500 ${fs}px ${SERIF}`,'rgba(70,104,120,.75)',3); }
  // nations d'aujourd'hui (Codex Arcana) : capitales (carré noir), noms, puis villes au zoom ; tout est cliquable
  const capXY=N=>{ const [cx,cy]=N.villes[0]; return [cx*k+v.x,cy*k+v.y]; };
  if(k<KW) for(const N of M.nations){ if(!N.villes.length) continue; const [sx,sy]=capXY(N); ctx.fillStyle=INK; ctx.fillRect(sx-3.5,sy-3.5,7,7); ctx.lineWidth=1.4; ctx.strokeStyle=PARCH; ctx.strokeRect(sx-3.5,sy-3.5,7,7); occMark(sx,sy,6,6); const c=N.cites.find(c=>c.cap); if(c) NAT_HIT.push([sx-7,sy-7,sx+7,sy+7,c]); }
  if(k<KW) for(const N of M.nations){ const fs=Math.round(Math.min(16,12+k*40)), marbre=/Marbre/.test(N.nom);
    for(const dy of marbre?[-18,18]:[0,-18,18,-34,34]){ const sx=N.x*k+v.x, ty=N.y*k+v.y+dy;
      if(txt(N.nom,sx,ty,`600 ${fs}px ${SERIF}`,'#4a3f36',4)){ ctx.font=`600 ${fs}px ${SERIF}`; const w=ctx.measureText(N.nom).width; NAT_HIT.push([sx-w/2-4,ty-fs*.7,sx+w/2+4,ty+fs*.7,N]); break; } } }
  if(k<KW) for(const N of M.nations){ if(!N.villes.length) continue; const [sx,sy]=capXY(N);
    const c=N.cites.find(c=>c.cap); if(N.cap){ ctx.font=`italic 600 11.5px ${SERIF}`; const w=ctx.measureText(N.cap).width; let x=sx+w/2+12; if(!txt(N.cap,x,sy,ctx.font,INK,3.5)){ x=sx-w/2-12; if(!txt(N.cap,x,sy,ctx.font,INK,3.5)) x=null; } if(x!==null&&c) NAT_HIT.push([x-w/2,sy-8,x+w/2,sy+8,c]); } }
  if(k<KW&&k>=.035) for(const c of M.cites){ if(c.cap) continue; const sx=c.x*k+v.x, sy=c.y*k+v.y; if(sx<-60||sy<-20||sx>W+60||sy>H+20) continue;
    ctx.beginPath(); ctx.arc(sx,sy,2.6,0,7); ctx.fillStyle=PARCH; ctx.fill(); ctx.lineWidth=1.3; ctx.strokeStyle=INK; ctx.stroke(); NAT_HIT.push([sx-6,sy-6,sx+6,sy+6,c]);
    if(k>=.055){ ctx.font=`500 11px ${SERIF}`; const w=ctx.measureText(c.nom).width; if(txt(c.nom,sx,sy-10,ctx.font,'#3f372f',3)) NAT_HIT.push([sx-w/2,sy-17,sx+w/2,sy-3,c]); } }
  // merveilles, ruines élythéennes, ruines des Arcanes, bastions scellés
  if(k<KW&&k>=.045) for(const o of [...M.merv,...M.ely,...M.bast,...M.ruinesA]){ const sx=o.x*k+v.x, sy=o.y*k+v.y; if(sx<-80||sy<-20||sx>W+80||sy>H+20) continue;
    const st=GLYPHES[o.type]; st.g(sx,sy); NAT_HIT.push([sx-7,sy-7,sx+7,sy+7,o]);
    if(k>=.06){ const lab=o.type==='ely'?o.nom+' (élythéenne)':o.nom; ctx.font=`italic 500 11px ${SERIF}`; const w=ctx.measureText(lab).width; if(txt(lab,sx,sy+14,ctx.font,st.c,3)) NAT_HIT.push([sx-w/2,sy+7,sx+w/2,sy+21,o]); } }

  // royaumes disparus : noms anciens, plus discrets, au zoom
  if(k>=.045) for(const R of M.royaumes){ const fs=Math.round(Math.min(16,10+k*30)); txt(R.nom,R.x*k+v.x,R.y*k+v.y,`italic 400 ${fs}px ${SERIF}`,'rgba(120,100,85,.7)',3); }
  if(k>=.035){ for(const q of M.selyar){ const sx=q[0]*k+v.x, sy=q[1]*k+v.y; ctx.beginPath(); ctx.arc(sx,sy,2.6,0,7); ctx.fillStyle=INK; ctx.fill(); }
    const s0=M.selyar[2]; txt('cités selyar',s0[0]*k+v.x+44,s0[1]*k+v.y,`italic 400 12px ${SERIF}`,'#5a4f43',3);
    for(const c of M.villes){ const sx=c.x*k+v.x, sy=c.y*k+v.y; if(sx<-80||sy<-30||sx>W+80||sy>H+30) continue;
      if(c.t==='ville'){ ctx.beginPath(); ctx.arc(sx,sy,3.4,0,7); ctx.fillStyle=PARCH; ctx.fill(); ctx.lineWidth=1.6; ctx.strokeStyle=INK; ctx.stroke(); txt(c.nom,sx,sy-11,`600 12px ${SERIF}`,INK,3.5); }
      else if(c.t==='ruine'){ ctx.strokeStyle=ACC; ctx.lineWidth=1.6; for(let j=0;j<4;j++){ const x=sx-6+j*4; ctx.beginPath(); ctx.moveTo(x,sy+4); ctx.lineTo(x,sy-5); ctx.stroke(); } txt(c.nom+' (ruines)',sx,sy-14,`italic 600 12px ${SERIF}`,ACC,3.5); }
      else txt(c.nom,sx,sy,`italic 400 12px ${SERIF}`,'#5a4f43',3); } }
  if(k<KW) cartouche();
  ctx.restore(); }
/* l'île vue de loin : une seule terre, sans maisons ni couleurs */
let COTE_P=null;
function paintIleSimple(){ if(!COTE_P){ COTE_P=new Path2D(); cote().forEach(E=>E.forEach(e=>{ COTE_P.moveTo(e[0],e[1]); COTE_P.lineTo(e[2],e[3]); })); }
  ctx.save(); ctx.setTransform(DPR*v.k,0,0,DPR*v.k,v.x*DPR,v.y*DPR); ctx.lineJoin='round'; ctx.lineCap='round';
  ctx.fillStyle='#e9e4d6'; ctx.fill(allPath); paintIslets(ctx,1/v.k); ctx.fillStyle='#e9e4d6'; ctx.fill(isletPath);
  ctx.lineWidth=1.1/v.k; ctx.strokeStyle=BORDER; ctx.stroke(COTE_P); ctx.restore(); }

let NAT_HIT=[], MONDE_SEL=null, VOILE_T=0;
const MOUV=!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
// on est « dans le monde » au dézoom, ou quand la vue est centrée loin des Arcanes
function enMonde(){ if(v.k<KW) return true; const M=monde(), cx=(W/2-v.x)/v.k, cy=(H/2-v.y)/v.k; return Math.hypot(cx-M.ox,cy-M.oy)*KM>800; }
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
const VT=new Map();
function villeTissu(c){ let T=VT.get(c.nom); if(T) return T;
  const seed=[...c.nom].reduce((h,ch)=>(Math.imul(h,31)+ch.charCodeAt(0))>>>0,7), r=j=>tuHash(seed,j), cx=c.x, cy=c.y;
  const R=(c.cap?(/Marbre/.test(c.nom)?3.6:3.1):1.7)/KM*(.85+.3*r(1)), n=32, O=[];
  for(let i=0;i<n;i++){ const t=i/n*6.283, f=1+.15*Math.sin(t*2+r(2)*6)+.09*Math.sin(t*3+r(3)*6)+.07*(r(10+i)-.5); O.push(cx+Math.cos(t)*R*f, cy+Math.sin(t)*R*f); }
  const m=5+Math.floor(r(4)*4), a0=r(5)*6.283, angs=[]; for(let i=0;i<m;i++) angs.push(a0+(i+.3*r(20+i))/m*6.283); angs.push(angs[0]+6.283);
  const ilots=new Path2D(), jardins=new Path2D(), lots=new Path2D(), dehors=new Path2D(), fond=new Path2D();
  tuPolyPath(fond,O,0);
  const gw=.034/KM, sw=.016/KM, rp=.11*R, rb=.55*R;
  const lotir=(P,th,s,d)=>{ const a=tuArea(P); if(Math.sqrt(a)*KM<.045||d>6){ tuPolyPath(lots,P,0); return; }
    const [A,B]=couper(P,th,s,0); if(!A){ tuPolyPath(lots,P,0); return; } lotir(A,th,(s*31+1)>>>0,d+1); lotir(B,th,(s*31+2)>>>0,d+1); };
  const couper=(P,th,s,g)=>{ let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; const ux=Math.cos(th),uy=Math.sin(th);
    for(let q=0;q<P.length;q+=2){ const pu=P[q]*ux+P[q+1]*uy, pv=-P[q]*uy+P[q+1]*ux; u0=Math.min(u0,pu);u1=Math.max(u1,pu);v0=Math.min(v0,pv);v1=Math.max(v1,pv); }
    const phi=((u1-u0)>=(v1-v0)?th:th+Math.PI/2)+(tuHash(s,3)-.5)*.15, nx=Math.cos(phi), ny=Math.sin(phi);
    let c0=1e9,c1=-1e9; for(let q=0;q<P.length;q+=2){ const z=P[q]*nx+P[q+1]*ny; c0=Math.min(c0,z); c1=Math.max(c1,z); }
    const z=c0+(c1-c0)*(.38+tuHash(s,4)*.24), [A]=tuClip(P,nx,ny,z-g/2,1), [B]=tuClip(P,nx,ny,z+g/2,-1);
    return A.length<6||B.length<6?[null,null]:[A,B]; };
  const decouper=(P,th,s,d,lim)=>{ const a=tuArea(P), size=Math.sqrt(a)*KM;
    if(size<lim||d>14){ if(size<.03) return; const [qx,qy]=tuCentroid(P), dr=Math.hypot(qx-cx,qy-cy)/R;
      if(tuHash(s,1)<.04+.18*Math.max(0,dr-.7)) tuPolyPath(jardins,P,0); else { tuPolyPath(ilots,P,0); lotir(P,th,(s*7+5)>>>0,0); } return; }
    const [A,B]=couper(P,th,s,d<2?sw*1.5:sw); if(!A){ tuPolyPath(ilots,P,0); return; }
    decouper(A,th+(tuHash(s,5)-.5)*.2,(s*31+1)>>>0,d+1,lim); decouper(B,th+(tuHash(s,6)-.5)*.2,(s*31+2)>>>0,d+1,lim); };
  for(let i=0;i<m;i++){ const a=angs[i], b=angs[i+1], bis=(a+b)/2, bx=Math.cos(bis), by=Math.sin(bis);
    const na=[-Math.sin(a),Math.cos(a)], nb=[-Math.sin(b),Math.cos(b)];
    let [W1]=tuClip(O,na[0],na[1],na[0]*cx+na[1]*cy+gw/2,-1); if(W1.length<6) continue;
    [W1]=tuClip(W1,nb[0],nb[1],nb[0]*cx+nb[1]*cy-gw/2,1); if(W1.length<6) continue;
    [W1]=tuClip(W1,bx,by,bx*cx+by*cy+rp,-1); if(W1.length<6) continue;
    const [inn]=tuClip(W1,bx,by,bx*cx+by*cy+rb-gw/2,1), [out]=tuClip(W1,bx,by,bx*cx+by*cy+rb+gw/2,-1);
    if(inn.length>=6) decouper(inn,bis+Math.PI/2,(seed*13+i*2)>>>0,0,.15);
    if(out.length>=6) decouper(out,bis,(seed*13+i*2+1)>>>0,0,.21);
    const ex=cx+Math.cos(a)*R*1.05, ey=cy+Math.sin(a)*R*1.05; dehors.moveTo(ex,ey); dehors.lineTo(cx+Math.cos(a)*R*1.7,cy+Math.sin(a)*R*1.7); }
  // enceinte : capitales et une ville sur trois
  let mur=null; if(c.cap||r(6)<.35){ mur=[]; for(let q=0;q<O.length;q+=2) mur.push(cx+(O[q]-cx)*1.03, cy+(O[q+1]-cy)*1.03); }
  const th=a0+Math.PI/m, ph=.45*rp;
  T={R,ilots,jardins,lots,dehors,fond,mur,place:[cx,cy,rp*.9],palais:tuRect(cx+Math.cos(th)*rp*.15,cy+Math.sin(th)*rp*.15,ph,ph*.7,th),bb:[cx-R*1.7,cy-R*1.7,cx+R*1.7,cy+R*1.7],
    marbre:/Marbre/.test(c.nom)};
  VT.set(c.nom,T); return T; }
function paintCites(M,k){ const vx0=-v.x/k, vy0=-v.y/k, vx1=(W-v.x)/k, vy1=(H-v.y)/k, a=Math.min(1,(k-.6)/.6);
  for(const c of M.cites){ const R=(c.cap?3.6:2)/KM*1.8; if(c.x+R<vx0||c.x-R>vx1||c.y+R<vy0||c.y-R>vy1) continue;
    const T=villeTissu(c); ctx.globalAlpha=a;
    ctx.lineWidth=Math.max(.6/k,.012/KM); ctx.strokeStyle='rgba(122,92,62,.5)'; ctx.stroke(T.dehors);
    ctx.fillStyle='#e7e0cf'; ctx.fill(T.fond);
    ctx.fillStyle=T.marbre?'#eae5db':'#dccfb6'; ctx.fill(T.ilots); ctx.fillStyle='#cbd3b0'; ctx.fill(T.jardins);
    ctx.lineWidth=.6/k; ctx.strokeStyle=T.marbre?'#bdb5a6':'#b5a383'; ctx.stroke(T.ilots);
    if(k>=16){ ctx.globalAlpha=a*Math.min(1,(k-16)/10); ctx.lineWidth=.45/k; ctx.strokeStyle='rgba(120,98,72,.45)'; ctx.stroke(T.lots); ctx.globalAlpha=a; }
    const [px,py,pr]=T.place; ctx.beginPath(); ctx.arc(px,py,pr,0,7); ctx.fillStyle='#ece6d8'; ctx.fill();
    ctx.beginPath(); tuPolyPath(ctx,T.palais,0); ctx.fillStyle=T.marbre?'#d6cfc2':'#8c7a63'; ctx.fill();
    if(T.mur){ ctx.beginPath(); tuPolyPath(ctx,T.mur,0); ctx.lineWidth=Math.max(1.6/k,.03/KM); ctx.strokeStyle='#6c5a48'; ctx.stroke();
      const s=Math.max(2.2/k,.05/KM); ctx.fillStyle='#6c5a48'; for(let q=0;q<T.mur.length;q+=4) ctx.fillRect(T.mur[q]-s/2,T.mur[q+1]-s/2,s,s); }
    ctx.globalAlpha=1; } }
// noms des villes étrangères au zoom (espace écran), cliquables
function nomsCites(M,k,txt){ for(const c of M.cites){ const T=VT.get(c.nom), R=T?T.R:(c.cap?3.1:1.7)/KM, sx=c.x*k+v.x, sy=c.y*k+v.y, rr=R*k*1.1;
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
  return out; }
function mondeAller(o){ const kk=o.type==='nation'?.05:o.type==='ville'?(o.cap?.9:1.3):o.type==='mer'?.035:.08;
  const x=o.type==='nation'&&o.cites.length?o.cites.find(c=>c.cap)||o:o; tuVoir(x.x,x.y,kk);
  if(o.type!=='mer') showNation(o); }
