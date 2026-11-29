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
const VIDE = () => ({n: "", j: "", niv: 1, e: "", a: "", b: "", o: "", s: {FOR: 0, DEX: 0, CON: 0, INT: 0, SAG: 0, CHA: 0}, aug: {}, v: null, opt: {2: "", 3: "", 4: ""}, c: ["", ""], so: [], t: [], notes: ""});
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

/* ---------- page : la fiche « Élythéa » (parchemin), qui sert aussi d'éditeur ---------- */
const LOSANGE = `<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1 L12 7 L7 13 L2 7 Z M7 1 V13" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>`;
const titre = (t, droite) => `<div class="fp-titre"><span class="fp-los">${LOSANGE}</span><h2>${t}</h2><div class="fp-trait"></div>${droite || ""}</div>`;
async function rendrePersonnage() {
  const R = window.REG;
  R.menuActif("perso"); R.titrePage("Fiche de personnage");
  if (!CODEX) {
    R.vue().innerHTML = `<div class="cadre"><div class="fiche-p"><p class="fp-muted">Ouverture du Codex Arcana…</p></div></div>`;
    try { CHARGE = CHARGE || chargerCodex(); CODEX = preparer(await CHARGE); }
    catch (e) { CHARGE = null; R.vue().innerHTML = `<div class="cadre"><div class="fiche-p"><h1 class="fp-h1">Fiche de personnage</h1><p>${esc(e.message)}</p></div></div>`; return; }
    if (!/^#\/personnage/.test(location.hash)) return;
  }
  P = lireEtat();
  dessiner();
}
function cleVoieAlleg(A) { return /^acad/i.test(A.nom) ? "Académicien" : /^guilde/i.test(A.nom) ? "Guildien" : P.b; }
function dessiner() {
  const R = window.REG, C = CODEX, K = calculer(C);
  const opt = (val, txt, cur, dis) => `<option value="${esc(val)}" ${val === cur ? "selected" : ""} ${dis ? "disabled" : ""}>${esc(txt)}</option>`;
  const allegs = C.alleg.filter(a => !K.E || a.permis(K.E.nom));
  const statSel = (cle, val) => `<select data-aug="${cle}"><option value="">—</option>${STATS.map(s => opt(s, NOMS_STATS[s], val)).join("")}</select>`;
  const somme = STATS.reduce((t, s) => t + (Number(P.s[s]) || 0), 0);
  const adj = (K.D && K.D.adj) || {};
  const sourceComp = c => K.O && K.O.comp.includes(c) ? "Origine" : P.c[0] === c ? "Allégeance" : P.c[1] === c ? "École" : "";
  const imposee = K.E && K.E.imposee;
  // ---- page 1 : en-tête
  let h = `<div class="cadre fiche-cadre"><div class="fiche-p">
  <div class="fp-barre"><span class="fp-muted">Fiche selon les règles v2 et le Codex Arcana. Tout se modifie directement sur la fiche ; le lien garde vos choix.</span>
    <span class="fp-actions"><button type="button" class="fp-btn plein" id="pv-lien">Copier le lien</button><button type="button" class="fp-btn" id="pv-texte">Copier la fiche</button><button type="button" class="fp-btn" id="pv-impr">Imprimer</button><button type="button" class="fp-btn" id="pv-neuf">Recommencer</button></span></div>
  <header class="fp-tete">
    <div class="fp-portrait"><svg width="54" height="54" viewBox="0 0 54 54" aria-hidden="true"><path d="M27 4 L48 27 L27 50 L6 27 Z M27 4 V50 M16 20 L27 30 L38 20" fill="none" stroke="currentColor" stroke-width="1.5"/></svg><span>Portrait</span></div>
    <div class="fp-tete-in">
      <div class="fp-ligne1">
        <input class="fp-nom" id="pv-n" maxlength="60" placeholder="Nom du personnage" value="${esc(P.n)}" aria-label="Nom du personnage">
        <label class="fp-joueur">Joueur : <input id="pv-j" maxlength="40" placeholder="Nom du joueur" value="${esc(P.j)}"></label>
        <label class="fp-niv"><span>NIVEAU</span><select id="pv-niv" aria-label="Niveau">${Array.from({length: 20}, (x, i) => opt(String(i + 1), String(i + 1), String(K.niv))).join("")}</select></label>
      </div>
      <div class="fp-cartes">
        <div class="fp-carte ${K.E ? "acc" : ""}"><span class="fp-et">1 · ÉCOLE</span>
          <select id="pv-e"><option value="">— Choisir —</option>${C.ecoles.map(e => opt(e.nom, e.nom, P.e)).join("")}</select>
          <span class="fp-sous">${K.E ? `Domaine ${esc(K.dom)} · Stat ${esc(K.E.stat)}` : "Fixe le domaine"}</span></div>
        <div class="fp-carte"><span class="fp-et">2 · ALLÉGEANCE ${imposee ? `<svg width="12" height="12" viewBox="0 0 18 18" role="img" aria-label="Imposée par l'école"><path d="M5 8 H13 V15 H5 Z M7 8 V6 A2 2 0 0 1 11 6 V8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>` : ""}</span>
          <select id="pv-a"><option value="">— Choisir —</option>${allegs.map(a => opt(a.nom, a.nom, P.a)).join("")}</select>
          ${K.A && K.A.branches.length > 1 ? `<select id="pv-b" class="fp-petit-sel"><option value="">— Branche —</option>${K.A.branches.map(b => opt(b, b, P.b)).join("")}</select>` : `<span class="fp-sous">${imposee ? "Imposée par " + esc(K.E.nom) : K.A ? esc(K.A.type || "") : "Ordre, maison, guilde…"}</span>`}</div>
        <div class="fp-carte"><span class="fp-et">3 · ORIGINE</span>
          <select id="pv-o"><option value="">— Choisir —</option>${C.origines.map(o => opt(o.nom, o.nom, P.o)).join("")}</select>
          <span class="fp-sous">${K.O ? esc(K.O.comp.join(" · ")) : "Le milieu d'enfance"}</span></div>
      </div>
      <div class="fp-pilules">${K.D ? `<span>${esc(K.dom)} : Mvt ${K.D.mv} m</span><span>${esc(K.D.bonus)}</span><span class="mal">${esc(K.D.malus)}</span>` : ""}<span>Maîtrise ${sgn(K.pm)}</span></div>
    </div>
  </header>
  ${K.err.length ? `<div class="fp-alerte"><b>À compléter</b><ul>${K.err.map(e => `<li>${esc(e)}</li>`).join("")}</ul></div>` : `<div class="fp-alerte ok">Fiche conforme aux règles v2.</div>`}
  ${K.info.length ? `<ul class="fp-info">${K.info.map(e => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}`;
  // ---- caractéristiques + compétences
  h += `<div class="fp-deux">
    <section class="fp-caracs">${titre("CARACTÉRISTIQUES")}
      <div class="fp-ct-tete"><span></span><span>MOD</span><span>TEST</span><span>SAUV.</span></div>
      ${STATS.map(s => { const [mi, ma] = bornes(s, K.dom), base = Number(P.s[s]) || 0, sv = (adj.sauv || {})[s] || 0, ecole = K.E && K.E.stat === s;
        return `<div class="fp-carac ${ecole ? "acc" : ""}"><div class="fp-cn"><span class="fp-ck">${s}${ecole ? `<em>ÉCOLE</em>` : ""}</span><span class="fp-cf">${NOMS_STATS[s]} · ${sgn(mi)} à ${sgn(ma)}</span></div>
          <span class="fp-mod"><button type="button" data-st="${s}" data-d="-1" aria-label="Baisser ${NOMS_STATS[s]}">−</button><b>${sgn(K.mods[s])}</b><button type="button" data-st="${s}" data-d="1" aria-label="Monter ${NOMS_STATS[s]}">+</button></span>
          <span class="fp-test">d20 ${sgn(K.mods[s])}</span><span class="fp-sauv ${sv < 0 ? "mal" : sv > 0 ? "bon" : ""}">${sgn(K.mods[s] + sv)}</span></div>`; }).join("")}
      <p class="fp-note">Création : <b>+5</b> à répartir (${somme} / 5), +4 au plus (règle proposée). Sous 0 = points en plus ailleurs.${K.paliers.length || K.niv >= 19 ? " Les + et − règlent la répartition de départ ; les paliers s'ajoutent." : ""}</p>
      ${K.paliers.length || K.niv >= 19 ? `<div class="fp-paliers">${K.paliers.map(p => `<label>Niv. ${p} : +1 ${statSel(p, P.aug[p])}</label>`).join("")}${K.niv >= 19 ? `<label>Niv. 19 : +1 ${statSel("19a", P.aug["19a"])}</label><label>et +1 ${statSel("19b", P.aug["19b"])}</label>` : ""}</div>` : ""}
    </section>
    <section class="fp-comps">${titre("COMPÉTENCES")}
      <div class="fp-cgrille">${K.comp.map(x => { const src = sourceComp(x.c), dom = (adj.comp || {})[x.c] || 0, bits = [];
        if (src) bits.push("maîtrise · " + src); if (dom) bits.push(K.dom + " " + sgn(dom));
        return `<button type="button" class="fp-comp ${x.m ? "m" : ""} ${src === "Origine" ? "fixe" : ""}" data-compt="${esc(x.c)}" title="${src === "Origine" ? "Donnée par l'origine" : "Cliquer pour la choisir ou la retirer"}"><span class="fp-dia"></span><span class="fp-cnom">${esc(x.c)}<small>${esc(bits.join(" · ")) || "&nbsp;"}</small></span><span class="fp-cstat">${x.s}</span><span class="fp-cval">${sgn(x.v)}</span></button>`; }).join("")}</div>
      <p class="fp-note">Losange plein = maîtrisée : 2 par l'Origine, 1 par l'Allégeance, 1 par l'École (règle proposée). Cliquez une compétence pour la choisir (${[P.c[0] ? "allégeance : " + esc(P.c[0]) : "allégeance à choisir", P.c[1] ? "école : " + esc(P.c[1]) : "école à choisir"].join(" · ")}). Bonus du domaine compté.</p>
    </section></div>`;
  // ---- combat + état
  const def = 10 + K.mods.DEX + (adj.ca || 0), satMin = 0;
  const tuiles = [["DEF", def, "acc"], ["ESQUIVE", sgn(K.mods.DEX + ((adj.sauv || {}).DEX || 0)), ""], ["INIT", sgn(K.init), ""], ["MVT", K.D ? K.D.mv + " m" : "—", ""], ["JET DE SORT", K.jet != null ? sgn(K.jet) : "—", "plein"]];
  const necro = K.E && /necro/.test(norm(K.E.nom)), chaos = K.E && /chaos/.test(norm(K.E.nom));
  const corrDep = K.O && /1 corruption/.test(norm(K.O.desc)) ? 1 : 0;
  h += `<section>${titre("COMBAT")}
    <div class="fp-combat"><div class="fp-pv"><div class="fp-pv-l"><span class="fp-et">PV</span><b>${K.pv}</b><span class="fp-muted">/ ${K.pv}</span></div>
      <div class="fp-piste"><div style="width:100%"></div></div><span class="fp-muted petit">DV ${K.nbDv} (d${K.dv}) · PV : max du dé + CON au niveau 1, puis moyenne + CON</span></div>
      <div class="fp-tuiles">${tuiles.map(([l, v, c]) => `<div class="fp-tuile ${c}"><span>${l}</span><b>${v}</b></div>`).join("")}</div></div>
    <p class="fp-note">DEF = 10 + mod DEX${adj.ca ? " + Défense " + sgn(adj.ca) : ""} (sans armure) · ESQUIVE = sauvegarde de DEX · INIT = mod DEX${adj.init ? " + Stratégie " + sgn(adj.init) : ""} · JET DE SORT = d20 + mod ${K.E ? K.E.stat : "d'école"} + maîtrise${K.dd != null ? ` · DD de sauvegarde (option) ${K.dd}` : ""}</p></section>
  <section>${titre("ÉTAT")}
    <div class="fp-etat"><div class="fp-boite"><div class="fp-pv-l"><span class="fp-et">SATURATION</span><b class="warn">${satMin}</b></div>
      <div class="fp-pips">${Array.from({length: 10}, () => `<i></i>`).join("")}</div>
      <span class="petit">Zone de Contrecoup : <b>1 – 1</b> <span class="fp-muted">(${necro ? "Nécromancie : 1 + moitié de la Saturation" : "1 + Saturation"})</span></span>
      <span class="petit fp-muted">Repos court : ÷ 2 · Repos long : 0${necro ? " · Sans Source : +1 par sort" : ""}</span></div>
    <div class="fp-boite"><div class="fp-pv-l"><span class="fp-et">CORRUPTION</span><b class="dang">${corrDep}</b><span class="fp-muted">/ 10</span></div>
      <div class="fp-pips cor">${Array.from({length: 10}, (x, i) => `<i class="${i < corrDep ? "on" : ""} ${[2, 5, 8, 9].includes(i) ? "mk" : ""}"></i>`).join("")}</div>
      <span class="petit">Mutations à <b>3, 6, 9</b> · à 10 le personnage passe au MJ</span>
      <span class="petit fp-muted">${chaos ? "+1 par Déferlement · ne baisse pas au repos" : "Concerne surtout l'école du Chaos"}</span></div></div></section>`;
  // ---- page 2 : voies
  const vE = K.E ? C.voieEcole(K.E.nom) : [], vA = K.A ? C.voieAlleg(K.A.cle, cleVoieAlleg(K.A)) : [], vO = K.O ? C.voieOrigine(K.O.nom) : [];
  const colonne = (genre, nom, sous, cle, liste, rang, choix) => {
    let c = `<div class="fp-voie"><div class="fp-voie-t"><span class="fp-et">${genre}</span><b>${esc(nom || "—")}</b><span class="fp-sous">${esc(sous || "")}</span>
      <span class="fp-pas"><button type="button" data-voie="${cle}" data-d="-1" aria-label="Retirer un rang">−</button><span>${rang} / 5</span><button type="button" data-voie="${cle}" data-d="1" aria-label="Ajouter un rang">+</button></span></div>`;
    if (!liste.length) return c + `<p class="fp-note">${nom ? "Voie pas encore écrite dans le Codex." : "Choisissez d'abord."}</p></div>`;
    [1, 2, 3, 4, 5].forEach(r => {
      const caps = liste.filter(x => x.rang === r); if (!caps.length) return;
      const ouvert = r <= rang, aChoix = choix && caps.length > 1, choisi = aChoix ? P.opt[r] : "";
      c += `<div class="fp-rang ${ouvert ? "" : "ferme"}"><div class="fp-rang-t"><span class="fp-rn">RANG ${r}</span><span class="fp-st">${aChoix ? "À CHOIX" : "FIXE"}</span><span class="fp-muted petit">${cle === "e" ? "Sorts niv. " + ROM[r] : ""}${ouvert ? "" : (cle === "e" ? " · " : "") + "non atteint"}</span><div class="fp-trait fin"></div></div>`;
      caps.forEach(o => {
        const tag = o.opt && o.opt !== "Fixe" ? o.opt : "FIXE", pris = !aChoix || choisi === o.opt;
        if (aChoix && choisi && !pris) return;
        c += `<div class="fp-cap ${aChoix && pris ? "pris" : ""}"><div class="fp-cap-t"><span class="fp-tag ${tag === "FIXE" ? "" : "ab"}">${esc(tag)}</span><b>${esc(o.cap)}</b>
          ${aChoix && !choisi ? `<button type="button" class="fp-mini acc" data-opt="${r}" data-val="${esc(o.opt)}">Choisir</button>` : ""}${aChoix && pris && choisi ? `<button type="button" class="fp-mini" data-opt="${r}" data-val="">Changer</button>` : ""}</div><p>${esc(o.effet)}</p></div>`;
      });
      c += `</div>`;
    });
    return c + `</div>`;
  };
  h += `<section>${titre("VOIES", `<span class="petit">Cases : <b class="val">${K.v.e + K.v.a + K.v.o} / ${K.total}</b> <span class="fp-muted">(niveau ${K.niv})</span></span>`)}
    <p class="fp-note" style="margin:0 0 14px">5 rangs par voie. Finir le rang X−1 dans les 3 voies avant le rang X. Rang à choix : A et B visibles jusqu'au choix, puis seule la choisie reste.</p>
    <div class="fp-voies">${colonne("ÉCOLE", K.E && K.E.nom, K.E ? "Stat " + K.E.stat : "", "e", vE, K.v.e, true)}${colonne("ALLÉGEANCE", K.A && K.A.nom, K.A && P.b && P.b !== "Voie unique" ? "Branche : " + P.b : "", "a", vA, K.v.a, false)}${colonne("ORIGINE", K.O && K.O.nom, K.O ? K.O.comp.join(" · ") : "", "o", vO, K.v.o, false)}</div>
    ${K.niv >= 9 ? `<p class="fp-note">Voie de prestige : faite sur mesure par le MJ à partir du niveau 9.</p>` : ""}</section>`;
  // ---- grimoire
  const parNiv = {}; K.dispo.forEach(s => (parNiv[s.niv] = parNiv[s.niv] || []).push(s));
  h += `<section>${titre("GRIMOIRE", `<span class="petit">Sorts : <b class="val">${K.choisis.length} / ${K.maxSorts}</b> <span class="fp-muted">(jusqu'au niveau ${ROM[K.nivSort]})</span></span>`)}
    ${K.choisis.length ? `<div class="fp-gtable"><div class="fp-gl tete"><span>Sort</span><span>Niv.</span><span>DD</span><span>Effet</span><span>Amplification</span><span></span></div>${K.choisis.map(n => { const s = K.dispo.find(x => x.nom === n);
      return `<div class="fp-gl"><b>${esc(n)}</b><span>${ROM[s.niv]}</span><span>${esc(s.dd || 8 + 2 * s.niv)}</span><span>${esc(s.effet)}${s.dg && s.dg !== "—" ? ` <b>${esc(s.dg)}</b>` : ""}<small>${esc([s.inc, s.portee, s.duree, s.conc === "Oui" ? "concentration" : ""].filter(Boolean).join(" · "))}</small></span><span class="fp-muted">${esc(s.ampli || "—")}${s.degres ? ` (max ${esc(s.degres)})` : ""}</span><button type="button" class="fp-mini" data-sort="${esc(n)}" data-on="0" aria-label="Retirer ${esc(n)}">×</button></div>`; }).join("")}</div>` : `<p class="fp-note">Aucun sort choisi. À la création : 3 sorts de niveau I.</p>`}
    ${Object.keys(parNiv).length ? `<details class="fp-choix" ${K.choisis.length < K.maxSorts ? "open" : ""}><summary>Sorts de ${esc(K.E.nom)} disponibles</summary>${Object.keys(parNiv).sort().map(n => `<h3>Niveau ${ROM[n]} · DD ${8 + 2 * n}</h3><div class="fp-dispo">${parNiv[n].filter(s => !K.choisis.includes(s.nom)).map(s => `<div class="fp-cap"><div class="fp-cap-t"><b>${esc(s.nom)}</b><button type="button" class="fp-mini acc" data-sort="${esc(s.nom)}" data-on="1" ${K.choisis.length >= K.maxSorts ? "disabled" : ""}>Choisir</button></div><p>${esc(s.effet)}${s.dg && s.dg !== "—" ? ` <b>${esc(s.dg)}</b>` : ""}</p></div>`).join("")}</div>`).join("")}</details>` : K.E ? `<p class="fp-note">Les sorts de ${esc(K.E.nom)} ne sont pas encore écrits dans le Codex.</p>` : ""}
    <p class="fp-note">Amplifier : +2 au DD et +1 Saturation par degré. Sorts de niveau II à V : +1 Saturation.</p></section>`;
  // ---- talents + notes
  h += `<div class="fp-deux"><section class="fp-talents">${titre("TALENTS", `<span class="petit fp-muted">accordés par le MJ</span>`)}
      <div class="fp-tliste">${C.talents.map(t => `<label class="fp-cap ${P.t.includes(t.nom) ? "pris" : ""}"><div class="fp-cap-t"><input type="checkbox" data-talent="${esc(t.nom)}" ${P.t.includes(t.nom) ? "checked" : ""}><b>${esc(t.nom)}</b><span class="fp-muted petit">${esc(t.cat || "")}${t.pre && t.pre !== "—" ? " · " + esc(t.pre) : ""}</span></div><p>${esc(t.effet)}</p></label>`).join("")}</div></section>
    <section class="fp-notes">${titre("NOTES")}<textarea id="pv-notes" rows="10" maxlength="3000" placeholder="Histoire, contacts, quêtes…">${esc(P.notes)}</textarea>
      ${K.A && K.A.notes ? `<p class="fp-note"><b>${esc(K.A.nom)}</b> : ${esc(K.A.notes)}</p>` : ""}${K.O ? `<p class="fp-note"><b>${esc(K.O.nom)}</b> : ${esc(K.O.desc)}</p>` : ""}${K.E && K.E.regle ? `<p class="fp-note"><b>${esc(K.E.nom)}</b> : ${esc(K.E.regle)}</p>` : ""}</section></div>`;
  h += `</div></div>`;
  const y = window.scrollY, foc = document.activeElement && document.activeElement.id;
  R.vue().innerHTML = h;
  window.scrollTo(0, y);
  if (foc && /^pv-(n|j|notes)$/.test(foc)) { const el = document.getElementById(foc); if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n); } catch (e) {} } }
  brancher();
  ecrireEtat();
}
function texteFiche(K) {
  const L = [];
  L.push((P.n || "Personnage sans nom") + (P.j ? " (joué par " + P.j + ")" : "") + " — niveau " + K.niv);
  L.push([K.E ? K.E.nom + " (" + K.dom + ")" : "", K.A ? K.A.nom + (P.b && P.b !== "Voie unique" ? " · " + P.b : "") : "", K.O ? K.O.nom : ""].filter(Boolean).join(" · "));
  L.push(STATS.map(s => s + " " + sgn(K.mods[s])).join("  "));
  L.push(`PV ${K.pv} · DV ${K.nbDv}d${K.dv} · Maîtrise ${sgn(K.pm)} · Init ${sgn(K.init)} · Mvt ${K.D ? K.D.mv + " m" : "—"}${K.jet != null ? " · Jet de sort " + sgn(K.jet) : ""}`);
  L.push("Compétences maîtrisées : " + K.comp.filter(x => x.m).map(x => x.c + " " + sgn(x.v)).join(", "));
  const caps = [];
  if (K.E) CODEX.voieEcole(K.E.nom).filter(c => c.rang <= K.v.e && (c.opt === "Fixe" || !c.opt || c.opt === P.opt[c.rang])).forEach(c => caps.push("École " + ROM[c.rang] + " : " + c.cap));
  if (K.A) CODEX.voieAlleg(K.A.cle, cleVoieAlleg(K.A)).filter(c => c.rang <= K.v.a).forEach(c => caps.push("Allégeance " + ROM[c.rang] + " : " + c.cap));
  if (K.O) CODEX.voieOrigine(K.O.nom).filter(c => c.rang <= K.v.o).forEach(c => caps.push("Origine " + ROM[c.rang] + " : " + c.cap));
  if (caps.length) L.push("Capacités : " + caps.join(" ; "));
  if (K.choisis.length) L.push("Sorts : " + K.choisis.join(", "));
  if (P.t.length) L.push("Talents : " + P.t.join(", "));
  if (P.notes) L.push("Notes : " + P.notes);
  return L.join("\n");
}
function brancher() {
  const V = window.REG.vue(), R = window.REG;
  const champ = (id, k, re) => { const el = $("#" + id); if (!el) return; el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { P[k] = k === "niv" ? Number(el.value) : el.value; re ? dessiner() : ecrireEtat(); }); };
  champ("pv-n", "n"); champ("pv-j", "j"); champ("pv-notes", "notes"); champ("pv-niv", "niv", true); champ("pv-o", "o", true); champ("pv-b", "b", true);
  $("#pv-e").addEventListener("change", e => { P.e = e.target.value; const E = CODEX.ecoles.find(x => x.nom === P.e);
    if (E && E.imposee) { const a = CODEX.alleg.find(x => norm(x.nom).indexOf(norm(E.imposee.split("(")[0])) === 0); if (a) { P.a = a.nom; P.b = a.branches.length === 1 ? a.branches[0] : ""; } }
    const A = CODEX.alleg.find(x => x.nom === P.a); if (A && E && !A.permis(E.nom)) { P.a = ""; P.b = ""; } P.so = []; P.opt = {2: "", 3: "", 4: ""}; dessiner(); });
  $("#pv-a").addEventListener("change", e => { P.a = e.target.value; const A = CODEX.alleg.find(x => x.nom === P.a); P.b = A && A.branches.length === 1 ? A.branches[0] : ""; dessiner(); });
  V.querySelectorAll("[data-st]").forEach(b => b.addEventListener("click", () => { P.s[b.dataset.st] = (Number(P.s[b.dataset.st]) || 0) + Number(b.dataset.d); dessiner(); }));
  V.querySelectorAll("[data-aug]").forEach(s => s.addEventListener("change", () => { P.aug[s.dataset.aug] = s.value; dessiner(); }));
  V.querySelectorAll("[data-compt]").forEach(b => b.addEventListener("click", () => {
    const c = b.dataset.compt, O = CODEX.origines.find(x => x.nom === P.o);
    if (O && O.comp.includes(c)) { R.toast("Cette compétence vient de l'origine."); return; }
    const i = P.c.indexOf(c);
    if (i >= 0) P.c[i] = ""; else if (!P.c[0]) P.c[0] = c; else if (!P.c[1]) P.c[1] = c; else { R.toast("Deux compétences déjà choisies : retirez-en une d'abord."); return; }
    dessiner();
  }));
  V.querySelectorAll("[data-voie]").forEach(b => b.addEventListener("click", () => {
    const k = b.dataset.voie, d = Number(b.dataset.d), autres = ["e", "a", "o"].filter(x => x !== k), v = Object.assign({}, P.v);
    if (d > 0) { if (v[k] >= 5) return; const donneur = autres.filter(x => v[x] > 0).sort((x, y) => v[y] - v[x])[0]; if (!donneur) return; v[k]++; v[donneur]--; }
    else { if (v[k] <= 0) return; const receveur = autres.filter(x => v[x] < 5).sort((x, y) => v[x] - v[y])[0]; if (!receveur) return; v[k]--; v[receveur]++; }
    P.v = v; dessiner();
  }));
  V.querySelectorAll("[data-opt]").forEach(b => b.addEventListener("click", () => { P.opt[b.dataset.opt] = b.dataset.val; dessiner(); }));
  V.querySelectorAll("[data-sort]").forEach(b => b.addEventListener("click", () => { const n = b.dataset.sort; P.so = b.dataset.on === "1" ? [...new Set([...P.so, n])] : P.so.filter(x => x !== n); dessiner(); }));
  V.querySelectorAll("[data-talent]").forEach(c => c.addEventListener("change", () => { const n = c.dataset.talent; P.t = c.checked ? [...new Set([...P.t, n])] : P.t.filter(x => x !== n); dessiner(); }));
  $("#pv-neuf").addEventListener("click", () => { if (!confirm("Effacer ce personnage et recommencer ?")) return; P = VIDE(); dessiner(); });
  const copier = (t, m) => navigator.clipboard.writeText(t).then(() => R.toast(m), () => R.toast("Copie impossible : sélectionnez le texte à la main."));
  $("#pv-lien").addEventListener("click", () => copier(location.href, "Lien copié : envoyez-le au MJ."));
  $("#pv-texte").addEventListener("click", () => copier(texteFiche(calculer(CODEX)) + "\n\nLien : " + location.href, "Fiche copiée."));
  $("#pv-impr").addEventListener("click", () => { document.body.classList.add("impr-fiche"); window.print(); setTimeout(() => document.body.classList.remove("impr-fiche"), 500); });
}
window.PERSONNAGE = {page: rendrePersonnage, recharger: () => { CODEX = null; CHARGE = null; try { localStorage.removeItem("codex_v2"); } catch (e) {} }};
})();
