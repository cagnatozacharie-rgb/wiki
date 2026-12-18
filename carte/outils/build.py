# Construit la carte avec le tissu urbain : version du site (dossier carte/) et maquette (une page autonome).
# usage : python3 build.py <carte/index.html d'origine> <tissu.js> <geo v2 json> <etat.json> <sortie site index.html> <sortie maquette>
import sys, json, os, hashlib
src, tissu, geo2, etat, out_site, out_maq = sys.argv[1:7]
out_data = sys.argv[7] if len(sys.argv) > 7 else os.path.join(os.path.dirname(os.path.abspath(out_site)), "site-data")
s = open(src).read()
# les données du monde : dans la maquette, dans la page ; sur le site, deux fichiers à part (chargés au premier dézoom)
DONNEES = "/*@DONNEES_MONDE@*/"
tu = open(tissu).read() + "\n" + DONNEES + "\n" + open("monde.js").read()

def rep(a, b, n=1):
    global s
    assert s.count(a) >= 1, 'introuvable : ' + a[:80]
    s = s.replace(a, b, n)

DECODE = r"""
/* geo.json v2 : chaque frontière n'est stockée qu'une fois (arcs partagés), coordonnées entières au 1/q px, en écarts */
function decodeGeo(g){
  if(!g.av) return g;
  const q=g.q, arcs=[]; let x=0,y=0,o=0;
  for(const n of g.al){ const a=new Array(n*2); for(let i=0;i<n;i++){ x+=g.av[o++]; y+=g.av[o++]; a[2*i]=x/q; a[2*i+1]=y/q; } arcs.push(a); }
  const un=d=>{ const r=[]; let x=0,y=0; for(let i=0;i<d.length;i+=2){ x+=d[i]; y+=d[i+1]; r.push(x/q,y/q); } return r; };
  const C=un(g.c), own=new Map();
  const cells=g.cells.map((refs,ci)=>{ const p=[]; for(const rf of refs){ const id=rf>=0?rf:~rf, a=arcs[id], n=a.length/2;
      (own.get(id)||own.set(id,[]).get(id)).push(ci);
      for(let t=0;t<n-1;t++){ const i=rf>=0?t:n-1-t; p.push(a[2*i],a[2*i+1]); } }
    p.push(p[0],p[1]); return {c:[C[2*ci],C[2*ci+1]],p}; });
  const adj=cells.map(()=>new Set());
  for(const l of own.values()) if(l.length===2&&l[0]!==l[1]){ adj[l[0]].add(l[1]); adj[l[1]].add(l[0]); }
  for(const [a,b] of g.adjMoins||[]){ adj[a].delete(b); adj[b].delete(a); }
  for(const [a,b] of g.adjPlus||[]){ adj[a].add(b); adj[b].add(a); }
  return {W:g.W,H:g.H,kmpx:g.kmpx,cells,adj:adj.map(x=>[...x].sort((a,b)=>a-b)),islets:g.islets.map(un)};
}
"""

# 1. chargement : décode le nouveau format
rep("const [geo,etat]=await Promise.all(", "let [geo,etat]=await Promise.all(")
rep("D={...geo,...etat,", "geo=decodeGeo(geo); D={...geo,...etat,")
rep("const SERIF=", DECODE + "\nconst SERIF=")

# 2. tissu urbain, avant l'état
rep("/* ---------- état ---------- */", tu + "\n/* ---------- état ---------- */")

# 3. dessin : au-delà du zoom KV, tuiles mémorisées (le vieux calque d'une pièce reste pour l'export)
rep("""  } else {
    const inside=vc&&""", """  } else if(!exporting){ drawTiles(); } else {
    const inside=vc&&""")
rep("paintRelief(c,1/v.k); if(showRoads) paintRoads(c,1/v.k,true);\n  vc=",
    "paintRelief(c,1/v.k); const od=paintDetail(c,[x0,y0,x0+cw/v.k,y0+ch/v.k],v.k); if(showRoads&&!paintAvenues(c,v.k)) paintRoads(c,1/v.k,true); od.after(c);\n  vc=")
rep("function invalidate(){ landBmp=null; vc=null; }",
    "function invalidate(){ landBmp=null; vc=null; TILES.clear(); TUcache.clear(); ROADINFO=null; ROADPOLY=null; TUIDX=null; TUIDX_I=0; QUAIS.clear(); }")
rep("cv.width=Math.round(W*DPR);", "TILES.clear(); cv.width=Math.round(W*DPR);")

# 4. survol : au zoom du tissu, on cerne la maison sans repeindre par-dessus le détail
rep("ctx.lineWidth=w/v.k; ctx.strokeStyle=col; ctx.stroke(g.path); ctx.fillStyle=colorOf(g); ctx.fill(g.path);",
    "ctx.lineWidth=w/v.k; ctx.strokeStyle=col; ctx.stroke(g.path); if(v.k>=TU.KD){ ctx.restore(); return; } ctx.fillStyle=colorOf(g); ctx.fill(g.path);")
rep("if(mode==='maison'&&focus&&houses.has(focus)){", "if(mode==='maison'&&focus&&houses.has(focus)&&v.k<TU.KD){")

