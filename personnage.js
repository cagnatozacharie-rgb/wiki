/* =====================================================================
   ATELIER DE PERSONNAGE — règles v2 des Arcanes
   Données lues en direct dans le « Codex Arcana V2 » (config.js : codex).
   #/personnage?d=… : les choix sont gardés dans le lien.
   ===================================================================== */
(function () {
"use strict";
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’‘]/g, "'").trim();
const $ = (s, r) => (r || document).querySelector(s);
const sgn = n => (n >= 0 ? "+" : "−") + Math.abs(n);

/* ---------- règles v2 (doc « Arcanes — Règles v2 ») ---------- */
const STATS = ["FOR", "DEX", "CON", "INT", "SAG", "CHA"];
const NOMS_STATS = {FOR: "Force", DEX: "Dextérité", CON: "Constitution", INT: "Intelligence", SAG: "Sagesse", CHA: "Charisme"};
const DOMAINES = {
  Aegis: {mv: 5, forte: "CON", faible: "DEX", bonus: "Défense +2 (CA)", malus: "Discrétion −2", adj: {comp: {"Discrétion": -2}, ca: 2}},
  Arcana: {mv: 5, forte: "INT", faible: "CHA", bonus: "Connaissance +2 (Arcanes, Histoire)", malus: "Persuasion −2", adj: {comp: {"Arcanes": 2, "Histoire": 2, "Persuasion": -2}}},
  Morphos: {mv: 6, forte: "DEX", faible: "CHA", bonus: "Esquive +2 (sauvegardes de DEX)", malus: "Confiance −2 (Intuition)", adj: {sauv: {DEX: 2}, comp: {"Intuition": -2}}},
  Tempus: {mv: 5, forte: "INT", faible: "CON", bonus: "Stratégie +2 (initiative)", malus: "Dégâts physiques −2", adj: {init: 2, degats: -2}},
  Thyraios: {mv: 5, forte: "FOR", faible: "SAG", bonus: "Dégâts +2 (armes)", malus: "Contrôle de soi −2 (sauvegardes de SAG)", adj: {degats: 2, sauv: {SAG: -2}}},
  Umbra: {mv: 6, forte: "SAG", faible: "FOR", bonus: "Discrétion +2", malus: "Endurance −2 (sauvegardes de CON)", adj: {comp: {"Discrétion": 2}, sauv: {CON: -2}}}
};
const COMPETENCES = {FOR: ["Athlétisme"], DEX: ["Acrobaties", "Discrétion", "Escamotage"],
  INT: ["Arcanes", "Histoire", "Investigation", "Nature", "Cultes", "Politique & Étiquette"],
  SAG: ["Dressage", "Intuition", "Médecine", "Perception", "Survie"], CHA: ["Intimidation", "Persuasion", "Représentation", "Tromperie"]};
const TOUTES_COMP = STATS.flatMap(s => (COMPETENCES[s] || []).map(c => ({c, s})));
const PALIERS = [4, 8, 12, 16];          // +1 à un modificateur
const PALIER_19 = 19;                     // proposition : +1 à deux modificateurs
const ROM = ["", "I", "II", "III", "IV", "V"];
const bornes = (st, dom) => { const D = DOMAINES[dom]; if (!D) return [-1, 3]; return st === D.forte ? [0, 5] : st === D.faible ? [-2, 2] : [-1, 3]; };
const maitrise = n => 2 + Math.floor((Math.max(1, n) - 1) / 4);
const cases = n => n <= 6 ? 2 * n : Math.min(15, 12 + n - 6);
const deVie = con => con <= -1 ? 6 : con <= 1 ? 8 : con <= 3 ? 10 : 12;

/* ---------- lecture du Codex ---------- */
const ONGLETS = {ecoles: "Écoles", voiesEcole: "Voies d'École", alleg: "Allégeances", voiesAlleg: "Voies d'Allégeance",
  origines: "Origines", voiesOrigine: "Voies d'Origine", sorts: "Sorts", talents: "Talents"};
