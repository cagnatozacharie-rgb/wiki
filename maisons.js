/* =====================================================================
   ARMORIAL ET ATELIER DE MAISON
   Branché sur registre.js par window.REG (données, dessin des blasons).
   #/armorial : toutes les grandes maisons, filtrables.
   #/atelier  : composer sa propre maison et son blason.
   ===================================================================== */
(function () {
"use strict";
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
const $ = (s, r) => (r || document).querySelector(s);

/* ---------- libellés lisibles (les clés du dessin sont sans accents) ---------- */
const ACCENTS = {bicephale: "bicéphale", phenix: "phénix", aile: "ailé", fonce: "foncé", dore: "doré", foret: "forêt", argente: "argenté",
  cendre: "cendré", epee: "épée", epees: "épées", ecusson: "écusson", chene: "chêne", epines: "épines", banniere: "bannière",
  bannieres: "bannières", croisee: "croisée", croisees: "croisées", fleche: "flèche", enflammee: "enflammée", etoile: "étoile", ondee: "ondée"};
const lib = k => { const t = String(k).replace(/-/g, " ").split(" ").map(w => ACCENTS[w] || w).join(" "); return t.charAt(0).toUpperCase() + t.slice(1); };
const FEMININ = /^(licorne|chouette|baleine|loutre)/;
const DOMAINES = {abjuration: "Aegis", divination: "Aegis", enchantement: "Aegis", evocation: "Thyraios", sauvage: "Thyraios",
  conjuration: "Tempus", chronomancie: "Tempus", transmutation: "Morphos", illusion: "Morphos", rituel: "Arcana", necromancie: "Umbra", ombres: "Umbra"};
const ORDRE_DOM = ["Aegis", "Arcana", "Morphos", "Tempus", "Thyraios", "Umbra"];
const plain = s => String(s || "").replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, "$1").replace(/\*\*/g, "");
const ecoleNom = v => { const n = plain(v).split("(")[0].trim(); return n ? n.charAt(0).toUpperCase() + n.slice(1) : ""; };
const ecoleCle = v => norm(ecoleNom(v));
const ECOLE_JOLIE = {evocation: "Évocation", necromancie: "Nécromancie"};

/* ---------- les maisons du Registre ---------- */
function maisons() {
  const R = window.REG;
  return R.articles().filter(a => a.type === "maison" && R.visible(a)).map(a => {
    const info = k => { const r = (a.info || []).find(x => norm(x.k) === norm(k) && x.rev === "connu"); return r ? plain(r.v) : ""; };
    const niv = parseInt((info("Niveau et rang").match(/\d+/) || [])[0] || "0", 10);
    const ec = ecoleCle(info("École") || a.sous.replace(/^.*d[’']/, ""));
    const cat = (a.cats || []).map(c => (c.match(/Maisons d[’'](\w+)/) || [])[1]).find(Boolean);
    const dom = cat || DOMAINES[ec] || "";
    const hc = a.palette === "haut-conseil" || (a.cats || []).some(c => norm(c).indexOf("haut conseil") >= 0) || /haut conseil/i.test(a.sous);
    const gouv = info("Gouvernement").split(":")[0].trim();
    return {a, id: a.id, nom: a.titre.replace(/^Maison\s+/i, ""), niv, ecole: ec, ecoleTxt: ECOLE_JOLIE[ec] || ecoleNom(info("École")) || "", dom, hc, gouv,
      chef: info("Chef de maison"), devise: a.cit || "", desc: (a.blason && a.blason.d) || "", scelle: a.rev !== "connu",
      arm: (a.blason && a.blason.d && R.lireBlason(a.blason.d)) || null};
  });
}

/* =====================================================================
   ARMORIAL
   ===================================================================== */
const F = {q: "", dom: "", ecole: "", hc: false, tri: "nom", min: 0, forme: "", champ: "", piece: "", pcoul: "", meuble: "", orn: ""};
const ELEMENTS = [["forme", "Écu", a => a.forme], ["champ", "Couleur", a => a.champ], ["piece", "Pièce", a => a.partition || "uni"],
  ["pcoul", "Couleur de la pièce", a => a.pcouleur], ["meuble", "Meuble", a => a.meuble], ["orn", "Ornement", a => a.ornement]];
function rendreArmorial() {
  const R = window.REG;
  R.menuActif("armorial"); R.titrePage("Armorial des grandes maisons");
  const M = maisons();
  const ecoles = [...new Set(M.map(m => m.ecole).filter(Boolean))].sort();
  const doms = ORDRE_DOM.filter(d => M.some(m => m.dom === d));
  let h = `<div class="cadre armorial">
    <div class="arm-tete"><div><h1 class="h-section" style="margin:0">Armorial des grandes maisons</h1>
      <p class="muted" style="margin:6px 0 0">Les armes des maisons connues des Archives. Cliquez un blason pour lire l’article de sa maison.</p></div>
      <a class="btn" href="#/atelier">Créer sa maison →</a></div>
    <div class="arm-filtres boite">
      <input type="search" id="arm-q" placeholder="Chercher une maison, un meuble, une couleur…" value="${esc(F.q)}" aria-label="Chercher">
      <div class="arm-puces" role="group" aria-label="Domaine"><button type="button" data-dom="" class="${F.dom ? "" : "on"}">Tous les domaines</button>${doms.map(d => `<button type="button" data-dom="${d}" class="${F.dom === d ? "on" : ""}">${d}</button>`).join("")}</div>
      <div class="arm-ligne">
        <label>École <select id="arm-ecole"><option value="">Toutes</option>${ecoles.map(e => `<option value="${e}" ${F.ecole === e ? "selected" : ""}>${esc(ECOLE_JOLIE[e] || lib(e))}</option>`).join("")}</select></label>
        <label>Niveau minimum <select id="arm-min">${[0, 5, 8, 10, 12, 15].map(n => `<option value="${n}" ${F.min === n ? "selected" : ""}>${n ? n + " et plus" : "Tous"}</option>`).join("")}</select></label>
        <label class="arm-case"><input type="checkbox" id="arm-hc" ${F.hc ? "checked" : ""}> Haut Conseil seulement</label>
        <label>Trier par <select id="arm-tri"><option value="nom" ${F.tri === "nom" ? "selected" : ""}>Nom</option><option value="niv" ${F.tri === "niv" ? "selected" : ""}>Niveau</option></select></label>
      </div>
      <div class="arm-ligne arm-armes"><b>Armes</b>${ELEMENTS.map(([k, lab, f]) => {
        const n = {}; M.forEach(m => { const v = m.arm && f(m.arm); if (v) n[v] = (n[v] || 0) + 1; });
        const vals = Object.keys(n).sort((x, y) => lib(x).localeCompare(lib(y), "fr"));
        if (!vals.length) return "";
        return `<label>${lab} <select data-el="${k}"><option value="">${k === "orn" ? "Tous" : "Toutes"}</option>${vals.map(v => `<option value="${esc(v)}" ${F[k] === v ? "selected" : ""}>${esc(v === "uni" ? "Aucune (écu uni)" : lib(v))} (${n[v]})</option>`).join("")}</select></label>`;
      }).join("")}<button type="button" class="arm-raz" id="arm-raz">Effacer les filtres</button></div>
    </div>
    <p class="muted arm-compte" id="arm-compte"></p>
    <div class="arm-grille" id="arm-grille"></div></div>`;
  R.vue().innerHTML = h;
  const grille = $("#arm-grille"), compte = $("#arm-compte");
  const dessiner = () => {
    const q = norm(F.q);
    const ok = (m, sauf) => (!F.dom || m.dom === F.dom) && (!F.ecole || m.ecole === F.ecole) && (!F.hc || m.hc) && m.niv >= F.min
      && ELEMENTS.every(([k, , f]) => k === sauf || !F[k] || (m.arm && f(m.arm) === F[k]))
      && (!q || norm(m.nom + " " + m.desc + " " + m.devise + " " + m.chef).indexOf(q) >= 0);
    let L = M.filter(m => ok(m));
    // chaque liste d'armes ne propose que ce qui existe avec les autres filtres
    ELEMENTS.forEach(([k, , f]) => {
      const el = R.vue().querySelector(`[data-el="${k}"]`); if (!el) return;
      const n = {}; M.forEach(m => { if (!ok(m, k)) return; const v = m.arm && f(m.arm); if (v) n[v] = (n[v] || 0) + 1; });
      if (F[k] && !n[F[k]]) n[F[k]] = 0;
      const vals = Object.keys(n).sort((x, y) => lib(x).localeCompare(lib(y), "fr"));
      el.innerHTML = `<option value="">${k === "orn" ? "Tous" : "Toutes"}</option>` + vals.map(v => `<option value="${esc(v)}" ${F[k] === v ? "selected" : ""}>${esc(v === "uni" ? "Aucune (écu uni)" : lib(v))} (${n[v]})</option>`).join("");
    });
    L.sort(F.tri === "niv" ? (x, y) => y.niv - x.niv || x.nom.localeCompare(y.nom) : (x, y) => x.nom.localeCompare(y.nom, "fr"));
    compte.textContent = L.length + (L.length > 1 ? " maisons" : " maison") + (L.length !== M.length ? " sur " + M.length : "");
    grille.innerHTML = L.length ? "" : `<p class="muted">Aucune maison ne correspond.</p>`;
    // par paquets, pour que la page reste fluide avec 500 blasons
    let i = 0;
    const paquet = () => {
      let out = "";
      for (const m of L.slice(i, i + 60)) {
        out += `<a class="arm-carte" href="#/a/${encodeURIComponent(m.id)}" title="${esc(m.desc)}">${R.blason(m.a, 92)}
          <span class="arm-nom">${esc(m.nom)}</span>
          <span class="arm-info">${[m.ecoleTxt, m.niv ? "niveau " + m.niv : ""].filter(Boolean).join(" · ")}</span>
          ${m.hc ? `<span class="arm-hc">Haut Conseil</span>` : ""}</a>`;
      }
      grille.insertAdjacentHTML("beforeend", out); i += 60;
      if (i < L.length) requestAnimationFrame(paquet);
    };
    paquet();
  };
  dessiner();
  $("#arm-q").addEventListener("input", e => { F.q = e.target.value; dessiner(); });
  R.vue().querySelectorAll("[data-dom]").forEach(b => b.addEventListener("click", () => {
    F.dom = b.dataset.dom; R.vue().querySelectorAll("[data-dom]").forEach(x => x.classList.toggle("on", x === b)); dessiner();
  }));
  $("#arm-ecole").addEventListener("change", e => { F.ecole = e.target.value; dessiner(); });
  $("#arm-min").addEventListener("change", e => { F.min = Number(e.target.value); dessiner(); });
  $("#arm-hc").addEventListener("change", e => { F.hc = e.target.checked; dessiner(); });
  $("#arm-tri").addEventListener("change", e => { F.tri = e.target.value; dessiner(); });
  R.vue().querySelectorAll("[data-el]").forEach(el => el.addEventListener("change", () => { F[el.dataset.el] = el.value; dessiner(); }));
  $("#arm-raz").addEventListener("click", () => { Object.assign(F, {q: "", dom: "", ecole: "", hc: false, min: 0, forme: "", champ: "", piece: "", pcoul: "", meuble: "", orn: ""}); rendreArmorial(); });
}

/* =====================================================================
   ATELIER DE MAISON
   ===================================================================== */
const GOUVS = ["Archontat élu", "Conseil oligarchique", "Dynastie", "Magocratie", "République familiale", "Tribunal", "Ordre guerrier",
  "Théocratie familiale", "Technocratie", "Corporatisme", "Caste intérieure", "Prêtariat", "Collectif secret"];
const ECOLES = [["Abjuration", "Aegis"], ["Divination", "Aegis"], ["Enchantement", "Aegis"], ["Rituel", "Arcana"], ["Illusion", "Morphos"],
  ["Transmutation", "Morphos"], ["Conjuration", "Tempus"], ["Chronomancie", "Tempus"], ["Évocation", "Thyraios"], ["Sauvage", "Thyraios"]];
const DEF = {n: "", d: "", e: "Évocation", g: "Dynastie", f: "classique", c: "bleu marine", p: "fasce", q: "", m: "lion", o: "couronne", h: ""};
let A = null;

function options() {
  const B = window.REG.blasonLib();
  if (!B) return null;
  const vu = new Set(), couleurs = Object.entries(B.colors).filter(([k, v]) => !vu.has(v) && vu.add(v)).map(([k, v]) => ({k, v}));
  const vo = new Set(), orn = Object.entries(B.ornements).filter(([k, v]) => !vo.has(v) && vo.add(v)).map(([k]) => k);
  const figs = window.REG.blasonFigs() || {};
  const meubles = Object.keys(figs).filter(k => k.indexOf("orn-") !== 0);
  return {B, couleurs, orn, meubles, formes: Object.keys(B.shapes), partitions: ["uni", "pal", "fasce", "bande", "barre ondee"]};
}
function description(s) {
  const forme = s.f === "classique" ? "" : "Écu " + s.f + " ";
  const meuble = lib(s.m);
  let piece = "";
  if (s.p && s.p !== "uni") {
    piece = " avec " + lib(s.p);
    if (s.q) { const c = lib(s.q).toLowerCase(); piece += (/^[aeiouyh]/.test(norm(c)) ? " d'" : " de ") + c; }
  }
  return forme + lib(s.c) + piece + (FEMININ.test(s.m) ? " orné d'une " : " orné d'un ") + meuble + (s.o ? " et " + lib(s.o) : "");
}
function lireEtat() {
  const h = location.hash, i = h.indexOf("?");
  const s = Object.assign({}, DEF);
  if (i >= 0) new URLSearchParams(h.slice(i + 1)).forEach((v, k) => { if (k in DEF) s[k] = v; });
  return s;
}
function ecrireEtat() {
  const p = new URLSearchParams(); Object.keys(DEF).forEach(k => { if (A[k] !== DEF[k] && A[k] !== "") p.set(k, A[k]); });
  const q = p.toString(); history.replaceState(null, "", "#/atelier" + (q ? "?" + q : ""));
}
function rendreAtelier() {
  const R = window.REG;
  R.menuActif("armorial"); R.titrePage("Atelier de maison");
  const O = options();
  if (!O) {
    R.vue().innerHTML = `<div class="cadre"><div class="boite"><h1 class="h-section">Atelier de maison</h1><p class="muted">Les dessins des blasons sont en cours de chargement…</p></div></div>`;
    return;
  }
  A = lireEtat();
  const sel = (id, lab, liste, val, txt) => `<label class="at-champ"><span>${lab}</span><select id="${id}">${liste.map(x => `<option value="${esc(x)}" ${x === val ? "selected" : ""}>${esc(txt ? txt(x) : lib(x))}</option>`).join("")}</select></label>`;
  R.vue().innerHTML = `<div class="cadre atelier">
    <div class="arm-tete"><div><h1 class="h-section" style="margin:0">Atelier de maison</h1>
      <p class="muted" style="margin:6px 0 0">Composez une maison et ses armes. Le lien de cette page garde vos choix : envoyez-le au MJ pour qu’il l’inscrive au Registre.</p></div>
      <a href="#/armorial">← L’armorial</a></div>
    <div class="at-corps">
      <form class="boite at-form" id="at-form" onsubmit="return false">
        <h2 class="rubrique">La maison</h2>
        <label class="at-champ"><span>Nom</span><input id="at-n" maxlength="40" placeholder="Maison …" value="${esc(A.n)}"></label>
        <label class="at-champ"><span>Devise</span><input id="at-d" maxlength="90" placeholder="Nous gardons…" value="${esc(A.d)}"></label>
        ${sel("at-e", "École", ECOLES.map(x => x[0]), A.e, x => x + " (" + ECOLES.find(y => y[0] === x)[1] + ")")}
        ${sel("at-g", "Gouvernement", GOUVS, A.g, x => x)}
        <label class="at-champ at-large"><span>Origines, en quelques lignes</span><textarea id="at-h" rows="3" maxlength="600">${esc(A.h)}</textarea></label>
        <h2 class="rubrique">Les armes</h2>
        ${sel("at-f", "Forme de l’écu", O.formes, A.f)}
        <label class="at-champ"><span>Couleur</span><select id="at-c">${O.couleurs.map(x => `<option value="${esc(x.k)}" ${x.k === A.c ? "selected" : ""}>${esc(lib(x.k))}</option>`).join("")}</select></label>
        ${sel("at-p", "Pièce", O.partitions, A.p, x => x === "uni" ? "Aucune (écu uni)" : lib(x))}
        <label class="at-champ"><span>Couleur de la pièce</span><select id="at-q"><option value="">Selon le fond (or ou sable)</option>${O.couleurs.map(x => `<option value="${esc(x.k)}" ${x.k === A.q ? "selected" : ""}>${esc(lib(x.k))}</option>`).join("")}</select></label>
        ${sel("at-m", "Meuble", O.meubles, A.m)}
        <label class="at-champ"><span>Ornement</span><select id="at-o"><option value="">Aucun</option>${O.orn.map(x => `<option value="${esc(x)}" ${x === A.o ? "selected" : ""}>${esc(lib(x))}</option>`).join("")}</select></label>
        <div class="at-actions"><button type="button" class="btn-sec" id="at-hasard">Armes au hasard</button></div>
      </form>
      <aside class="at-apercu">
        <div class="infobox at-fiche"><div class="ib-img" id="at-blason"></div><div class="ib-in">
          <p class="at-titre" id="at-titre"></p><p class="ib-cit" id="at-cit"></p>
          <dl class="ib-dl" id="at-dl"></dl></div></div>
        <p class="at-desc" id="at-desc"></p>
        <p class="at-proche" id="at-proche"></p>
        <div class="at-boutons">
          <button type="button" class="btn" id="at-lien">Copier le lien</button>
          <button type="button" class="btn-sec" id="at-fiche-copie">Copier la fiche</button>
          <button type="button" class="btn-sec" id="at-svg">Blason en SVG</button>
          <button type="button" class="btn-sec" id="at-png">Blason en image</button>
        </div>
      </aside>
    </div></div>`;
  const M = maisons().map(m => ({m, p: m.arm}));
  const maj = () => {
    const desc = description(A), dom = (ECOLES.find(x => x[0] === A.e) || [])[1] || "";
    const nom = A.n.trim() ? (/^maison\s/i.test(A.n.trim()) ? A.n.trim() : "Maison " + A.n.trim()) : "Maison sans nom";
    $("#at-blason").innerHTML = R.blasonSvg(desc, 150, true);
    $("#at-q").disabled = A.p === "uni";
    $("#at-titre").textContent = nom;
    $("#at-cit").textContent = A.d.trim() ? "« " + A.d.trim().replace(/^«\s*|\s*»$/g, "") + " »" : "";
    $("#at-dl").innerHTML = `<dt>École</dt><dd>${esc(A.e)} (${esc(dom)})</dd><dt>Gouvernement</dt><dd>${esc(A.g)}</dd><dt>Blason</dt><dd>${esc(desc)}</dd>`;
    $("#at-desc").textContent = A.h.trim();
    const p = R.lireBlason(desc);
    const meme = M.filter(x => x.p && x.p.champ === p.champ && x.p.meuble === p.meuble && x.p.partition === p.partition);
    const proches = M.filter(x => x.p && x.p.champ === p.champ && x.p.meuble === p.meuble && x.p.partition !== p.partition);
    const lien = x => `<a href="#/a/${encodeURIComponent(x.m.id)}">${esc(x.m.a.titre)}</a>`;
    $("#at-proche").innerHTML = meme.length ? `<b>Armes déjà portées</b> par ${meme.slice(0, 4).map(lien).join(", ")}${meme.length > 4 ? "…" : ""}. Changez la couleur, la pièce ou le meuble pour vous distinguer.`
      : proches.length ? `Proche de ${proches.slice(0, 3).map(lien).join(", ")} (même couleur, même meuble).` : `Aucune maison connue ne porte ces armes.`;
    ecrireEtat();
  };
  const lier = (id, k) => { const el = $("#" + id); el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { A[k] = el.value; maj(); }); };
  [["at-n", "n"], ["at-d", "d"], ["at-e", "e"], ["at-g", "g"], ["at-h", "h"], ["at-f", "f"], ["at-c", "c"], ["at-p", "p"], ["at-q", "q"], ["at-m", "m"], ["at-o", "o"]].forEach(([i, k]) => lier(i, k));
  const au = l => l[Math.floor(Math.random() * l.length)];
  $("#at-hasard").addEventListener("click", () => {
    A.f = au(O.formes); A.c = au(O.couleurs).k; A.p = Math.random() < .12 ? "uni" : au(O.partitions.slice(1));
    do { A.q = Math.random() < .5 ? "" : au(O.couleurs).k; } while (A.q && A.q === A.c);
    A.m = au(O.meubles); A.o = Math.random() < .15 ? "" : au(O.orn);
    [["at-f", "f"], ["at-c", "c"], ["at-p", "p"], ["at-q", "q"], ["at-m", "m"], ["at-o", "o"]].forEach(([i, k]) => $("#" + i).value = A[k]); maj();
  });
  const copier = (t, msg) => navigator.clipboard.writeText(t).then(() => R.toast(msg), () => R.toast("Copie impossible : sélectionnez le texte à la main."));
  $("#at-lien").addEventListener("click", () => copier(location.href, "Lien copié : envoyez-le au MJ."));
  $("#at-fiche-copie").addEventListener("click", () => {
    const dom = (ECOLES.find(x => x[0] === A.e) || [])[1] || "";
    copier([$("#at-titre").textContent, A.d.trim() ? "Devise : « " + A.d.trim().replace(/^«\s*|\s*»$/g, "") + " »" : "", "École : " + A.e + " (" + dom + ")",
      "Gouvernement : " + A.g, "Blason : " + description(A), A.h.trim() ? "Origines : " + A.h.trim() : "", "Lien : " + location.href].filter(Boolean).join("\n"), "Fiche copiée.");
  });
  const nomFichier = () => "blason-" + (norm(A.n).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "maison");
  const telecharger = (blob, nom) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  $("#at-svg").addEventListener("click", () => telecharger(new Blob([R.blasonSvg(description(A), 512, true)], {type: "image/svg+xml"}), nomFichier() + ".svg"));
  $("#at-png").addEventListener("click", () => {
    const svg = R.blasonSvg(description(A), 800, true), img = new Image();
    img.onload = () => { const c = document.createElement("canvas"); c.width = 800; c.height = 984; c.getContext("2d").drawImage(img, 0, 0, 800, 984); c.toBlob(b => telecharger(b, nomFichier() + ".png"), "image/png"); };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  });
  maj();
}

window.MAISONS = {armorial: rendreArmorial, atelier: rendreAtelier};
})();
