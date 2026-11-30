/* =====================================================================
   BIBLIOTHÈQUE DES ARCHIVES — aile du site du Registre
   Les textes restent dans les Google Docs du MJ. L'Apps Script de la
   feuille décide, pour chaque PJ, de ce qui est lisible et envoie soit
   le vrai texte, soit la version illisible : jamais les deux.
   ===================================================================== */
(function () {
"use strict";

const CONF = window.REGISTRE_CONFIG || {};
const URL_API = String(CONF.bibliotheque || "").trim();
const $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const TYPES = {livre: "Livre", rouleau: "Rouleau", lettre: "Lettre", registre: "Registre", carnet: "Carnet", journal: "Journal"};
const RENDUS = {efface: "effacé", chiffre: "chiffré", endommage: "endommagé"};
const R = () => window.REG;   // outils du Registre (registre.js)

function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function stocker(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }

/* cookies partagés avec le portail (défini aussi dans registre.js) */
window.REG_COOKIE = window.REG_COOKIE || {
  dom: /(^|\.)table-arcanes\.party$/.test(location.hostname) ? "; domain=.table-arcanes.party" : "",
  get(n) { const m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : ""; },
  set(n, v, jours) { document.cookie = n + "=" + encodeURIComponent(v == null ? "" : v) + (v == null ? "; max-age=0" : jours ? "; max-age=" + jours * 86400 : "") + "; path=/; samesite=lax" + this.dom + (location.protocol === "https:" ? "; secure" : ""); }
};

/* ---------- clé du PJ ---------- */
const B = {
  cle: "", data: null, quand: 0, livres: {}, chap: null, filtre: lire("bib_filtre") === "1", tri: "cote",
  cible: null, recherche: null, chargement: null
};
(function lireCle() {
  const u = new URL(location.href);
  const pj = u.searchParams.get("pj");
  if (pj) { stocker("bib_pj", pj); window.REG_COOKIE && window.REG_COOKIE.set("arc_pj", pj, 365); u.searchParams.delete("pj"); }
  const livre = u.searchParams.get("livre"), chap = u.searchParams.get("chap");
  if (livre) { u.searchParams.delete("livre"); u.searchParams.delete("chap"); u.hash = "#/b/" + (chap ? "lire/" + livre + "/" + chap : "livre/" + livre); }
  if (pj || livre) history.replaceState(null, "", u.pathname + u.search + u.hash);
  // clé partagée avec le portail (cookie de domaine table-arcanes.party)
  const ckPj = window.REG_COOKIE ? window.REG_COOKIE.get("arc_pj") : "";
  if (ckPj && ckPj !== lire("bib_pj")) stocker("bib_pj", ckPj);
  B.cle = sessionStorage.getItem("bib_voir") || lire("bib_pj") || "";
})();

/* ---------- appels à l'Apps Script ---------- */
async function api(nom, params) {
  if (!URL_API) throw new Error("La Bibliothèque n’est pas reliée : renseigne « bibliotheque » dans config.js.");
  const q = new URLSearchParams(Object.assign({api: nom, pj: B.cle}, params || {}));
  const rep = await fetch(URL_API + (URL_API.includes("?") ? "&" : "?") + q.toString());
  if (!rep.ok) throw new Error("La Bibliothèque ne répond pas (" + rep.status + ").");
  const j = await rep.json();
  if (!j.ok) throw new Error(j.erreur === "LIEN_INCONNU" ? "LIEN_INCONNU" : j.erreur);
  return j.data;
}
async function chargerEtat(force) {
  if (!B.cle) return null;
  if (B.data && !force && Date.now() - B.quand < 120000) return B.data;
  if (B.chargement) return B.chargement;
  B.chargement = api("etat").then(d => { B.data = d; B.quand = Date.now(); polices(d.langues); majEntete(); return d; })
    .catch(e => { if (e.message === "LIEN_INCONNU") { stocker("bib_pj", null); B.cle = ""; majEntete(); } throw e; })
    .finally(() => { B.chargement = null; });
  return B.chargement;
}

/* ---------- polices des alphabets ---------- */
let policesFaites = false;
function polices(langues) {
  if (policesFaites) return; policesFaites = true;
  const l = document.createElement("link"); l.rel = "stylesheet";
  l.href = "https://fonts.googleapis.com/css2?family=EB+Garamond:ital@0;1&family=Noto+Serif+Ethiopic&family=Noto+Serif+Hebrew&family=Noto+Serif+KR&family=Noto+Serif+JP&family=Noto+Sans+Javanese&family=Noto+Naskh+Arabic&display=swap";
  document.head.appendChild(l);
  let css = "";
  (langues || []).filter(x => x.police).forEach(x => {
    const a = document.createElement("link"); a.rel = "stylesheet";
    a.href = "https://fonts.googleapis.com/css2?family=" + encodeURIComponent(x.police).replace(/%20/g, "+") + "&display=swap";
    document.head.appendChild(a);
    css += `.lg-${String(x.alpha).replace(/[^a-z0-9-]/gi, "")}{font-family:'${x.police.replace(/[^A-Za-z0-9 ]/g, "")}',serif}\n`;
  });
  if (css) { const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); }
}

/* ---------- petits outils ---------- */
const langue = id => ((B.data && B.data.langues) || []).find(l => l.id === id) || {id, nom: id, couleur: "#8a847a", sens: "ltr", alpha: "latin"};
const cachet = (id, t) => { const l = langue(id); return `<span class="cachet" style="--c:${esc(l.couleur)};--t:${t || 18}px" title="${esc(l.nom)}">${esc(l.nom.charAt(0))}</span>`; };
const lgClasse = id => { const a = langue(id).alpha; return a && a !== "latin" ? "lg-" + a : ""; };
const titreHTML = l => l.faux ? `<span class="${lgClasse(l.langue)}">${l.titre}</span>` : l.titre;   // le serveur envoie le titre déjà échappé
const prog = f => `<span class="prog"><i style="width:${Math.round(f * 100)}%"></i></span>`;
const resume = id => B.data && B.data.livres.find(l => l.id === id);
const parAlcove = id => B.data.livres.filter(l => l.alcove === id);
const vue = () => $("#vue");
const lienB = h => "#/b" + (h ? "/" + h : "");
const lienDirect = (livre, chap) => location.origin + location.pathname + "#/b/lire/" + encodeURIComponent(livre) + "/" + encodeURIComponent(chap);
function attente(txt, papier) { vue().innerHTML = `<div class="cadre"><div class="${papier ? "liseuse" : "boite"}" style="text-align:center;color:var(--gris);padding:60px 20px">${esc(txt || "Un archiviste cherche le volume…")}</div></div>`; }
function erreur(e) {
  if ((e && e.message) === "LIEN_INCONNU") return sansCle(true);
  vue().innerHTML = `<div class="cadre"><div class="boite"><p class="rubrique">Bibliothèque</p><h1 class="h-section">Un contretemps</h1><p class="muted">${esc((e && e.message) || e)}</p><p><a href="#/b">Retour à la Bibliothèque</a></p></div></div>`;
}
function sansCle(mauvaise) {
  R().menuActif("bib"); R().titrePage("Bibliothèque");
  vue().innerHTML = `<div class="cadre"><div class="boite" style="max-width:720px;margin:0 auto">
    <p class="rubrique">Bibliothèque des Archives</p><h1 class="h-section" style="font-size:32px;font-weight:600">Votre carte de lecteur</h1>
    <p>${mauvaise ? "Ce lien de lecteur n’est plus valable. " : ""}Chaque personnage a sa carte : elle dit quels livres il sait lire. Ouvrez une fois le lien personnel donné par le MJ (il finit par <code>?pj=…</code>), le site s’en souviendra.</p>
    ${R().estMj() ? `<p class="mjcache petit">Mode MJ : choisissez un personnage dans le bandeau violet (« Voir la Bibliothèque comme… »).</p>` : ""}</div></div>`;
}
function majEntete() {
  const a = $('#menu a[data-nav="bib"]');
  if (a) a.textContent = B.data && B.data.pj ? "Bibliothèque · " + B.data.pj.nom : "Bibliothèque";
}
function liensInternes(racine) {
  racine.querySelectorAll("a.lien[href]").forEach(a => {
    const h = a.getAttribute("href");
    if (/script\.google|vue=registre/.test(h) && h.includes("#")) { a.setAttribute("href", "#/a/" + h.split("#").pop()); a.removeAttribute("target"); a.dataset.id = h.split("#").pop(); }
  });
  racine.querySelectorAll("a.lien[data-livre]").forEach(a => a.setAttribute("href", "#/b/" + (a.dataset.chap ? "lire/" + a.dataset.livre + "/" + a.dataset.chap : "livre/" + a.dataset.livre)));
}

/* ---------- rubrique latérale ---------- */
function cote(courante) {
  const d = B.data;
  let h = `<nav class="sommaire bib-nav" aria-label="Alcôves"><label class="bib-filtre"><input type="checkbox" data-bib="filtre" ${B.filtre ? "checked" : ""}> Seulement ce que ${esc(d.pj.nom)} peut lire</label><ol>`;
  d.alcoves.forEach(al => {
    const ls = parAlcove(al.id).filter(l => !B.filtre || l.n > 0);
    h += `<li><a class="${courante === al.id ? "on" : ""}" href="${lienB("alcove/" + encodeURIComponent(al.id))}"><b class="lettre">${esc(al.id)}</b> ${esc(al.nom)} <span class="muted">${ls.length}</span></a></li>`;
  });
  return h + `</ol></nav>`;
}

/* ---------- accueil de la Bibliothèque ---------- */
function accueil() {
  const d = B.data, lis = d.livres.filter(l => l.n > 0).length, avant = d.livres.filter(l => l.enAvant);
  R().titrePage("Bibliothèque");
  let h = `<div class="art-cadre">${cote("")}<div class="article bib-pierre">
    <p class="ariane"><a href="#/">Accueil</a> › Bibliothèque</p>
    <h1>Bibliothèque des Archives</h1>
    <p class="sous">${d.livres.length} livre${d.livres.length > 1 ? "s" : ""}, dont ${lis} que ${esc(d.pj.nom)} peut lire.</p>
    <p class="langues-pj">${esc(d.pj.nom)} lit ${d.pj.langues.map(k => `<span>${cachet(k, 16)} ${esc(langue(k).nom)}</span>`).join("")}</p>`;
  if (d.edit && d.edit.texte) h += `<blockquote class="edit"><p>${esc(d.edit.texte)}</p>${d.edit.signature ? `<footer>— ${esc(d.edit.signature)}</footer>` : ""}</blockquote>`;
  if (d.reprendre.length) h += `<h2 class="bib-h2">Reprendre</h2><ul class="bib-lignes">${d.reprendre.map(x => { const l = resume(x.id); return l ? `<li><a href="${lienB("lire/" + encodeURIComponent(x.id) + "/" + encodeURIComponent(x.chap))}">${titreHTML(l)}</a>${prog(x.prog)}</li>` : ""; }).join("")}</ul>`;
  h += `<h2 class="bib-h2">Les alcôves</h2><div class="portails">${d.alcoves.map(al => { const ls = parAlcove(al.id), n = ls.filter(l => l.n > 0).length;
    return `<a class="portail" href="${lienB("alcove/" + encodeURIComponent(al.id))}"><span class="pn"><b class="lettre">${esc(al.id)}</b> ${esc(al.nom)}</span><span class="pd">${esc(al.desc || "")}</span><span class="pc">${ls.length} livre${ls.length > 1 ? "s" : ""} · ${n} lisible${n > 1 ? "s" : ""}</span></a>`; }).join("")}</div>`;
  if (avant.length) h += `<h2 class="bib-h2">Mis en avant par les archivistes</h2><ul class="bib-lignes">${avant.map(l => `<li><a href="${lienB("livre/" + encodeURIComponent(l.id))}">${titreHTML(l)}</a>${l.accroche || !l.n ? `<span class="muted petit">${esc(l.accroche || "Vous ne savez pas le lire.")}</span>` : ""}</li>`).join("")}</ul>`;
  if (d.depuis.length) h += `<h2 class="bib-h2">Depuis votre dernière visite</h2><ul class="bib-lignes">${d.depuis.filter(x => x.aile === "Bibliothèque").map(x => `<li>${x.livre ? `<a href="${lienB("livre/" + encodeURIComponent(x.livre))}">${titreHTML(resume(x.livre) || {titre: x.titre})}</a>` : ""}<span class="muted petit">${esc(x.texte)}</span></li>`).join("")}</ul>`;
  vue().innerHTML = h + `</div></div>`;
}

/* ---------- une alcôve ---------- */
function alcove(id) {
  const d = B.data, al = d.alcoves.find(a => a.id === id);
  if (!al) return accueil();
  R().titrePage(al.nom);
  const ordre = {cote: () => 0, lisibles: (a, b) => (b.tot ? b.n / b.tot : 0) - (a.tot ? a.n / a.tot : 0),
    langue: (a, b) => langue(a.langue).nom.localeCompare(langue(b.langue).nom, "fr"), titre: (a, b) => (a.faux ? "~" : a.titre).localeCompare(b.faux ? "~" : b.titre, "fr")};
  const ls = parAlcove(id).filter(l => !B.filtre || l.n > 0).slice().sort(ordre[B.tri]);
  vue().innerHTML = `<div class="art-cadre">${cote(id)}<div class="article bib-pierre">
    <p class="ariane"><a href="#/">Accueil</a> › <a href="#/b">Bibliothèque</a> › Alcôve ${esc(al.id)}</p>
    <h1>${esc(al.nom)}</h1>${al.desc ? `<p class="sous">${esc(al.desc)}</p>` : ""}
    <p class="bib-tri"><label>Trier par <select data-bib="tri">${[["cote", "cote"], ["lisibles", "lisibles d’abord"], ["langue", "langue"], ["titre", "titre"]].map(([v, t]) => `<option value="${v}" ${B.tri === v ? "selected" : ""}>${t}</option>`).join("")}</select></label></p>
    <ul class="bib-livres">${ls.map(l => `<li class="${l.n ? "" : "illisible"}"><a href="${lienB("livre/" + encodeURIComponent(l.id))}"><span class="cote">${esc(l.cote)}</span>${cachet(l.langue, 20)}<span class="x"><span class="tt">${titreHTML(l)}</span><span class="au">${l.faux ? "auteur illisible" : esc(l.auteur || "")}${l.date ? (l.auteur || l.faux ? " · " : "") + esc(l.date) : ""}</span>${l.prog ? prog(l.prog) : ""}</span><span class="st">${esc(l.etat)}</span></a></li>`).join("")
      || `<li class="muted" style="padding:14px 0">${B.filtre ? "Rien que vous puissiez lire ici." : "Aucun livre dans cette alcôve pour l’instant."}</li>`}</ul></div></div>`;
}

/* ---------- fiche d'un livre ---------- */
async function livre(id) {
  if (!resume(id)) return erreur(new Error("Ce livre n’est pas (ou plus) dans les rayons."));
  if (!B.livres[id]) attente();
  try { B.livres[id] = await api("livre", {livre: id}); } catch (e) { if (!B.livres[id]) return erreur(e); }
  if (!location.hash.startsWith("#/b/livre/")) return;
  const l = B.livres[id], lg = langue(l.langue);
  R().titrePage(l.faux ? "Livre illisible" : l.titre.replace(/<[^>]+>/g, ""));
  vue().innerHTML = `<div class="art-cadre">${cote(l.alcove)}<div class="article bib-pierre">
    <p class="ariane"><a href="#/">Accueil</a> › <a href="#/b">Bibliothèque</a> › <a href="${lienB("alcove/" + encodeURIComponent(l.alcove))}">Alcôve ${esc(l.alcove)}</a> · ${esc(TYPES[l.type] || l.type)} · ${esc(l.cote)}</p>
    <h1>${titreHTML(l)}</h1>${l.sous ? `<p class="sous">${esc(l.sous)}</p>` : ""}
    <p class="bib-meta">${l.faux ? "<span>Auteur illisible</span>" : l.auteur ? `<span>${esc(l.auteur)}</span>` : ""}${l.date ? `<span>${esc(l.date)}</span>` : ""}
      <span>${cachet(l.langue, 18)} ${esc(lg.nom)}${l.restreint ? " · texte " + esc(RENDUS[l.restreint] || "") : ""}</span><span>Lisible par ${l.lecteurs.length ? l.lecteurs.map(esc).join(", ") : "personne"}</span></p>
    ${l.rumeur ? `<div class="rumeur"><b>Ce que l’on en dit</b><p>${esc(l.rumeur)}</p></div>` : ""}
    ${l.q4 ? `<p class="q4">${esc(l.q4)}</p>` : ""}
    ${l.pourquoi ? `<p class="muted petit">${esc(l.pourquoi)}.</p>` : ""}
    <h2 class="bib-h2">Table des matières</h2>
    ${l.chapitres.length ? `<ol class="tdm">${l.chapitres.map(c => `<li class="${c.ok ? "" : "illisible"}"><span class="num">${c.num}</span><a class="${c.ok ? "" : lgClasse(l.langue)}" href="${lienB("lire/" + encodeURIComponent(l.id) + "/" + encodeURIComponent(c.id))}">${c.titre}</a><span class="st">${esc(c.etat)}</span></li>`).join("")}</ol>` : `<p class="muted">Ce livre n’a pas encore de pages.</p>`}
    ${l.chapitres.length ? `<p style="margin-top:24px;display:flex;flex-wrap:wrap;gap:14px;align-items:center"><a class="btn" href="${lienB("lire/" + encodeURIComponent(l.id) + "/" + encodeURIComponent(l.position ? l.position.chap : l.chapitres[0].id))}">${l.position ? "Reprendre — chapitre " + l.position.num : "Ouvrir le livre"}</a>${l.prog ? `<span class="muted">lu à ${Math.round(l.prog * 100)} %</span>` : ""}</p>` : ""}
  </div></div>`;
}

/* ---------- liseuse ---------- */
async function lecture(id, chap) {
  if (!resume(id)) return erreur(new Error("Ce livre n’est pas (ou plus) dans les rayons."));
  if (!B.chap || B.chap.livre !== id || B.chap.chap !== chap) {
    attente("On tourne les pages…", true);
    try { B.chap = await api("chapitre", {livre: id, chap: chap || ""}); } catch (e) { return erreur(e); }
  }
  if (!location.hash.startsWith("#/b/lire/" + encodeURIComponent(id)) && !location.hash.startsWith("#/b/lire/" + id)) return;
  const c = B.chap;
  if (c.chap !== chap) history.replaceState(null, "", "#/b/lire/" + encodeURIComponent(id) + "/" + encodeURIComponent(c.chap));
  R().titrePage((c.ok ? c.titre : "Chapitre " + c.num).replace(/<[^>]+>/g, ""));
  const rtl = c.sens === "rtl", vert = c.sens === "vertical";
  const cls = ["texte-livre", c.ok ? "" : lgClasse(c.langue), rtl ? "rtl" : "", vert ? "vertical" : ""].filter(Boolean).join(" ");
  let nav = `<nav class="sommaire bib-nav" aria-label="Sommaire du livre"><a class="retour" href="${lienB("livre/" + encodeURIComponent(c.livre))}">← ${c.livreTitre}</a><ol>`;
  c.sommaire.forEach(s => {
    nav += `<li><a class="${s.id === c.chap ? "on" : ""} ${s.ok ? "" : "sc"}" href="${lienB("lire/" + encodeURIComponent(c.livre) + "/" + encodeURIComponent(s.id))}"><span class="num">${s.num}</span> <span class="${s.ok ? "" : lgClasse(c.langue)}">${s.titre}</span></a></li>`;
    if (s.id === c.chap && c.ok) c.sous.forEach((t, k) => nav += `<li class="sous"><a href="#sp${k}" data-sous="${k}">${t}</a></li>`);
  });
  nav += `</ol>`;
  if (c.marques.length) nav += `<p class="rubrique" style="margin-top:18px">Marque-pages</p><ol>${c.marques.map((m, k) => `<li class="marque"><a href="#" data-marque="${k}">❧ ${esc(m.nom)}</a><button type="button" data-retirer="${k}" aria-label="Retirer ce marque-page">×</button></li>`).join("")}</ol>`;
  nav += `</nav>`;
  vue().innerHTML = `<div class="barre-lecture"><i id="bib-prog"></i></div><div class="art-cadre">${nav}<article class="liseuse ${c.abime ? "abime" : ""}">
    <div class="lis-tete"><span>Chapitre ${c.num} sur ${c.numTot}</span><span class="lis-outils"><button type="button" data-taille="-1" aria-label="Texte plus petit">A−</button><button type="button" data-taille="1" aria-label="Texte plus grand">A+</button><button type="button" data-bib="marquer" aria-label="Poser un marque-page">❧</button></span></div>
    ${c.note ? `<p class="lis-note ${c.ok ? "ok" : ""}">${esc(c.note)}${c.rumeur ? `<span>On en dit : ${esc(c.rumeur)}</span>` : ""}</p>` : ""}
    <h1 class="lis-titre ${c.ok ? "" : lgClasse(c.langue)}" ${rtl ? 'dir="rtl"' : ""}>${c.titre}</h1>
    <div class="${cls}" id="texte" ${rtl ? 'dir="rtl"' : ""}>${c.html || '<p class="muted">Page blanche.</p>'}</div>
    <div class="lis-pied"><a class="${c.prec ? "" : "off"}" href="${c.prec ? lienB("lire/" + encodeURIComponent(c.livre) + "/" + encodeURIComponent(c.prec)) : "#"}">← Chapitre ${c.numPrec}</a><button type="button" data-bib="lien">Copier le lien de ce chapitre</button><a class="${c.suiv ? "" : "off"}" href="${c.suiv ? lienB("lire/" + encodeURIComponent(c.livre) + "/" + encodeURIComponent(c.suiv)) : "#"}">Chapitre ${c.numSuiv} →</a></div>
  </article></div>`;
  liensInternes($("#texte"));
  const cible = B.cible; B.cible = null;
  requestAnimationFrame(() => {
    if (cible && cible.q && surligner(cible.q)) return;
    if (cible && cible.ratio != null) return placer(cible.ratio);
    if (c.position > 0.02) placer(c.position); else window.scrollTo(0, 0);
  });
  position(c.position || 0, true);
}
function ratio() {
  const t = $("#texte"); if (!t) return 0;
  if (t.classList.contains("vertical")) { const m = t.scrollWidth - t.clientWidth; return m <= 0 ? 1 : Math.min(1, Math.abs(t.scrollLeft) / m); }
  const top = t.getBoundingClientRect().top + window.scrollY, h = t.offsetHeight - window.innerHeight * .6;
  return h <= 0 ? 1 : Math.min(1, Math.max(0, (window.scrollY + window.innerHeight * .3 - top) / h));
}
function placer(r) {
  const t = $("#texte"); if (!t) return;
  if (t.classList.contains("vertical")) { t.scrollLeft = -r * (t.scrollWidth - t.clientWidth); return; }
  const top = t.getBoundingClientRect().top + window.scrollY, h = t.offsetHeight - window.innerHeight * .6;
  window.scrollTo({top: Math.max(0, top - window.innerHeight * .3 + r * Math.max(0, h))});
}
let posEnAttente = null, posMinuteur = null;
function position(r, vite) {
  if (!B.chap) return;
  posEnAttente = {livre: B.chap.livre, chap: B.chap.chap, r};
  clearTimeout(posMinuteur); posMinuteur = setTimeout(envoyerPosition, vite ? 400 : 3000);
}
function envoyerPosition() {
  if (!posEnAttente) return;
  const p = posEnAttente; posEnAttente = null;
  api("position", {livre: p.livre, chap: p.chap, r: Math.round(p.r * 1000) / 1000}).catch(() => {});
  const l = resume(p.livre);
  if (l && B.chap) {
    l.prog = Math.min(1, (B.chap.index + p.r) / B.chap.tot);
    B.data.reprendre = [{id: p.livre, titre: l.titre, chap: p.chap, prog: l.prog}].concat(B.data.reprendre.filter(x => x.id !== p.livre)).slice(0, 4);
  }
  delete B.livres[p.livre];
}
function suivre() {
  if (!location.hash.startsWith("#/b/lire/") || !B.chap) return;
  const r = ratio(), b = $("#bib-prog"); if (b) b.style.width = Math.round(r * 100) + "%";
  position(r);
}
window.addEventListener("scroll", suivre, {passive: true});
document.addEventListener("scroll", e => { if (e.target && e.target.id === "texte") suivre(); }, true);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") envoyerPosition(); });
function surligner(q) {
  const t = $("#texte"); if (!t || !q) return false;
  const plier = s => s.split("").map(c => c.normalize("NFD").charAt(0).toLowerCase()).join("");
  const qq = plier(q), w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    const k = plier(n.data).indexOf(qq);
    if (k >= 0) { const r = document.createRange(); r.setStart(n, k); r.setEnd(n, k + q.length); const m = document.createElement("mark"); r.surroundContents(m); m.scrollIntoView({block: "center"}); return true; }
  }
  return false;
}
async function marquer() {
  const c = B.chap; if (!c) return;
  try { await api("marque", {livre: c.livre, chap: c.chap, r: Math.round(ratio() * 1000) / 1000}); const n = await api("chapitre", {livre: c.livre, chap: c.chap}); c.marques = n.marques; garderDefil(() => lecture(c.livre, c.chap)); R().toast("Marque-page posé."); }
  catch (e) { R().toast(e.message || "Impossible de poser le marque-page."); }
}
async function retirer(k) {
  const c = B.chap, m = c && c.marques[k]; if (!m) return;
  try { await api("marque", {livre: c.livre, chap: m.chap, r: m.r, suppr: "1"}); c.marques.splice(k, 1); garderDefil(() => lecture(c.livre, c.chap)); }
  catch (e) { R().toast(e.message || "Impossible de retirer le marque-page."); }
}
function garderDefil(f) { const y = window.scrollY; f(); requestAnimationFrame(() => window.scrollTo(0, y)); }
function taille(d) {
  const r = document.documentElement, v = parseFloat(getComputedStyle(r).getPropertyValue("--taille")) || 19;
  const t = Math.min(26, Math.max(15, v + d)); r.style.setProperty("--taille", t + "px"); stocker("bib_taille", String(t));
}
{ const t = lire("bib_taille"); if (t) document.documentElement.style.setProperty("--taille", t + "px"); }