let CODEX = null, CHARGE = null;
async function chargerCodex(force) {
  const R = window.REG, id = (window.REGISTRE_CONFIG || {}).codex;
  if (!id) throw new Error("L'identifiant du Codex Arcana V2 manque dans config.js (codex).");
  if (!force) { try { const c = JSON.parse(localStorage.getItem("codex_v2") || "null"); if (c && Date.now() - c.t < 6e5) return c.d; } catch (e) {} }
  const d = {};
  await Promise.all(Object.entries(ONGLETS).map(async ([k, nom]) => {
    let rep, t;
    try { rep = await fetch(`https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(nom)}`); t = await rep.text(); }
    catch (e) { throw new Error("Le Codex Arcana V2 n'est pas lisible par le site. Dans Google Sheets, ouvre le Codex, clique sur « Partager » puis choisis « Tous les utilisateurs disposant du lien » (lecteur)."); }
    if (!rep.ok || /^\s*</.test(t)) throw new Error("Le Codex Arcana V2 n'est pas lisible. Est-il partagé « Tous les utilisateurs disposant du lien » ?");
    d[k] = R.objets(R.csv(t));
  }));
  try { localStorage.setItem("codex_v2", JSON.stringify({t: Date.now(), d})); } catch (e) {}
  return d;
}
function preparer(d) {
  const ecoles = d.ecoles.filter(r => r["École"] && DOMAINES[r["Domaine"]] && norm(r["École"]) !== "ombres")
    .map(r => ({nom: r["École"], dom: r["Domaine"], stat: r["Stat d'école"], source: r["Source d'énergie"], regle: r["Règle spéciale"], imposee: r["Allégeance imposée"]}));
  const permis = (txt, ecole) => { const t = norm(txt); if (!t || t === "—" || t === "-") return false;
    if (t.indexOf("toutes sauf") === 0) return !t.slice(11).split(",").map(x => x.trim()).includes(norm(ecole));
    if (t.indexOf("toutes") === 0) return true; return t.split(",").map(x => x.trim()).includes(norm(ecole)); };
  const alleg = d.alleg.filter(r => r["Allégeance"] && norm(r["Accès"]) === "joueurs" && norm(r["Allégeance"]) !== "academies").map(r => {
    let br = String(r["Branches (une voie chacune)"] || "").replace(/\(.*\)/, "").split(",").map(x => x.trim()).filter(Boolean);
    if (!br.length) br = ["Voie unique"];
    const n = r["Allégeance"], cle = /^guilde/i.test(n) ? "Guildes" : /^acad/i.test(n) ? "Académies" : n;
    return {nom: n, type: r["Type"], branches: br, notes: r["Notes"] || "", ecoles: r["Écoles autorisées"] || "", cle, permis: e => permis(r["Écoles autorisées"], e)};
  });
  const voie = (rows, f) => rows.filter(f).map(r => ({rang: Number(r["Rang"]), opt: r["Option"] || "", cap: r["Capacité"] || "", effet: r["Effet"] || "", bonus: r["Bonus (fiche)"] || "", sorts: r["Sorts débloqués"] || ""})).sort((a, b) => a.rang - b.rang || a.opt.localeCompare(b.opt));
  const origines = d.origines.filter(r => r["Origine"]).map(r => ({nom: r["Origine"], comp: String(r["Compétences maîtrisées"] || "").split(",").map(x => x.trim()).filter(Boolean), desc: r["Description"] || ""}));
  const sorts = d.sorts.filter(r => r["Nom"] && r["École"] && norm(r["Statut"]) !== "rejete").map(r => ({nom: r["Nom"], ecole: r["École"], niv: ROM.indexOf(String(r["Niveau"]).trim()),
    dd: r["DD"], sat: r["Saturation"], inc: r["Incantation"], portee: r["Portée"], duree: r["Durée"], conc: r["Concentration"], jet: r["Jet"], dg: r["Dégâts / Soins"], effet: r["Effet"],
    ampli: r["Amplification (par degré : +2 DD, +1 Saturation)"], degres: r["Degrés max"], type: r["Type"]})).filter(s => s.niv > 0);
  const talents = d.talents.filter(r => r["Talent"]).map(r => ({nom: r["Talent"], cat: r["Catégorie"], pre: r["Prérequis"], effet: r["Effet"]}));
  return {ecoles, alleg, origines, sorts, talents,
    voieEcole: e => voie(d.voiesEcole, r => norm(r["École"]) === norm(e)),
    voieAlleg: (a, b) => voie(d.voiesAlleg, r => norm(r["Allégeance"]) === norm(a) && norm(r["Branche"]) === norm(b)),
    voieOrigine: o => voie(d.voiesOrigine, r => norm(r["Origine"]) === norm(o))};
}

/* ---------- état du personnage (gardé dans le lien) ---------- */
const VIDE = () => ({n: "", j: "", niv: 1, e: "", a: "", b: "", o: "", s: {FOR: 0, DEX: 0, CON: 0, INT: 0, SAG: 0, CHA: 0}, aug: {}, v: null, opt: {2: "A", 3: "A", 4: "A"}, c: ["", ""], so: [], t: [], notes: ""});
let P = VIDE();
const b64e = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64d = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/")))));
function lireEtat() {
  const h = location.hash, i = h.indexOf("?d=");
  if (i < 0) return VIDE();
  try { return Object.assign(VIDE(), b64d(h.slice(i + 3))); } catch (e) { return VIDE(); }
}
const ecrireEtat = () => history.replaceState(null, "", "#/personnage?d=" + b64e(P));