# 5. étiquettes du tissu, après les lieux
rep("  // 3. capitales hiérarchisées", "  drawPoi(); drawFlash();\n  // 3. capitales hiérarchisées")

# 6. zoom plus profond
s = s.replace("Math.min(14,k2)", "Math.min(120,k2)").replace("Math.min(14,v.k*Math.exp", "Math.min(120,v.k*Math.exp")

# 7. distance : points exacts (un îlot, pas le centre de la cellule), rues comptées à l'entrée et à la sortie
rep("let dPts=[], dPath=null;", "let dPts=[], dPath=null, distTarget=null, dLegs=[];")
old_click = s[s.index("function distClick(ci){"):s.index("function setDist(on)")]
new_click = r"""function distLeg(A,B){
  if(v.k>=TU.KD){ const T=tuTrajet(A,B); if(T) return {km:T.km,rk:T.rk,poly:T.pts,path:[]}; }
  const path=route(A.ci,B.ci); let km=0,rk=0;
  for(let i=1;i<path.length;i++){ const a=cells[path[i-1]],b=cells[path[i]],l=Math.hypot(a.cx-b.cx,a.cy-b.cy)*KM; km+=l; if(roadSet.has(rkey(path[i-1],path[i]))) rk+=l; }
  // départ et arrivée par les rues du quartier (un coude dans la trame)
  const leg=(ci,x1,y1,x2,y2)=>tuChemin(ci,x1,y1,x2,y2)||tuCoude(ci,x1,y1,x2,y2);
  if(A.ci===B.ci){ const c=leg(A.ci,A.x,A.y,B.x,B.y); return {km:c.len*KM,rk:0,path:[],legs:[c.pts]}; }
  const ca=cells[A.ci], cb=cells[B.ci], la=leg(A.ci,A.x,A.y,ca.cx,ca.cy), lb=leg(B.ci,cb.cx,cb.cy,B.x,B.y);
  return {km:km+(la.len+lb.len)*KM,rk,path,legs:[la.pts,lb.pts]};
}
/* itinéraire à étapes : chaque clic ajoute une étape ; Échap ou le bouton Distance terminent */
function distClick(ci,x,y){
  if(ci<0) return; if(dPts.length>=12){ dPts=[]; }
  if(x===undefined){ x=cells[ci].cx; y=cells[ci].cy; }
  dPts.push({ci,x,y});
  if(distTarget&&dPts.length===1){ dPts.push(distTarget); distTarget=null; }
  distCalc();
}
function distCalc(){
  dPath=null; dLegs=[];
  if(dPts.length<2){ $('#dist').innerHTML='<small>Cliquez sur le point d’arrivée</small>'; requestDraw(); return; }
  dPath=[]; let km=0, rk=0;
  for(let i=1;i<dPts.length;i++){ const L=distLeg(dPts[i-1],dPts[i]); km+=L.km; rk+=L.rk; if(L.poly) dLegs.push(L.poly); if(L.legs) dLegs.push(...L.legs); if(L.path.length>1){ if(dPath.length) dLegs.push((v.k>=TU.KD?roadPts(dPath):dPath.map(c=>[cells[c].cx,cells[c].cy]))), dPath=[]; dPath=L.path; } }
  const off=km-rk, hp=rk/5+off/3, hc=rk/12+off/6, n=dPts.length;
  const noms=[...new Set(dPts.map(q=>nameOf(cells[q.ci].o)))].slice(0,4).join(' → ');
  $('#dist').innerHTML=`<b>${km<1?Math.round(km*1000)+' m':km.toFixed(1)+' km'}</b><small>à pied ${dur(hp)} · à cheval ${dur(hc)} (journées de 8 h)</small><small>dont ${rk.toFixed(1)} km par les ${v.k>=TU.KD?'avenues':'routes'} · ${esc(noms)}</small><small>${n>2?(n-2)+' étape'+(n>3?'s':'')+' · ':''}cliquez pour ajouter une étape</small>`;
  tuBoutonLien(); requestDraw();
}
"""
s = s.replace(old_click, new_click)
rep("dPts=[];dPath=null; $('#dist').innerHTML='<small>Cliquez sur le point de départ</small>'; } else { dPts=[];dPath=null; }",
    "dPts=[];dPath=null; $('#dist').innerHTML='<small>Cliquez sur le point de départ</small>'; } else { dPts=[];dPath=null; distTarget=null; }")
rep("const pts=dPath.map(i=>[cells[i].cx,cells[i].cy]); const p=new Path2D(); smooth(p,pts);",
    "const same=dPath.length<2, pts=same?[]:(v.k>=TU.KD?roadPts(dPath):dPath.map(i=>[cells[i].cx,cells[i].cy])); const p=new Path2D(); if(v.k>=TU.KD&&pts.length){ p.moveTo(pts[0][0],pts[0][1]); for(const q of pts.slice(1)) p.lineTo(q[0],q[1]); } else smooth(p,pts); for(const L of dLegs){ p.moveTo(L[0][0],L[0][1]); for(const q of L.slice(1)) p.lineTo(q[0],q[1]); }")
rep("for(const i of dPts){ const sx=cells[i].cx*v.k+v.x, sy=cells[i].cy*v.k+v.y;",
    "for(const q of dPts){ const sx=q.x*v.k+v.x, sy=q.y*v.k+v.y;")