/* ---------- recherche dans le texte des livres ---------- */
async function recherche(q) {
  R().titrePage("Recherche dans la Bibliothèque");
  vue().innerHTML = `<div class="cadre"><div class="article bib-pierre" style="max-width:900px;margin:0 auto"><p class="ariane"><a href="#/b">Bibliothèque</a> › Recherche</p><h1>« ${esc(q)} »</h1><p class="sous">Les archivistes fouillent les rayons…</p></div></div>`;
  let res;
  try { res = await api("recherche", {q}); } catch (e) { return erreur(e); }
  if (decodeURIComponent(location.hash) !== "#/b/recherche/" + q) return;
  B.recherche = q;
  vue().innerHTML = `<div class="cadre"><div class="article bib-pierre" style="max-width:900px;margin:0 auto"><p class="ariane"><a href="#/b">Bibliothèque</a> › Recherche</p><h1>« ${esc(q)} »</h1>
    <p class="sous">Seuls les chapitres que ${esc(B.data.pj.nom)} sait lire sont fouillés.</p>
    <ul class="bib-lignes res">${res.map(r => `<li><a href="${lienB("livre/" + encodeURIComponent(r.id))}">${titreHTML(r)}</a>${r.extraits.map(x => `<a class="ex" href="${lienB("lire/" + encodeURIComponent(r.id) + "/" + encodeURIComponent(x.chap))}" data-cherche="${esc(q)}">Chapitre ${x.num} — …${esc(x.avant)}<mark>${esc(x.trouve)}</mark>${esc(x.apres)}…</a>`).join("")}</li>`).join("") || `<li class="muted">Rien de tel, ou rien que vous sachiez lire.</li>`}</ul></div></div>`;
}