/* ---------- calculs ---------- */
function calculer(C) {
  const E = C.ecoles.find(x => x.nom === P.e), dom = E ? E.dom : "", D = DOMAINES[dom] || null;
  const niv = Math.min(20, Math.max(1, Number(P.niv) || 1)), pm = maitrise(niv), err = [], info = [];
  // caractéristiques
  const somme = STATS.reduce((t, s) => t + (Number(P.s[s]) || 0), 0);
  if (somme !== 5) err.push(`Répartition de départ : ${somme > 5 ? "trop" : "pas assez"} de points (${somme} au lieu de +5 au total).`);
  const mods = {};
  STATS.forEach(s => {
    const [mi, ma] = bornes(s, dom), v = Number(P.s[s]) || 0;
    if (v < mi || v > ma) err.push(`${NOMS_STATS[s]} ${sgn(v)} : hors des bornes du domaine (${sgn(mi)} à ${sgn(ma)}).`);
    if (v > 4) err.push(`${NOMS_STATS[s]} ${sgn(v)} : +4 au plus à la création.`);
    mods[s] = v;
  });
  const paliers = PALIERS.filter(p => p <= niv);
  paliers.forEach(p => { const s = P.aug[p]; if (STATS.includes(s)) mods[s]++; else err.push(`Niveau ${p} : choisis la caractéristique qui gagne +1.`); });
  if (niv >= PALIER_19) [P.aug["19a"], P.aug["19b"]].forEach((s, k) => { if (STATS.includes(s)) mods[s]++; else err.push(`Niveau 19 : choisis la ${k ? "seconde" : "première"} caractéristique qui gagne +1.`); });
  STATS.forEach(s => { const ma = Math.min(5, bornes(s, dom)[1]); if (mods[s] > ma) err.push(`${NOMS_STATS[s]} ${sgn(mods[s])} : dépasse le maximum du domaine (${sgn(ma)}).`); });
  // voies
  const total = cases(niv);
  let v = P.v && typeof P.v === "object" ? P.v : null;
  if (!v || v.e + v.a + v.o !== total) { v = {e: 0, a: 0, o: 0}; for (let k = 0; k < total; k++) { const ordre = ["e", "a", "o"]; const m = Math.min(v.e, v.a, v.o); const x = ordre.find(y => v[y] === m); v[x]++; } P.v = v; }
  const rangs = [v.e, v.a, v.o];
  if (Math.max(...rangs) - Math.min(...rangs) > 1) err.push("Voies : il faut finir un rang dans les trois voies avant d'en commencer un autre.");
  if (rangs.some(r => r > 5)) err.push("Voies : 5 rangs au plus par voie.");
  const nivSort = Math.min(5, Math.max(...rangs));
  // école, allégeance, origine
  if (!E) err.push("Choisis une école.");
  const A = C.alleg.find(x => x.nom === P.a);
  if (E && E.imposee && (!A || norm(A.nom).indexOf(norm(E.imposee.split("(")[0])) < 0)) err.push(`L'école ${E.nom} impose l'allégeance : ${E.imposee}.`);
  if (!A) err.push("Choisis une allégeance.");
  else if (E && !A.permis(E.nom)) err.push(`${A.nom} n'accepte pas les mages de ${E.nom}.`);
  if (A && !A.branches.includes(P.b)) err.push("Choisis une branche d'allégeance.");
  if (A && P.b === "Prêtre des Marées" && E && E.nom !== "Divination") err.push("La branche Prêtre des Marées est réservée aux mages de Divination.");
  const O = C.origines.find(x => x.nom === P.o);
  if (!O) err.push("Choisis une origine.");
  // compétences
  const maitrisees = new Set(O ? O.comp : []);
  ["Allégeance", "École"].forEach((src, k) => { const c = P.c[k]; if (!c) err.push(`Choisis la compétence apportée par ton ${src === "École" ? "école" : "allégeance"}.`); else if (maitrisees.has(c)) err.push(`${c} est déjà maîtrisée : choisis une autre compétence pour ${src === "École" ? "l'école" : "l'allégeance"}.`); else maitrisees.add(c); });
  const adj = (D && D.adj) || {};
  const comp = TOUTES_COMP.map(({c, s}) => ({c, s, m: maitrisees.has(c), v: mods[s] + (maitrisees.has(c) ? pm : 0) + ((adj.comp || {})[c] || 0)}));
  const sauv = STATS.map(s => ({s, v: mods[s] + ((adj.sauv || {})[s] || 0)}));
  // santé
  const dv = deVie(mods.CON), pv = Math.max(1, dv + mods.CON) + (niv - 1) * Math.max(1, Math.floor(dv / 2) + 1 + mods.CON), nbDv = Math.max(1, Math.ceil(niv / 2) + mods.CON);
  // sorts
  const maxSorts = niv + 2, dispo = E ? C.sorts.filter(s => norm(s.ecole) === norm(E.nom) && s.niv <= nivSort) : [];
  const choisis = P.so.filter(n => dispo.some(s => s.nom === n));
  if (choisis.length > maxSorts) err.push(`Sorts : ${choisis.length} choisis pour ${maxSorts} permis.`);
  const nI = choisis.filter(n => (dispo.find(s => s.nom === n) || {}).niv === 1).length;
  if (nI < Math.min(3, maxSorts) && dispo.some(s => s.niv === 1)) info.push("À la création, les 3 premiers sorts sont de niveau I.");
  if (E && !dispo.length) info.push(`Les sorts de ${E.nom} ne sont pas encore écrits dans le Codex.`);
  if (O && /dette/i.test(O.desc)) info.push("Origine : le personnage démarre avec une Dette.");
  if (O && /1 soupcon/i.test(norm(O.desc))) info.push("Origine : le personnage démarre avec 1 Soupçon.");
  if (O && /1 corruption/i.test(norm(O.desc))) info.push("Origine : le personnage démarre avec 1 Corruption.");
  const statE = E ? E.stat : "", jet = E ? mods[statE] + pm : null;
  return {E, D, dom, A, O, niv, pm, mods, paliers, total, v, nivSort, comp, sauv, dv, pv, nbDv, maxSorts, dispo, choisis, jet, dd: E ? 8 + pm + mods[statE] : null,
    init: mods.DEX + (adj.init || 0), err, info};
}