rep("if(tool==='dist'){ distClick(ci); return; }", "if(tool==='dist'){ distClick(ci,wx,wy); return; }")

# 8. clic sur un îlot au zoom du tissu
rep("  if(ci>=0) showGroup(cells[ci].o);\n});", "  if(ci>=0&&v.k>=TU.KD&&showIlot(ci,wx,wy)) return;\n  if(ci>=0) showGroup(cells[ci].o);\n});")

# 9. recherche : aussi les rues, avenues, forums, palais et ports (index construit à la première frappe)
rep("  return out;\n}\nq.addEventListener('input'", "  if(norm(q.value.trim()).length>=3) out.push(...tuIndex());\n  return out;\n}\nq.addEventListener('input'")
rep("const r=allItems().filter(x=>norm(x.nom).includes(t)||norm(x.sub).includes(t)).slice(0,14);",
    "const r=allItems().filter(x=>x.k==='t'?x._n.includes(t):(norm(x.nom).includes(t)||norm(x.sub).includes(t))).slice(0,14);")
rep("function go(x){\n", "function go(x){\n  if(x.k==='t'){ tuAller(x); return; }\n")
rep("if(x.k==='p'){ const p=x.p; fit([p.x-40,p.y-40,p.x+40,p.y+40],10,true); return; }", "if(x.k==='p'){ const p=x.p; tuVoir(p.x,p.y,Math.max(v.k,30)); return; }")

# 10. pion et pins à l'échelle de la rue
rep("if(tool==='pion'){ pion={x:wx,y:wy};", "if(tool==='pion'){ pion=tuPose(wx,wy);")
rep("const z=pins.find(a=>a.id===id); fit([z.x-40,z.y-40,z.x+40,z.y+40],10,true); });", "const z=pins.find(a=>a.id===id); tuVoir(z.x,z.y,Math.max(v.k,30)); });")
rep("${esc(x.title)}<span class=\"x\"", "${esc(x.title)}<small style=\"display:block;color:var(--mute)\">${esc(tuAdresse(x.x,x.y))}</small><span class=\"x\"")
rep("`<dl><dt>Sur le territoire de</dt>", "`<dl><dt>Adresse</dt><dd>${esc(tuAdresse(pion.x,pion.y)||'—')}</dd><dt>Sur le territoire de</dt>")
rep("$('#tGroup').onclick=()=>{ if(!pion) return; showAround(); const r=12/KM; fit([pion.x-r,pion.y-r,pion.x+r,pion.y+r],0,true); };",
    "$('#tGroup').onclick=()=>{ if(!pion) return; showAround(); if(v.k>=TU.KD) tuVoir(pion.x,pion.y,v.k); else { const r=12/KM; fit([pion.x-r,pion.y-r,pion.x+r,pion.y+r],0,true); } };")

rep("function openSide(title,tags,body){\n", "function openSide(title,tags,body){\n  tuSel=null;\n")
# 11. liens partageables : #ilot=x,y et #trajet=x1,y1,x2,y2
rep("if (h) setTimeout(() => centrer(h), 600);", "if (h) setTimeout(() => { if (!ouvrirLien(h)) centrer(h); }, 600);")

# 12. calque et légende des métiers
rep('<button class="btn" id="tRoads">Routes</button>', '<button class="btn" id="tRoads">Routes</button>\n  <button class="btn on" id="tMet" title="Quartiers par métier, visibles au zoom">Métiers</button>')
rep("  $('#legend').innerHTML=h;\n}", "  try{ if(showMetiers) h+=`<h4 style=\"margin-top:10px\">Quartiers, au zoom</h4><div style=\"display:flex;flex-wrap:wrap;gap:2px 10px\">`+Object.entries(METIERS).filter(([k])=>k!=='ruines').map(([k,m])=>`<div class=\"row\"><span class=\"sw\" style=\"background:${k==='vergers'?'#c9d4b4':m.col.replace('A','.55')}\"></span>${m.mot}</div>`).join('')+`<div class=\"row\"><span class=\"sw\" style=\"background:rgba(190,180,160,.5);border:1px dashed #5f564a\"></span>Ruines</div></div>`; }catch(e){}\n  $('#legend').innerHTML=h;\n}")
rep("tog('#tNames',on=>showNames=on);", "tog('#tNames',on=>showNames=on); tog('#tMet',on=>{ showMetiers=on; legend(); });")

# 13. population estimée dans la fiche d'une maison
rep("<dl><dt>Dirigeant</dt>", "<dl><dt>Population</dt><dd>≈ ${nbFr(tuPopMaison(key))} habitants <small style=\"color:var(--mute)\">(estimation)</small></dd><dt>Dirigeant</dt>")

# 14. lien du Registre pour un lieu nommé de la carte (forum, temple, port…)
rep("    const a = e.target.closest('.reg-lien'); if (!a) return; e.preventDefault();", "    const a = e.target.closest('.reg-lien'); if (!a) return; e.preventDefault();\n    if (a.dataset.nom) { versRegistre(a.dataset.nom, ''); return; }")