/* ---------- routage (appelé par registre.js pour #/b/…) ---------- */
async function route(arg) {
  R().menuActif("bib");
  if (!arg || !arg.startsWith("lire/")) envoyerPosition();
  if (!B.cle) return sansCle(false);
  if (!B.data) attente();
  try { await chargerEtat(false); } catch (e) { return erreur(e); }
  const [p, a, b] = String(arg || "").split("/");
  const d = s => decodeURIComponent(s || "");
  if (p === "alcove") alcove(d(a));
  else if (p === "livre") await livre(d(a));
  else if (p === "lire") return lecture(d(a), d(b));
  else if (p === "recherche") await recherche(String(arg).slice(10));
  else accueil();
  window.scrollTo(0, 0);
}

/* ---------- pour l'accueil et la recherche du Registre ---------- */
async function blocAccueil(el) {
  if (!B.cle || !el) return;
  let d; try { d = await chargerEtat(false); } catch (e) { return; }
  if (!d || !document.body.contains(el)) return;
  const lis = d.livres.filter(l => l.n > 0).length;
  el.innerHTML = `<div class="entre"><h2 class="h-section" style="margin:0">La Bibliothèque de ${esc(d.pj.nom)}</h2><a href="#/b">Entrer dans la Bibliothèque →</a></div>
    <div class="deux" style="margin-top:16px"><div class="boite"><p class="rubrique">Reprendre</p>${d.reprendre.length ? `<ul class="bib-lignes">${d.reprendre.map(x => { const l = resume(x.id); return l ? `<li><a href="${lienB("lire/" + encodeURIComponent(x.id) + "/" + encodeURIComponent(x.chap))}">${titreHTML(l)}</a>${prog(x.prog)}</li>` : ""; }).join("")}</ul>` : `<p class="muted petit">${d.livres.length} livres en rayon, dont ${lis} que ${esc(d.pj.nom)} peut lire.</p>`}</div>
    <div class="boite"><p class="rubrique">Depuis votre dernière visite</p>${d.depuis.filter(x => x.aile === "Bibliothèque").length ? `<ul class="bib-lignes">${d.depuis.filter(x => x.aile === "Bibliothèque").map(x => `<li>${x.livre ? `<a href="${lienB("livre/" + encodeURIComponent(x.livre))}">${titreHTML(resume(x.livre) || {titre: x.titre})}</a>` : ""}<span class="muted petit">${esc(x.texte)}</span></li>`).join("")}</ul>` : `<p class="muted petit">Rien de nouveau.</p>`}</div></div>
    ${d.edit && d.edit.texte ? `<blockquote class="edit" style="margin-top:20px"><p>${esc(d.edit.texte)}</p>${d.edit.signature ? `<footer>— ${esc(d.edit.signature)}</footer>` : ""}</blockquote>` : ""}`;
}
function livresPour(q) {
  if (!B.data) return [];
  const n = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const k = n(q).trim(); if (k.length < 2) return [];
  return B.data.livres.filter(l => !l.faux && (n(l.titre.replace(/<[^>]+>/g, "")).includes(k) || n(l.auteur).includes(k))).slice(0, 6);
}