/* ---------- page ---------- */
async function rendrePersonnage() {
  const R = window.REG;
  R.menuActif("perso"); R.titrePage("Atelier de personnage");
  if (!CODEX) {
    R.vue().innerHTML = `<div class="cadre"><div class="boite"><h1 class="h-section">Atelier de personnage</h1><p class="muted">Ouverture du Codex Arcana…</p></div></div>`;
    try { CHARGE = CHARGE || chargerCodex(); CODEX = preparer(await CHARGE); }
    catch (e) { CHARGE = null; R.vue().innerHTML = `<div class="cadre"><div class="boite"><h1 class="h-section">Atelier de personnage</h1><p>${esc(e.message)}</p></div></div>`; return; }
    if (!/^#\/personnage/.test(location.hash)) return;
  }
  P = lireEtat();
  dessiner();
}
function dessiner() {
  const R = window.REG, C = CODEX, K = calculer(C);
  const opt = (val, txt, cur, dis) => `<option value="${esc(val)}" ${val === cur ? "selected" : ""} ${dis ? "disabled" : ""}>${esc(txt)}</option>`;
  const allegs = C.alleg.filter(a => !K.E || a.permis(K.E.nom));
  const statSel = (cle, val) => `<select data-aug="${cle}"><option value="">—</option>${STATS.map(s => opt(s, NOMS_STATS[s], val)).join("")}</select>`;
  const voieHtml = (titre, cle, liste, rang, choix) => `<div class="pv-voie"><div class="pv-voie-t"><b>${titre}</b>
      <span class="pv-pas"><button type="button" data-voie="${cle}" data-d="-1" aria-label="Retirer un rang">−</button><span>${rang} / 5</span><button type="button" data-voie="${cle}" data-d="1" aria-label="Ajouter un rang">+</button></span></div>
      ${liste.length ? `<ol class="pv-rangs">${[1, 2, 3, 4, 5].map(r => {
        const caps = liste.filter(x => x.rang === r); if (!caps.length) return "";
        const actif = r <= rang;
        if (choix && caps.length > 1) return `<li class="${actif ? "on" : ""}"><span class="pv-r">${ROM[r]}</span><div>${caps.map(c => `<label class="pv-opt"><input type="radio" name="opt${r}" value="${esc(c.opt)}" ${P.opt[r] === c.opt ? "checked" : ""}> <b>${esc(c.cap)}</b> <span>${esc(c.effet)}</span></label>`).join("")}</div></li>`;
        return `<li class="${actif ? "on" : ""}"><span class="pv-r">${ROM[r]}</span><div><b>${esc(caps[0].cap)}</b> <span>${esc(caps[0].effet)}</span></div></li>`;
      }).join("")}</ol>` : `<p class="muted petit">Cette voie n'est pas encore écrite dans le Codex.</p>`}</div>`;
  const vE = K.E ? C.voieEcole(K.E.nom) : [], vA = K.A ? C.voieAlleg(K.A.cle, /^acad/i.test(K.A.nom) ? "Académicien" : /^guilde/i.test(K.A.nom) ? "Guildien" : P.b) : [], vO = K.O ? C.voieOrigine(K.O.nom) : [];
  const parNiv = {}; K.dispo.forEach(s => (parNiv[s.niv] = parNiv[s.niv] || []).push(s));
  R.vue().innerHTML = `<div class="cadre perso">
    <div class="arm-tete"><div><h1 class="h-section" style="margin:0">Atelier de personnage</h1>
      <p class="muted" style="margin:6px 0 0">Selon les règles v2 des Arcanes et les données du Codex Arcana. Le lien de la page garde tous vos choix : envoyez-le au MJ.</p></div>
      <button type="button" class="btn-sec" id="pv-neuf">Recommencer</button></div>
    <div class="pv-corps">
      <form class="pv-form" onsubmit="return false">
        <section class="boite"><h2 class="rubrique">1 · Identité</h2><div class="pv-grille">
          <label class="at-champ"><span>Nom du personnage</span><input id="pv-n" maxlength="60" value="${esc(P.n)}"></label>
          <label class="at-champ"><span>Joueur</span><input id="pv-j" maxlength="40" value="${esc(P.j)}"></label>
          <label class="at-champ"><span>Niveau</span><select id="pv-niv">${Array.from({length: 20}, (x, i) => opt(String(i + 1), "Niveau " + (i + 1), String(K.niv))).join("")}</select></label>
        </div></section>
        <section class="boite"><h2 class="rubrique">2 · École et domaine</h2>
          <label class="at-champ"><span>École (fixe le domaine)</span><select id="pv-e"><option value="">— Choisir —</option>${C.ecoles.map(e => opt(e.nom, `${e.nom} (${e.dom}, ${e.stat})`, P.e)).join("")}</select></label>
          ${K.E ? `<p class="pv-note"><b>${esc(K.dom)}</b> · mouvement ${K.D.mv} m · ${esc(K.D.bonus)} · ${esc(K.D.malus)}<br>Stat d'école : ${NOMS_STATS[K.E.stat]} · Source : ${esc(K.E.source)}${K.E.regle ? `<br>${esc(K.E.regle)}` : ""}</p>` : ""}
        </section>
        <section class="boite"><h2 class="rubrique">3 · Caractéristiques</h2>
          <p class="pv-note">Répartissez <b>+5</b> en modificateurs (tout part de 0). Descendre une caractéristique sous 0 donne autant de points à mettre ailleurs. <b>+4</b> au plus à la création (règle proposée).</p>
          <div class="pv-stats">${STATS.map(s => { const [mi, ma] = bornes(s, K.dom); return `<div class="pv-stat"><span class="pv-sn" title="${NOMS_STATS[s]}">${s}</span>
            <span class="pv-pas"><button type="button" data-st="${s}" data-d="-1" aria-label="Baisser ${NOMS_STATS[s]}">−</button><b>${sgn(Number(P.s[s]) || 0)}</b><button type="button" data-st="${s}" data-d="1" aria-label="Monter ${NOMS_STATS[s]}">+</button></span>
            <span class="pv-b">${sgn(mi)} à ${sgn(ma)}</span>${K.paliers.length || K.niv >= 19 ? `<span class="pv-fin">final ${sgn(K.mods[s])}</span>` : ""}</div>`; }).join("")}</div>
          <p class="pv-reste">Points répartis : <b>${STATS.reduce((t, s) => t + (Number(P.s[s]) || 0), 0)}</b> / 5</p>
          ${K.paliers.length || K.niv >= 19 ? `<div class="pv-grille">${K.paliers.map(p => `<label class="at-champ"><span>Niveau ${p} : +1 à</span>${statSel(p, P.aug[p])}</label>`).join("")}${K.niv >= 19 ? `<label class="at-champ"><span>Niveau 19 : +1 à (proposé)</span>${statSel("19a", P.aug["19a"])}</label><label class="at-champ"><span>Niveau 19 : et +1 à</span>${statSel("19b", P.aug["19b"])}</label>` : ""}</div>` : ""}
        </section>
        <section class="boite"><h2 class="rubrique">4 · Allégeance et origine</h2><div class="pv-grille">
          <label class="at-champ"><span>Allégeance</span><select id="pv-a"><option value="">— Choisir —</option>${allegs.map(a => opt(a.nom, a.nom, P.a)).join("")}</select></label>
          <label class="at-champ"><span>Branche</span><select id="pv-b" ${K.A ? "" : "disabled"}><option value="">—</option>${(K.A ? K.A.branches : []).map(b => opt(b, b, P.b)).join("")}</select></label>
          <label class="at-champ"><span>Origine</span><select id="pv-o"><option value="">— Choisir —</option>${C.origines.map(o => opt(o.nom, o.nom, P.o)).join("")}</select></label>
        </div>
          ${K.A && K.A.notes ? `<p class="pv-note">${esc(K.A.notes)}</p>` : ""}${K.O ? `<p class="pv-note">${esc(K.O.desc)} <b>Compétences : ${esc(K.O.comp.join(", "))}.</b></p>` : ""}
        </section>
        <section class="boite"><h2 class="rubrique">5 · Compétences</h2>
          <p class="pv-note">L'origine en donne deux, l'allégeance et l'école une chacune, au choix (règle proposée).</p><div class="pv-grille">
          ${["Allégeance", "École"].map((src, k) => `<label class="at-champ"><span>Compétence de ${src === "École" ? "l'école" : "l'allégeance"}</span><select data-comp="${k}"><option value="">— Choisir —</option>${TOUTES_COMP.map(x => opt(x.c, `${x.c} (${x.s})`, P.c[k], K.O && K.O.comp.includes(x.c))).join("")}</select></label>`).join("")}
        </div></section>
        <section class="boite"><h2 class="rubrique">6 · Voies</h2>
          <p class="pv-note">${K.total} case${K.total > 1 ? "s" : ""} au niveau ${K.niv}. Il faut finir un rang dans les trois voies avant d'en commencer un nouveau. Commencer le rang X ouvre les sorts de niveau X.</p>
          ${voieHtml("Voie d'école" + (K.E ? " · " + esc(K.E.nom) : ""), "e", vE, K.v.e, true)}
          ${voieHtml("Voie d'allégeance" + (K.A ? " · " + esc(P.b || K.A.nom) : ""), "a", vA, K.v.a, false)}
          ${voieHtml("Voie d'origine" + (K.O ? " · " + esc(K.O.nom) : ""), "o", vO, K.v.o, false)}
          ${K.niv >= 9 ? `<p class="pv-note">Voie de prestige : faite sur mesure par le MJ à partir du niveau 9.</p>` : ""}
        </section>
        <section class="boite"><h2 class="rubrique">7 · Sorts</h2>
          <p class="pv-note">${K.maxSorts} sorts connus au niveau ${K.niv} (3 de niveau I à la création, puis 1 par niveau), parmi les niveaux ouverts : jusqu'au niveau ${ROM[K.nivSort]}. <b>${K.choisis.length} / ${K.maxSorts}</b></p>
          ${Object.keys(parNiv).sort().map(n => `<h3 class="pv-h3">Niveau ${ROM[n]} · DD ${8 + 2 * n}</h3><div class="pv-sorts">${parNiv[n].map(s => { const on = K.choisis.includes(s.nom), plein = K.choisis.length >= K.maxSorts && !on;
            return `<label class="pv-sort ${on ? "on" : ""} ${plein ? "plein" : ""}"><input type="checkbox" data-sort="${esc(s.nom)}" ${on ? "checked" : ""} ${plein ? "disabled" : ""}><span><b>${esc(s.nom)}</b> <i>${esc([s.inc, s.portee, s.duree].filter(Boolean).join(" · "))}</i><br>${esc(s.effet)}${s.dg && s.dg !== "—" ? ` <b>${esc(s.dg)}</b>` : ""}</span></label>`; }).join("")}</div>`).join("") || `<p class="muted petit">Choisissez d'abord une école.</p>`}
        </section>
        <section class="boite"><h2 class="rubrique">8 · Talents et notes</h2>
          <p class="pv-note">Les talents s'ajoutent quand le MJ les accorde.</p>
          <div class="pv-talents">${C.talents.map(t => `<label class="pv-opt"><input type="checkbox" data-talent="${esc(t.nom)}" ${P.t.includes(t.nom) ? "checked" : ""}> <b>${esc(t.nom)}</b> <span>${esc(t.effet)}${t.pre && t.pre !== "—" ? ` (prérequis : ${esc(t.pre)})` : ""}</span></label>`).join("")}</div>
          <label class="at-champ"><span>Notes (histoire, apparence, objectifs)</span><textarea id="pv-notes" rows="4" maxlength="2000">${esc(P.notes)}</textarea></label>
        </section>
      </form>
      <aside class="pv-fiche" id="pv-fiche">${fiche(K)}</aside>
    </div></div>`;
  brancher();
  ecrireEtat();
}
function fiche(K) {
  const ligne = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  const caps = [];
  if (K.E) CODEX.voieEcole(K.E.nom).filter(c => c.rang <= K.v.e && (c.opt === "Fixe" || c.opt === P.opt[c.rang] || !c.opt)).forEach(c => caps.push(["École", c]));
  if (K.A) CODEX.voieAlleg(K.A.cle, /^acad/i.test(K.A.nom) ? "Académicien" : /^guilde/i.test(K.A.nom) ? "Guildien" : P.b).filter(c => c.rang <= K.v.a).forEach(c => caps.push(["Allégeance", c]));
  if (K.O) CODEX.voieOrigine(K.O.nom).filter(c => c.rang <= K.v.o).forEach(c => caps.push(["Origine", c]));
  return `<div class="pv-f-tete"><h2>${esc(P.n || "Personnage sans nom")}</h2><p>${[K.E ? esc(K.E.nom) + " · " + esc(K.dom) : "", "niveau " + K.niv, P.j ? "joué par " + esc(P.j) : ""].filter(Boolean).join(" · ")}</p>
      <p class="muted">${[K.A ? esc(K.A.nom) + (P.b && P.b !== "Voie unique" ? " (" + esc(P.b) + ")" : "") : "", K.O ? esc(K.O.nom) : ""].filter(Boolean).join(" · ")}</p></div>
    ${K.err.length ? `<div class="pv-err"><b>À compléter</b><ul>${K.err.map(e => `<li>${esc(e)}</li>`).join("")}</ul></div>` : `<div class="pv-ok">Fiche conforme aux règles v2.</div>`}
    ${K.info.length ? `<ul class="pv-info">${K.info.map(e => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}
    <div class="pv-f-stats">${STATS.map(s => `<div><span>${s}</span><b>${sgn(K.mods[s])}</b></div>`).join("")}</div>
    <dl class="pv-f-dl">${ligne("Maîtrise", sgn(K.pm))}${ligne("PV", K.pv + ` <small>(d${K.dv}, moyenne)</small>`)}${ligne("Dés de vie", K.nbDv + "d" + K.dv)}
      ${ligne("Mouvement", K.D ? K.D.mv + " m" : "—")}${ligne("Initiative", sgn(K.init))}${K.jet != null ? ligne("Jet de lancement", sgn(K.jet)) + ligne("DD de sauvegarde", K.dd + " <small>(option)</small>") : ""}
      ${K.D ? ligne("Domaine", esc(K.D.bonus) + " ; " + esc(K.D.malus)) : ""}</dl>
    <h3>Sauvegardes</h3><p class="pv-f-liste">${K.sauv.map(x => `${x.s} ${sgn(x.v)}`).join(" · ")}</p>
    <h3>Compétences</h3><p class="pv-f-liste">${K.comp.map(x => `<span class="${x.m ? "m" : ""}">${esc(x.c)} ${sgn(x.v)}</span>`).join(" · ")}</p>
    <h3>Capacités</h3>${caps.length ? `<ul class="pv-f-caps">${caps.map(([src, c]) => `<li><b>${esc(c.cap)}</b> <small>${src} ${ROM[c.rang]}</small><br>${esc(c.effet)}</li>`).join("")}</ul>` : `<p class="muted petit">—</p>`}
    <h3>Sorts (${K.choisis.length})</h3>${K.choisis.length ? `<ul class="pv-f-caps">${K.choisis.map(n => { const s = K.dispo.find(x => x.nom === n); return `<li><b>${esc(n)}</b> <small>${ROM[s.niv]} · DD ${s.dd || 8 + 2 * s.niv}${s.sat && s.sat !== "0" ? " · Sat. +" + esc(s.sat) : ""}</small><br>${esc(s.effet)}${s.dg && s.dg !== "—" ? " " + esc(s.dg) : ""}</li>`; }).join("")}</ul>` : `<p class="muted petit">—</p>`}
    ${P.t.length ? `<h3>Talents</h3><p class="pv-f-liste">${P.t.map(esc).join(" · ")}</p>` : ""}
    ${P.notes ? `<h3>Notes</h3><p class="pv-f-notes">${esc(P.notes)}</p>` : ""}
    <div class="at-boutons pv-actions"><button type="button" class="btn" id="pv-lien">Copier le lien</button><button type="button" class="btn-sec" id="pv-texte">Copier la fiche</button><button type="button" class="btn-sec" id="pv-impr">Imprimer</button></div>`;
}
function majFiche() { const K = calculer(CODEX); $("#pv-fiche").innerHTML = fiche(K); brancherFiche(); ecrireEtat(); return K; }
function brancher() {
  const V = window.REG.vue(), redessiner = () => { const y = window.scrollY; dessiner(); window.scrollTo(0, y); };
  const champ = (id, k, re) => { const el = $("#" + id); if (!el) return; el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { P[k] = el.value; if (k === "niv") P.niv = Number(el.value); re ? redessiner() : majFiche(); }); };
  champ("pv-n", "n"); champ("pv-j", "j"); champ("pv-notes", "notes"); champ("pv-niv", "niv", true); champ("pv-o", "o", true); champ("pv-b", "b", true);
  $("#pv-e").addEventListener("change", e => { P.e = e.target.value; const E = CODEX.ecoles.find(x => x.nom === P.e);
    if (E && E.imposee) { const a = CODEX.alleg.find(x => norm(x.nom).indexOf(norm(E.imposee.split("(")[0])) === 0); if (a) P.a = a.nom; }
    const A = CODEX.alleg.find(x => x.nom === P.a); if (A && E && !A.permis(E.nom)) { P.a = ""; P.b = ""; } P.so = []; redessiner(); });
  $("#pv-a").addEventListener("change", e => { P.a = e.target.value; const A = CODEX.alleg.find(x => x.nom === P.a); P.b = A && A.branches.length === 1 ? A.branches[0] : ""; redessiner(); });
  V.querySelectorAll("[data-st]").forEach(b => b.addEventListener("click", () => { P.s[b.dataset.st] = (Number(P.s[b.dataset.st]) || 0) + Number(b.dataset.d); redessiner(); }));
  V.querySelectorAll("[data-aug]").forEach(s => s.addEventListener("change", () => { P.aug[s.dataset.aug] = s.value; redessiner(); }));
  V.querySelectorAll("[data-comp]").forEach(s => s.addEventListener("change", () => { P.c[Number(s.dataset.comp)] = s.value; majFiche(); }));
  V.querySelectorAll("[data-voie]").forEach(b => b.addEventListener("click", () => {
    const k = b.dataset.voie, d = Number(b.dataset.d), autres = ["e", "a", "o"].filter(x => x !== k), v = Object.assign({}, P.v);
    if (d > 0) { if (v[k] >= 5) return; const donneur = autres.filter(x => v[x] > 0).sort((x, y) => v[y] - v[x])[0]; if (!donneur) return; v[k]++; v[donneur]--; }
    else { if (v[k] <= 0) return; const receveur = autres.filter(x => v[x] < 5).sort((x, y) => v[x] - v[y])[0]; if (!receveur) return; v[k]--; v[receveur]++; }
    P.v = v; redessiner();
  }));
  V.querySelectorAll('input[name^="opt"]').forEach(r => r.addEventListener("change", () => { P.opt[r.name.slice(3)] = r.value; majFiche(); }));
  V.querySelectorAll("[data-sort]").forEach(c => c.addEventListener("change", () => { const n = c.dataset.sort; P.so = c.checked ? [...new Set([...P.so, n])] : P.so.filter(x => x !== n); redessiner(); }));
  V.querySelectorAll("[data-talent]").forEach(c => c.addEventListener("change", () => { const n = c.dataset.talent; P.t = c.checked ? [...new Set([...P.t, n])] : P.t.filter(x => x !== n); majFiche(); }));
  $("#pv-neuf").addEventListener("click", () => { if (!confirm("Effacer ce personnage et recommencer ?")) return; P = VIDE(); redessiner(); });
  brancherFiche();
}
function brancherFiche() {
  const R = window.REG, copier = (t, m) => navigator.clipboard.writeText(t).then(() => R.toast(m), () => R.toast("Copie impossible : sélectionnez le texte à la main."));
  $("#pv-lien").addEventListener("click", () => copier(location.href, "Lien copié : envoyez-le au MJ."));
  $("#pv-impr").addEventListener("click", () => { document.body.classList.add("impr-fiche"); window.print(); setTimeout(() => document.body.classList.remove("impr-fiche"), 500); });
  $("#pv-texte").addEventListener("click", () => {
    const f = $("#pv-fiche").cloneNode(true); f.querySelectorAll(".pv-actions,.pv-err,.pv-ok,.pv-info").forEach(x => x.remove());
    f.querySelectorAll("h2,h3,p,li,div.pv-f-stats,dl>div").forEach(x => x.append("\n"));
    copier(f.innerText.replace(/\n{3,}/g, "\n\n").trim() + "\n\nLien : " + location.href, "Fiche copiée.");
  });
}
window.PERSONNAGE = {page: rendrePersonnage, recharger: () => { CODEX = null; CHARGE = null; try { localStorage.removeItem("codex_v2"); } catch (e) {} }};
})();