# 15. inventaire du quartier dans la fiche d'une maison ; lieux utiles autour du groupe
rep("<h3>Blason</h3>", "<h3>Dans le quartier</h3><div class=\"near\" id=\"tuInv\"><span style=\"color:var(--mute)\">Recensement…</span></div><h3>Blason</h3>")
rep("${REG}`);\n  } else if(g.t==='inst'){", "${REG}`); tuInventaire(key);\n  } else if(g.t==='inst'){")
rep("<h3>Institutions proches</h3>", "<h3>Lieux utiles</h3><div class=\"near\" id=\"tuUtiles\"><span style=\"color:var(--mute)\">Calcul des trajets…</span></div><h3>Institutions proches</h3>")
rep("  selected=null; requestDraw();\n}\n$('#tGroup')", "  selected=null; requestDraw(); tuAutour();\n}\n$('#tGroup')")

# 16. l'archipel nourricier autour de l'île, visible en dézoomant
rep("  // survol, sélection (une seule maison à la fois)", "  paintArchipel();\n  // survol, sélection (une seule maison à la fois)")
rep("resize(); fit(bounds,40,false); kmin=v.k*.7;", "resize(); fit(bounds,40,false); { const bb=mondeBB(), kw=Math.min(W/(bb[2]-bb[0]),H/(bb[3]-bb[1])); kmin=Math.min(v.k*.7,kw*.95); }")

# 17. le monde au-delà des Voiles : continents au dézoom ; l'île n'est plus qu'une île
rep("  paintArchipel();\n  // survol", "  paintMonde(); paintArchipel();\n  // survol")
rep("  for(const l of lieuOrder){\n", "  for(const l of lieuOrder){ if(v.k<KW) break;\n")
rep("  if(showNames&&v.k<1.9){", "  if(showNames&&v.k<1.9&&v.k>=KW){")
rep("  // 5. distance, pins, pion", "  paintMondeNoms();\n  // 5. distance, pins, pion")
rep("const opts=[1,2,5,10,20,50,100];", "const opts=[1,2,5,10,20,50,100,200,500,1000];")

# 18. dézoom (échelle de 100 km et au-delà) : plus de sélection, l'île et son archipel ne s'appellent plus que « Les Arcanes »
rep("  const [wx,wy]=toWorld(e.clientX,e.clientY); const ci=cellAt(wx,wy); const nh=ci>=0?cells[ci].o:null; const lk=lieuAt(e.clientX,e.clientY);", "  const [wx,wy]=toWorld(e.clientX,e.clientY); const ci=v.k<KW?-1:cellAt(wx,wy); const nh=ci>=0?cells[ci].o:null; const lk=v.k<KW?null:lieuAt(e.clientX,e.clientY);")
rep("  const ci=cellAt(wx,wy);\n  if(tool==='dist')", "  const ci=v.k<KW?-1:cellAt(wx,wy);\n  if(tool==='dist')")
rep("  const lk=lieuAt(e.clientX,e.clientY); if(lk){ showLieu(lk); return; }", "  const lk=v.k<KW?null:lieuAt(e.clientX,e.clientY); if(lk){ showLieu(lk); return; }")
rep("const realmView=showNames&&mode==='maison'&&v.k<1.6;", "const realmView=showNames&&mode==='maison'&&v.k<1.6&&v.k>=KW;")
rep("  if(showNames&&!realmView){", "  if(showNames&&!realmView&&v.k>=KW){")

# 19. vue lointaine : l'île simplifiée (une terre, sans maisons ni couleurs), filtres et légende cachés
rep("  if(v.k<KV){\n    if(!landBmp) buildLand();", "  document.body.classList.toggle('monde',enMonde());\n  if(v.k<KW){ paintIleSimple(); }\n  else if(v.k<KV){\n    if(!landBmp) buildLand();")
rep("const focus=(hover&&groups.has(hover))?hover:(selected&&groups.has(selected)?selected:null);", "const focus=v.k<KW?null:(hover&&groups.has(hover))?hover:(selected&&groups.has(selected)?selected:null);")
rep("    if(selected&&groups.has(selected)) emph(groups.get(selected),ACC,5);", "    if(selected&&groups.has(selected)&&v.k>=KW) emph(groups.get(selected),ACC,5);")
rep("</style>", "body.monde .group,body.monde #tNames,body.monde #tCells,body.monde #tCaps,body.monde #tRoads,body.monde #tMet,body.monde #legend{display:none}\n</style>")

# 20. nations du Codex Arcana : clic sur leur nom en vue lointaine
rep("  cv.className=(tool==='cells'||tool==='dist'||tool==='border')?'paint':(nh||lk?'pointer':'');", "  const na=nationAt(e.clientX,e.clientY); cv.className=(tool==='cells'||tool==='dist'||tool==='border')?'paint':(nh||lk||na?'pointer':'');")
rep("  const lk=v.k<KW?null:lieuAt(e.clientX,e.clientY); if(lk){ showLieu(lk); return; }", "  const na=nationAt(e.clientX,e.clientY); if(na){ showNation(na); return; }\n  const lk=v.k<KW?null:lieuAt(e.clientX,e.clientY); if(lk){ showLieu(lk); return; }")

# 22. le mode MJ redessine (il voit à travers la terra incognita)
rep("renderPins(); if(!mjOn){", "renderPins(); requestDraw(); if(!mjOn){")