/* ---------- clics ---------- */
document.addEventListener("click", e => {
  const t = e.target.closest("[data-bib],[data-taille],[data-marque],[data-retirer],[data-sous],[data-cherche]");
  if (!t) return;
  if (t.dataset.taille) { e.preventDefault(); return taille(Number(t.dataset.taille)); }
  if (t.dataset.marque) { e.preventDefault(); const m = B.chap.marques[Number(t.dataset.marque)]; if (m.chap === B.chap.chap) placer(m.r); else { B.cible = {ratio: m.r}; location.hash = "#/b/lire/" + encodeURIComponent(B.chap.livre) + "/" + encodeURIComponent(m.chap); } return; }
  if (t.dataset.retirer) { e.preventDefault(); return retirer(Number(t.dataset.retirer)); }
  if (t.dataset.sous) { e.preventDefault(); const el = document.getElementById("sp" + t.dataset.sous); if (el) el.scrollIntoView({behavior: "smooth"}); return; }
  if (t.dataset.cherche) { B.cible = {q: t.dataset.cherche}; B.chap = null; return; }
  const k = t.dataset.bib;
  if (k === "marquer") { e.preventDefault(); marquer(); }
  else if (k === "lien") { e.preventDefault(); const u = lienDirect(B.chap.livre, B.chap.chap); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => R().toast("Lien copié : chaque joueur le verra selon sa propre carte."), () => R().toast(u)); }
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.bib === "filtre") { B.filtre = t.checked; stocker("bib_filtre", B.filtre ? "1" : null); route(location.hash.replace(/^#\/b\/?/, "")); }
  else if (t.dataset.bib === "tri") { B.tri = t.value; route(location.hash.replace(/^#\/b\/?/, "")); }
  else if (t.dataset.bib === "voir") { voirComme(t.value); }
});
document.addEventListener("keydown", e => {
  if (!location.hash.startsWith("#/b/lire/") || !B.chap || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (!document.getElementById("recherche").hidden || !document.getElementById("vision").hidden) return;
  if (e.key === "ArrowRight" && B.chap.suiv) location.hash = "#/b/lire/" + encodeURIComponent(B.chap.livre) + "/" + encodeURIComponent(B.chap.suiv);
  if (e.key === "ArrowLeft" && B.chap.prec) location.hash = "#/b/lire/" + encodeURIComponent(B.chap.livre) + "/" + encodeURIComponent(B.chap.prec);
});

/* ---------- MJ : voir la Bibliothèque comme un PJ ---------- */
function voirComme(cle) {
  if (cle) sessionStorage.setItem("bib_voir", cle); else sessionStorage.removeItem("bib_voir");
  B.cle = cle || lire("bib_pj") || ""; B.data = null; B.livres = {}; B.chap = null; majEntete();
  if (location.hash.startsWith("#/b")) route(location.hash.replace(/^#\/b\/?/, ""));
}
function choixMj(persos) {
  if (!persos || !persos.length) return "";
  return `<label>Voir la Bibliothèque comme <select data-bib="voir"><option value="">—</option>${persos.map(p => `<option value="${esc(p.cle)}" ${p.cle === B.cle ? "selected" : ""}>${esc(p.nom)}</option>`).join("")}</select></label>`;
}

window.BIB = {route, blocAccueil, livresPour, titreHTML, choixMj, actif: () => !!URL_API, cle: () => B.cle,
  lienLivre: (id, chap) => "#/b/" + (chap ? "lire/" + encodeURIComponent(id) + "/" + encodeURIComponent(chap) : "livre/" + encodeURIComponent(id))};
})();