# 21. recherche étendue au monde ; fiches du monde
rep("  if(norm(q.value.trim()).length>=3) out.push(...tuIndex());\n  return out;", "  if(norm(q.value.trim()).length>=3) out.push(...tuIndex());\n  out.push(...mondeItems());\n  return out;")
rep("function go(x){\n  if(x.k==='t'){ tuAller(x); return; }", "function go(x){\n  if(x.k==='w'){ mondeAller(x.o); return; }\n  if(x.k==='t'){ tuAller(x); return; }")

# 23. légendes repliables (île et monde) ; légende des biomes en vue du monde
rep("function legend(){\n  const m=MODES[mode]; let h=`<h4>${m.label}</h4>`;", "function legend(){\n  const m=MODES[mode]; let h=`<h4 class=\"pli\" title=\"Replier ou déplier\">${m.label}<span class=\"pli-i\"></span></h4><div class=\"pli-c\">`;")
rep("  $('#legend').innerHTML=h;\n}", "  h+='</div>'; $('#legend').innerHTML=h; pliRestaurer($('#legend'));\n}")
rep("<div id=\"legend\" class=\"panel\"></div>", "<div id=\"legend\" class=\"panel\"></div>\n<div id=\"legMonde\" class=\"panel\"></div>")
rep("</style>", "#legend h4.pli,#legMonde h4.pli{cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;user-select:none}\n.pli-i::after{content:'\\2212';font-family:Georgia,serif;font-size:15px;color:var(--mute)}\n.ferme .pli-i::after{content:'+'}\n.ferme .pli-c{display:none}\n#legend.ferme,#legMonde.ferme{min-width:0}\n#legend.ferme h4,#legMonde.ferme h4{margin:0}\n#legMonde{display:none;right:12px;bottom:56px;padding:10px 14px;font-size:13px;max-width:250px}\nbody.monde #legMonde{display:block}\n#legMonde .row{display:flex;align-items:center;gap:8px;padding:1px 0}\n#legMonde .sw{width:16px;height:12px;border-radius:3px;border:1px solid rgba(58,53,46,.25);flex:none}\n#legMonde img{width:20px;height:20px;flex:none;margin:-3px 0}\n#legMonde h4{margin:0 0 6px;font-family:Cinzel,serif;font-size:12px;letter-spacing:.1em;color:var(--mute);font-weight:500;text-transform:uppercase}\n</style>")

# 24. MJ en vue du monde : pinceau de la terra incognita, découvertes ; distance sur les continents
rep("<div id=\"legMonde\" class=\"panel\"></div>", "<div id=\"legMonde\" class=\"panel\"></div>\n<div id=\"mjMonde\" class=\"panel\"><span class=\"info\">Terra incognita</span><button class=\"btn sm\" id=\"vLever\">Lever le voile</button><button class=\"btn sm\" id=\"vPoser\">Poser le voile</button><label class=\"info\" style=\"display:flex;align-items:center;gap:6px\">Pinceau <input type=\"range\" id=\"vTaille\" min=\"50\" max=\"1500\" step=\"50\" value=\"400\"> <span id=\"vTailleV\">400 km</span></label><button class=\"btn sm\" id=\"vAnnul\" title=\"Annuler le dernier trait\">↶ Annuler</button><div class=\"sep\"></div><button class=\"btn sm\" id=\"vExport\">Exporter les découvertes</button><span class=\"info\" id=\"vInfo\"></span></div>")
rep("</style>", "#mjMonde{left:50%;transform:translateX(-50%);bottom:24px;padding:10px 14px;display:none;gap:8px;align-items:center;flex-wrap:wrap;max-width:min(940px,calc(100% - 560px))}\n#mjMonde .sep{width:1px;align-self:stretch;background:var(--line)}\n#mjMonde .info{color:var(--mute);font-size:13px}\nbody.monde.mj #mjMonde{display:flex}\nbody.monde #mj{display:none!important}\n</style>")
rep("$('#tMJ').classList.toggle('on',mjOn);", "$('#tMJ').classList.toggle('on',mjOn); document.body.classList.toggle('mj',mjOn); if(!mjOn&&VOILE_OUTIL) voileOutil(VOILE_OUTIL);")
rep("  if(tool==='dist'){ distClick(ci,wx,wy); return; }", "  if(tool==='dist'&&enMonde()){ mondeDistClic(wx,wy); return; }\n  if(tool==='dist'){ distClick(ci,wx,wy); return; }")
rep("  if(tool==='dist'&&t!=='dist'){ $('#tDist').classList.remove('on'); $('#dist').classList.remove('on'); dPts=[];dPath=null; }", "  if(tool==='dist'&&t!=='dist'){ $('#tDist').classList.remove('on'); $('#dist').classList.remove('on'); dPts=[];dPath=null; MDIST=null; }")

# 25. mode MJ : le même que celui du Registre (même mot de passe, même témoin arc_mj, même session) ;
#     le bouton est caché aux joueurs ; ?mj (hors Registre) le montre pour saisir le mot de passe
rep("</head>", "<script src=\"../config.js\"></script>\n</head>")
rep("$('#tMJ').onclick=()=>{ mjOn=!mjOn;", """/* mode MJ : celui du Registre. Ce n'est qu'un rideau, comme au Registre : les données partent dans la page. */
const MJ_CONF=window.REGISTRE_CONFIG||null, MJ_CADRE=window.parent!==window, MJ_DEMANDE=/[?&]mj\\b/.test(location.search);
function mjDroit(){ let s=false; try{ s=sessionStorage.getItem('reg_mj')==='1'; }catch(e){} const c=/(?:^|; )arc_mj=1(?:;|$)/.test(document.cookie);
  return MJ_CADRE?MJ_DEMANDE&&(s||c):(s||c); }
async function mjOuvrir(){ if(mjDroit()||!MJ_CONF) return true;
  const E=String(MJ_CONF.empreinteMj||'').toLowerCase(), ok=()=>{ try{ sessionStorage.setItem('reg_mj','1'); }catch(e){}
    document.cookie='arc_mj=1; path=/; samesite=lax'+(/(^|\\.)table-arcanes\\.party$/.test(location.hostname)?'; domain=.table-arcanes.party':'')+(location.protocol==='https:'?'; secure':''); return true; };
  if(!E) return ok();
  const mdp=window.prompt('Mot de passe du MJ (le même que pour le Registre) :'); if(!mdp) return false;
  const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(mdp)), h=[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(h===E) return ok();
  const t=$('#tMJ'); t.textContent='Mot de passe incorrect'; setTimeout(()=>{ t.textContent='Mode MJ'; },2500); return false; }
if(MJ_CONF&&!mjDroit()&&!(MJ_DEMANDE&&!MJ_CADRE)) $('#tMJ').style.display='none';
$('#tMJ').onclick=async()=>{ if(!mjOn&&!(await mjOuvrir())) return; mjOn=!mjOn;""")

# 26. optimisation : fond mis en cache (vue arrêtée, à l'échelle exacte, avec une marge), recopié en glissant ;
#     en zoomant, peint directement (moitié moins de pixels sur écran haute densité) et sans les noms
rep("let rq=0; function requestDraw(){ if(!rq) rq=requestAnimationFrame(()=>{rq=0;draw();}); }",
"""let rq=0, FV=0; function requestVue(){ if(!rq) rq=requestAnimationFrame(()=>{rq=0;draw();}); }
function requestDraw(){ FV++; requestVue(); }   // quelque chose a changé : le fond mis en cache est à refaire ; requestVue : seule la vue (glisser, zoom, survol)
/* ---------- fond mis en cache ----------
   La mer, la terre (tuiles), le monde et l'archipel sont peints une fois pour une vue arrêtée, avec une marge, dans une image
   à l'échelle exacte ; en glissant on ne fait que la recopier, sans l'étirer. En zoomant (ou tant que des tuiles arrivent),
   on peint directement, et le cache est refait à l'arrêt. Sur écran haute densité, le zoom est peint à moitié moins de pixels. */
const FMARGE=160;
let FOND=null, FZK=0, FZT=-1e9, FVV=-1, FVT=-1e9, FAG=false, FMANQUE=false, FTIMER=0, FRED=null, FZOOM=false;
function fondPlus(ms){ clearTimeout(FTIMER); FTIMER=setTimeout(requestVue,ms); }
function fondReduit(){ const s={ctx,DPR}; if(!FRED||FRED.width!==W||FRED.height!==H) FRED=mk(W,H);
  ctx=FRED.getContext('2d'); DPR=1; try{ peindreFond(); } finally{ ctx=s.ctx; DPR=s.DPR; }
  ctx.setTransform(1,0,0,1,0,0); ctx.imageSmoothingQuality='low'; ctx.drawImage(FRED,0,0,W*DPR,H*DPR); }
function fondConstruire(){ const m=FMARGE, w=W+2*m, h=H+2*m;
  if(!FOND||FOND.cv.width!==Math.round(w*DPR)||FOND.cv.height!==Math.round(h*DPR)) FOND={cv:mk(Math.round(w*DPR),Math.round(h*DPR))};
  const s={ctx,v,W,H}; ctx=FOND.cv.getContext('2d'); W=w; H=h; v={k:s.v.k,x:s.v.x+m,y:s.v.y+m};
  try{ peindreFond(); } finally{ ctx=s.ctx; v=s.v; W=s.W; H=s.H; }
  Object.assign(FOND,{sig:FV+'|'+mjOn,k:v.k,x:v.x,y:v.y,dpr:DPR}); }
function fondDessiner(){ const now=performance.now();
  if(v.k!==FZK){ FZK=v.k; FZT=now; }
  if(FV!==FVV){ FAG=now-FVT<150; FVV=FV; FVT=now; } else if(now-FVT>=150) FAG=false;
  FZOOM=now-FZT<150;
  if(exporting||VOILE_TRAIT){ peindreFond(); return; }
  if(FZOOM){ if(DPR>1.01) fondReduit(); else peindreFond(); fondPlus(170); return; }
  if(FMANQUE||FAG){ FMANQUE=false; peindreFond(); fondPlus(170); return; }
  const m=FMARGE, ok=FOND&&FOND.sig===FV+'|'+mjOn&&FOND.k===v.k&&FOND.dpr===DPR&&Math.abs(v.x-FOND.x)<=m&&Math.abs(v.y-FOND.y)<=m;
  if(!ok) fondConstruire();
  ctx.setTransform(1,0,0,1,0,0); ctx.drawImage(FOND.cv,Math.round((v.x-FOND.x-m)*DPR),Math.round((v.y-FOND.y-m)*DPR)); }""")
rep("""function draw(){
  if(!W) return; const t0=performance.now();
  if(!seaBmp) buildSea();
  ctx.setTransform(DPR,0,0,DPR,0,0); ctx.fillStyle=SEA; ctx.fillRect(0,0,W,H);""",
"""function draw(){
  if(!W) return; const t0=performance.now(); budgetNeuf();
  if(!seaBmp) buildSea();
  document.body.classList.toggle('monde',enMonde());
  fondDessiner(); voilesPlacer();
  if(BUD.manque){ FOND=null; FMANQUE=true; requestVue(); }
  dessus(t0); }
/* le fond : mer, île ou tuiles, monde, archipel (rien qui dépende du survol) */
function peindreFond(){
  ctx.setTransform(DPR,0,0,DPR,0,0); ctx.fillStyle=SEA; ctx.fillRect(0,0,W,H);""")
rep("""  ctx.drawImage(seaBmp,-M0*v.k+v.x,-M0*v.k+v.y,seaBmp.width*v.k,seaBmp.height*v.k);
  document.body.classList.toggle('monde',enMonde());
  if(v.k<KW){ paintIleSimple(); }""","""  ctx.drawImage(seaBmp,-M0*v.k+v.x,-M0*v.k+v.y,seaBmp.width*v.k,seaBmp.height*v.k);
  if(v.k<KW){ paintIleSimple(); }""")
rep("""  paintMonde(); paintArchipel();
  // survol, sélection (une seule maison à la fois)""","""  paintMonde(); paintArchipel(); }
/* par-dessus le fond, à chaque image : survol, sélection, noms, épingles */
function dessus(t0){
  // survol, sélection (une seule maison à la fois)""")
rep("""  ctx.setTransform(DPR,0,0,DPR,0,0); ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineJoin='round';
  occReset();""","""  ctx.setTransform(DPR,0,0,DPR,0,0); ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineJoin='round';
  // pendant un zoom, pas de noms (ils reviennent à l'arrêt)
  if(FZOOM&&!exporting) NAT_HIT=[]; else {
  occReset();""")
rep("  drawPoi(); drawFlash();\n","  drawPoi();\n")
rep("""  paintMondeNoms();
  // 5. distance, pins, pion""","""  paintMondeNoms(); }
  ctx.setTransform(DPR,0,0,DPR,0,0); ctx.textAlign='center'; ctx.textBaseline='middle'; drawFlash();
  // 5. distance, pins, pion""")
# survol, glisser, zoom, animation du repère : la vue seule (le fond en cache reste bon)
rep("  if(moving){ moving.sx=e.clientX; moving.sy=e.clientY; requestDraw(); return; }","  if(moving){ moving.sx=e.clientX; moving.sy=e.clientY; requestVue(); return; }")
rep("if(drag.moved){ v.x=drag.vx+dx; v.y=drag.vy+dy; requestDraw(); } return; }","if(drag.moved){ v.x=drag.vx+dx; v.y=drag.vy+dy; requestVue(); } return; }")
rep("  if(nh!==hover){ hover=nh; requestDraw(); }","  if(nh!==hover){ hover=nh; requestVue(); }")
rep("if(hover){hover=null;requestDraw();} });","if(hover){hover=null;requestVue();} });")
rep("v.y=e.clientY-(e.clientY-v.y)*(k2/v.k); v.k=k2; requestDraw();","v.y=e.clientY-(e.clientY-v.y)*(k2/v.k); v.k=k2; requestVue();")
s=s.replace("(function f(){ requestDraw(); if(tuFlash&&performance.now()-tuFlash.t<2600) requestAnimationFrame(f); else { tuFlash=null; requestDraw(); } })()","(function f(){ requestVue(); if(tuFlash&&performance.now()-tuFlash.t<2600) requestAnimationFrame(f); else { tuFlash=null; requestVue(); } })()")
assert s.count("(function f(){ requestVue();")==2
rep("function resize(){ DPR=Math.min(2,window.devicePixelRatio||1); W=innerWidth;H=innerHeight; TILES.clear();","function resize(){ DPR=Math.min(2,window.devicePixelRatio||1); W=innerWidth;H=innerHeight; TILES.clear(); FOND=null; FRED=null;")
# calculs d'avance quand la vue s'arrête
rep("  (window.__t=window.__t||[]).push(performance.now()-t0);","  if(!FZOOM&&!BUD.manque) prepPlus();\n  (window.__t=window.__t||[]).push(performance.now()-t0);")
# calque des Voiles animées
rep("</style>", "#voilesAnim{position:absolute;left:0;top:0;pointer-events:none;display:none;transform-origin:0 0;will-change:transform}\n#voilesAnim .vr{position:absolute;inset:0;animation:voileTourne 31s ease-in-out infinite alternate}\n#voilesAnim .vc{position:absolute;inset:0;width:100%;height:100%;animation:voileOnde 14s ease-in-out infinite alternate,voileLueur 9s ease-in-out infinite alternate}\n@keyframes voileTourne{from{transform:rotate(-.7deg)}to{transform:rotate(.7deg)}}\n@keyframes voileOnde{from{transform:scale(.982)}to{transform:scale(1.018)}}\n@keyframes voileLueur{from{opacity:.5}to{opacity:1}}\n</style>")

# 27. site : les données du monde dans deux fichiers à part, au nom tiré de leur contenu (mis en cache pour de bon)
def objet(js, nom):
    i = js.index('const ' + nom + '=') + len('const ' + nom + '='); j = js.rindex('}')
    return json.loads(js[i:j + 1])
md = open("monde-data.js").read(); bd = open("biomes-data.js").read()
MD = objet(md, 'MONDE_DATA'); BD = objet(bd, 'BIOMES_DATA')
BD['licence'] = bd[bd.index('/*') + 2:bd.index('*/')].strip()
os.makedirs(out_data, exist_ok=True)
for f in os.listdir(out_data):
    if f.startswith(('monde-', 'biomes-')) and f.endswith('.json'): os.remove(os.path.join(out_data, f))
noms = {}
for nom, obj in (('monde', MD), ('biomes', BD)):
    txt = json.dumps(obj, ensure_ascii=False, separators=(',', ':'))
    h = hashlib.sha256(txt.encode()).hexdigest()[:8]
    noms[nom] = nom + '-' + h + '.json'
    open(os.path.join(out_data, noms[nom]), 'w').write(txt)
site_decl = ("/* données du monde chargées au premier dézoom (voir mondeCharger) ; icônes de relief des biomes : Azgaar, MIT, notice dans le fichier des biomes */\n"
    "let MONDE_DATA=null, BIOMES_DATA=null;\nconst MONDE_BB=" + json.dumps(MD['bb']) + ", MONDE_URL='data/" + noms['monde'] + "', BIOMES_URL='data/" + noms['biomes'] + "';")

assert s.count(DONNEES) == 1
open(out_site, 'w').write(s.replace(DONNEES, site_decl))
print('données du site :', out_data, noms)

# maquette : données dans la page, note de bas de page
m = s.replace(DONNEES, md + bd)
m = m.replace("let [geo,etat]=await Promise.all(['data/geo.json','data/etat.json'].map(u=>fetch(u).then(r=>{ if(!r.ok) throw new Error(u+' : '+r.status); return r.json(); })));",
              "let geo=JSON.parse(document.getElementById('geo-data').textContent); const etat=JSON.parse(document.getElementById('etat-data').textContent);")
assert "geo-data" in m
s_geo = open(geo2).read(); s_etat = open(etat).read().replace('</', '<\\/')
m = m.replace("<script", '<script type="application/json" id="geo-data">' + s_geo + '</script><script type="application/json" id="etat-data">' + s_etat + '</script><script', 1)
m = m.replace("<title>Carte des Arcanes</title>", "<title>Carte des Arcanes, tissu urbain au zoom</title>\n<meta name=\"claude:search\" content=\"Maquette interactive de la carte d'une île-ville imaginaire. En zoomant, chaque quartier se découpe à la volée en rues nommées, îlots, lots, places, jardins, forums et palais, comme un plan de ville vu du dessus. Clic sur un îlot pour son quartier et un itinéraire. Style plan ancien clair, couleurs par grande maison.\">", 1)
m = m.replace("const r=await fetch('data/decouvertes.json',{cache:'no-store'}); if(r.ok) pub=await r.json();", "")
m = m.replace("<script src=\"../config.js\"></script>\n", "")
m = m.replace("Maquette : les modifications ne sont pas enregistrées.", "Maquette du 18/12 : zoomez sur une maison ; cliquez un îlot pour son quartier, sa rue et un itinéraire.")
m = m.replace("kmin=Math.min(v.k*.7,kw*.95); }", "kmin=Math.min(v.k*.7,kw*.95); }\nwindow.__view=(x,y,k)=>{ v={k,x:W/2-x*k,y:H/2-y*k}; requestVue(); }; window.__cap=id=>{ const g=groups.get(id); const c=cells[g.cap]; return [c.cx,c.cy]; }; window.__tiles=()=>[TILES.size,tileQ.length]; window.__P=(x,y)=>monde().P(x,y); window.__M=()=>monde(); window.__A=()=>archipel(); window.__fond=()=>FOND?{k:FOND.k,sig:FOND.sig,w:FOND.cv.width,fv:FV}:{fv:FV}; window.__mondeMin=()=>{ const CO=[]; cote().forEach(E=>E.forEach(e=>CO.push(e[0],e[1]))); let b=1e18; monde().terres.forEach(T=>T.L.forEach(([x,y])=>{ for(let q=0;q<CO.length;q+=2){ const d=(CO[q]-x)**2+(CO[q+1]-y)**2; if(d<b) b=d; } })); return Math.sqrt(b)*KM; }; window.__draw=()=>draw(); window.__nat=()=>NAT_HIT.map(h=>[(h[0]+h[2])/2,(h[1]+h[3])/2,h[4].nom]); window.__roads=()=>JSON.stringify(ROADS.map(r=>[r.k,r.p]));", 1)
open(out_maq, 'w').write(m)
print('ok', len(s), len(m))
