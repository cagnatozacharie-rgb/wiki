/* =====================================================================
   PORTAIL DES ARCANES — table-arcanes.party
   Lit les onglets « Portail · … » de la feuille Archives des Arcanes.
   Clé du joueur, mode MJ et thème : cookies partagés avec les Archives.
   ===================================================================== */
(() => {
"use strict";
const C = window.PORTAIL_CONFIG || {};
const TABLE = (C.table || "https://table.table-arcanes.party/").replace(/\/?$/, "/");
const WIKI = (C.wiki || "https://wiki.table-arcanes.party/").replace(/\/?$/, "/");
const $ = s => document.querySelector(s);
const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/* ---------- cookies de domaine (partagés avec wiki.table-arcanes.party) ---------- */
const DOM = /(^|\.)table-arcanes\.party$/.test(location.hostname) ? "; domain=.table-arcanes.party" : "";
const ck = n => { const m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : ""; };
function setCk(n, v, jours) {
  const fin = v == null ? "; max-age=0" : jours ? "; max-age=" + jours * 86400 : "";
  document.cookie = n + "=" + encodeURIComponent(v == null ? "" : v) + fin + "; path=/; samesite=lax" + DOM + (location.protocol === "https:" ? "; secure" : "");
}
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };

/* ---------- calendrier impérial ---------- */
const LUNES = [["Naelan", "l’Éveil"], ["Vaelae", "la Vitalité"], ["Thylae", "l’Instruction"], ["Haesae", "l’Harmonie"], ["Sorae", "la Force"], ["Domae", "le Foyer"], ["Enthae", "le Voyage"], ["Valae", "la Justice"], ["Oryae", "le Savoir"], ["Tharae", "la Loyauté"], ["Elyae", "l’Élévation"], ["Vyrae", "l’Esprit"], ["Morae", "le Repos des Anciens"]];
const JOURS = ["Lunae", "Martis", "Mercurii", "Iovis", "Veneris", "Saturni", "Solis"];
const saison = l => l <= 3 ? "Printemps" : l <= 6 ? "Été" : l <= 9 ? "Automne" : l <= 12 ? "Hiver" : "Lune du souvenir";
const deLune = s => s.replace(/^le /, "du ").replace(/^la /, "de la ").replace(/^l’/, "de l’");
const jourAn = (l, j) => (l - 1) * 28 + j;
const dans = d => d === 0 ? "aujourd’hui" : d === 1 ? "demain" : "dans " + d + " jours";

/* ---------- outils par défaut (si l'onglet « Portail · Outils » manque) ---------- */
const OUTILS_DEF = [
  {id: "table", nom: "Table de jeu", desc: "La table virtuelle où se jouent les séances. Les marchands, les débats du Sénat, les jeux de taverne et les énigmes s’y ouvrent quand le MJ le décide.", url: "https://table.table-arcanes.party/", urlMj: "", ok: false, pub: false, ordre: 1},
  {id: "registre", nom: "Registre", desc: "Le wiki des Arcanes : personnages, lieux, maisons, frises.", url: WIKI, urlMj: "", ok: true, pub: true, ordre: 2},
  {id: "bibliotheque", nom: "Bibliothèque", desc: "Les livres et chapitres que ton personnage peut lire.", url: WIKI + "#/b", urlMj: "", ok: true, pub: false, ordre: 3},
  {id: "carte", nom: "Carte de l’île", desc: "Domaines des maisons, grandes voies et monuments.", url: WIKI + "#/carte", urlMj: "", ok: true, pub: true, ordre: 4}
];
const ICONES = {
  registre: '<circle cx="32" cy="32" r="26" fill="var(--acc)"/><circle cx="32" cy="32" r="21" fill="none" stroke="#fff" stroke-opacity=".5"/><text x="32" y="41" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="26" fill="#fff">A</text>',
  bibliotheque: '<rect x="12" y="10" width="34" height="44" rx="3" fill="var(--btn)"/><rect x="16" y="10" width="3" height="44" fill="var(--acc)"/><rect x="24" y="20" width="16" height="3" rx="1.5" fill="var(--btnink)" opacity=".7"/><rect x="24" y="27" width="12" height="2" rx="1" fill="var(--btnink)" opacity=".5"/><path d="M46 14h4v40H16v-2" fill="none" stroke="var(--soft)" stroke-width="2"/>',
  carte: '<path d="M8 18 24 12l16 6 16-6v34l-16 6-16-6-16 6z" fill="var(--box)" stroke="var(--soft)" stroke-width="2" stroke-linejoin="round"/><path d="M24 12v34M40 18v34" stroke="var(--soft)" stroke-width="1.5" stroke-dasharray="3 3"/><circle cx="32" cy="32" r="4" fill="var(--acc)"/>',
  autre: '<circle cx="32" cy="32" r="24" fill="none" stroke="var(--soft)" stroke-width="2.5"/><path d="M32 18v28M18 32h28" stroke="var(--soft)" stroke-width="2.5"/>'
};
const ART = `<svg class="art" viewBox="0 0 320 320" aria-hidden="true"><defs><radialGradient id="lum" cx="50%" cy="45%" r="55%"><stop offset="0" stop-color="#f6d9a0" stop-opacity=".55"/><stop offset="1" stop-color="#f6d9a0" stop-opacity="0"/></radialGradient><linearGradient id="bois" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5636"/><stop offset="1" stop-color="#4a321f"/></linearGradient></defs>
<circle cx="160" cy="150" r="150" fill="url(#lum)"/><ellipse cx="160" cy="228" rx="140" ry="48" fill="#1a1511" opacity=".6"/>
<ellipse cx="160" cy="214" rx="138" ry="50" fill="#3a281a"/><ellipse cx="160" cy="206" rx="138" ry="50" fill="url(#bois)"/><ellipse cx="160" cy="206" rx="112" ry="38" fill="none" stroke="#9a7450" stroke-opacity=".5"/>
<g transform="translate(70 196) rotate(-14)"><rect width="34" height="48" rx="3" fill="#efe6d4"/><rect x="4" y="4" width="26" height="40" rx="2" fill="none" stroke="#8a2a22"/></g>
<g transform="translate(222 190) rotate(18)"><rect width="34" height="48" rx="3" fill="#efe6d4"/><circle cx="17" cy="24" r="8" fill="none" stroke="#8a2a22"/></g>
<g transform="translate(160 150)"><path d="M0-70 61-35V35L0 70-61 35V-35z" fill="#c9b48e"/><path d="M0-70 61-35 0-12z" fill="#e6d4ae"/><path d="M0-70-61-35 0-12z" fill="#d6c299"/><path d="M-61-35 0-12-38 40-61 35z" fill="#b39d74"/><path d="M61-35 0-12 38 40 61 35z" fill="#a38c64"/><path d="M0-12 38 40H-38z" fill="#f1e3c2"/><path d="M-38 40 38 40 0 70z" fill="#8f7953"/><text y="30" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="22" fill="#8a2a22">20</text></g>
<g fill="#f6d9a0"><circle cx="48" cy="120" r="2"/><circle cx="276" cy="96" r="1.6"/><circle cx="250" cy="150" r="1.2"/><circle cx="80" cy="74" r="1.3"/></g></svg>`;
const TYPES = {personnage: "Personnage", peuple: "Peuple", puissance: "Puissance", maison: "Maison", ordre: "Ordre", lieu: "Lieu", evenement: "Événement", regne: "Règne", acte: "Acte", concept: "Concept", langue: "Langue", objet: "Objet"};

/* ---------- lecture de la feuille ---------- */
function csv(t) {
  const rows = []; let r = [], f = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { r.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; r.push(f); rows.push(r); r = []; f = ""; }
    else f += c;
  }
  if (f !== "" || r.length) { r.push(f); rows.push(r); }
  return rows;
}
function objets(rows) {
  if (!rows.length) return [];
  const h = rows[0].map(x => x.trim());
  return rows.slice(1).filter(r => r.some(x => String(x).trim() !== "")).map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || "").trim()])));
}
async function onglet(nom) {
  const url = `https://docs.google.com/spreadsheets/d/${C.feuille}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(nom)}`;
  const rep = await fetch(url);
  if (!rep.ok) throw new Error(rep.status);
  const t = await rep.text();
  if (/^\s*</.test(t)) throw new Error("accès refusé");
  return objets(csv(t));
}
const oui = v => /^(oui|o|vrai|true|1|x)$/i.test(String(v).trim());
function modele(R, F, O) {
  const r = {}; R.forEach(x => { r[norm(x["Clé"] || x["Cle"])] = x["Valeur"] || ""; });
  const n = k => parseInt(r[k], 10);
  const date = {an: n("an"), lune: n("lune"), jour: n("jour")};
  const outils = O.length ? O.map(x => ({
    id: norm(x["Id"]), nom: x["Nom"], desc: x["Description"], url: x["Adresse"], urlMj: x["Adresse MJ"],
    ok: /ligne|actif|ouvert/i.test(x["État"] || x["Etat"] || ""), pub: oui(x["Public"]), ordre: parseFloat(x["Ordre"]) || 99
  })).filter(o => o.id).sort((a, b) => a.ordre - b.ordre) : OUTILS_DEF;
  return {
    date: date.an && date.lune >= 1 && date.lune <= 13 && date.jour >= 1 && date.jour <= 28 ? date : null,
    seance: {date: r["seance · date"] || "", heure: r["seance · heure"] || "", titre: r["seance · titre"] || ""},
    discord: r["discord"] || "",
    fetes: F.map(x => ({lune: parseInt(x["Lune"], 10), jour: parseInt(x["Jour"], 10), nom: x["Nom"], note: x["Note"], cache: /cach|scel/i.test(x["État"] || x["Etat"] || "")})).filter(f => f.nom && f.lune >= 1 && f.lune <= 13 && f.jour >= 1 && f.jour <= 28),
    outils
  };
}

/* ---------- état ---------- */
let D = null, KV = null;
function appliquerKv() {
  if (!D || !KV) return;
  if (KV.an != null && KV.lune && KV.jour) D.date = {an: KV.an, lune: KV.lune, jour: KV.jour};
  if (KV.modifie) { D.seance = {date: KV.seanceDate || "", heure: KV.seanceHeure || "", titre: KV.seanceTitre || ""}; D.discord = KV.discord || ""; }
}
async function lireKv() {
  try { const r = await fetch("/api/reglages", {cache: "no-store"}); if (r.ok) { KV = await r.json(); lsSet("portail_kv", JSON.stringify(KV)); } } catch (e) {}
}
const S = {mj: ck("arc_mj") === "1", pj: ck("arc_pj") || lsGet("bib_pj") || "", nom: ck("arc_pjnom") || "", jeton: ck("arc_table"), compte: null};
const vue = () => S.mj ? "mj" : S.pj || S.jeton ? "joueur" : "visiteur";
const nomAffiche = () => S.nom || (S.compte && S.compte.pseudo) || "";

/* ---------- compte de la Table (cookie arc_table, partagé avec table.table-arcanes.party) ---------- */
async function appelTable(chemin, corps) {
  const r = await fetch(TABLE + chemin, {method: corps === undefined ? "GET" : "POST", headers: Object.assign(corps === undefined ? {} : {"content-type": "application/json"}, S.jeton ? {authorization: "Bearer " + S.jeton} : {}), body: corps === undefined ? undefined : JSON.stringify(corps)});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.erreur || "Erreur " + r.status); e.statut = r.status; throw e; }
  return j;
}
async function lireCompte() {
  if (!S.jeton) return;
  try { S.compte = await appelTable("api/moi"); }
  catch (e) { if (e.statut === 401) { S.jeton = ""; S.compte = null; setCk("arc_table", null); } }
  rendreVue();
}

(function lireAdresse() {
  const u = new URL(location.href);
  const pj = u.searchParams.get("pj");
  if (pj) { reconnaitre(pj); u.searchParams.delete("pj"); }
  const mj = u.searchParams.has("mj");
  if (mj) u.searchParams.delete("mj");
  if (pj || mj) history.replaceState(null, "", u.pathname + u.search + u.hash);
  if (mj && !S.mj) setTimeout(ouvrirMdp, 0);
})();

function reconnaitre(cle) {
  S.pj = cle; S.nom = "";
  setCk("arc_pj", cle, 365); setCk("arc_pjnom", null); lsSet("bib_pj", cle);
  nommer();
}
async function nommer() {
  if (!S.pj || S.nom || !C.bibliotheque) return;
  try {
    const rep = await fetch(C.bibliotheque + (C.bibliotheque.includes("?") ? "&" : "?") + new URLSearchParams({api: "etat", pj: S.pj}));
    const j = await rep.json();
    if (j.ok && j.data && j.data.pj) { S.nom = j.data.pj.nom; setCk("arc_pjnom", S.nom, 365); }
    else if (j.erreur === "LIEN_INCONNU") { S.pj = ""; setCk("arc_pj", null); setCk("arc_pjnom", null); lsSet("bib_pj", null); erreurLien("Ce lien de joueur n’est plus valable. Demande le bon lien à ton MJ."); }
  } catch (e) { /* la Bibliothèque ne répond pas : on garde la clé, sans nom */ }
  rendreVue();
}

/* ---------- rendu ---------- */
function rendreAlmanach() {
  if (!D || !D.date) {
    $("#dTitle").textContent = "Date à régler"; $("#dLine").textContent = "Onglet « Portail · Réglages » : An, Lune, Jour.";
    $("#week").innerHTML = ""; $("#ring").innerHTML = ""; $("#f1").textContent = "—"; return;
  }
  const {an, lune, jour} = D.date, L = LUNES[lune - 1], js = (jour - 1) % 7, sem = Math.ceil(jour / 7);
  $("#dTitle").textContent = `${jour} ${L[0]}, an ${an}`;
  $("#dLine").textContent = `Dies ${JOURS[js]} · ${sem}e semaine · lune ${deLune(L[1])} · ${saison(lune)}`;
  $("#week").innerHTML = JOURS.map((n, i) => `<li class="${i === js ? "on" : ""}" title="Dies ${n}"><span class="l">${n}</span><span class="c" aria-hidden="true">${n.slice(0, 3)}.</span></li>`).join("");
  const now = jourAn(lune, jour);
  const fetes = D.fetes.filter(f => S.mj || !f.cache).map(f => { let d = jourAn(f.lune, f.jour) - now; if (d < 0) d += 364; return Object.assign({d}, f); }).sort((a, b) => a.d - b.d);
  const f = fetes[0];
  $("#f1").textContent = f ? `${f.nom} · ${dans(f.d)}` : "—";
  $("#f1").title = f ? `${f.jour} ${LUNES[f.lune - 1][0]}${f.note ? " · " + f.note : ""}` : "";
  const s = $("#ring"); s.setAttribute("aria-label", `Lune ${L[0]} : jour ${jour} sur 28`);
  let m = "";
  for (let i = 0; i < 28; i++) {
    const a = (-90 + i * 360 / 28) * Math.PI / 180, x = 50 + 40 * Math.cos(a), y = 50 + 40 * Math.sin(a);
    m += i + 1 === jour ? `<circle cx="${x}" cy="${y}" r="7" fill="var(--acc)"/>` : `<circle cx="${x}" cy="${y}" r="${i + 1 < jour ? 3.2 : 2.6}" fill="${i + 1 < jour ? "var(--soft)" : "none"}" stroke="var(--soft)" stroke-width="1.2"/>`;
  }
  s.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="var(--page)" stroke="var(--rule)"/>${m}<text x="50" y="58" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="24" fill="var(--ink)">${jour}</text></svg>`;
}
function seance() {
  const se = D && D.seance;
  if (!se || !/^\d{4}-\d{2}-\d{2}$/.test(se.date)) return {quand: "Pas encore fixée", info: se && se.titre ? se.titre : "Le MJ l’annoncera ici."};
  const h = /^\d{1,2}:\d{2}$/.test(se.heure) ? se.heure.padStart(5, "0") : "20:00";
  const t = new Date(`${se.date}T${h}:00`);   // heure de Paris (navigateur des joueurs)
  const auj = new Date(); auj.setHours(0, 0, 0, 0);
  const jt = new Date(t); jt.setHours(0, 0, 0, 0);
  const d = Math.round((jt - auj) / 864e5);
  const quand = t.toLocaleDateString("fr-FR", {weekday: "long", day: "numeric", month: "long"}) + (se.heure ? " · " + h.replace(":", " h ") : "");
  return {quand, info: [se.titre, d < 0 ? "passée" : dans(d)].filter(Boolean).join(" · ")};
}
function lien(o) {
  const u = S.mj && o.urlMj ? o.urlMj : o.url;
  return u || "";
}
function rendreVue() {
  const v = vue(), mj = v === "mj", pj = v === "joueur";
  const who = $("#who");
  who.className = "who" + (mj ? " mj" : pj ? "" : " vis");
  const nom = nomAffiche();
  who.innerHTML = mj ? "<i>M</i>Maître du jeu" : pj ? `<i>${esc((nom || "?")[0].toUpperCase())}</i>${esc(nom || "Joueur")}` : "<i>?</i>Visiteur";
  who.title = mj ? "Quitter le mode MJ" : S.jeton ? "Mon compte de la Table" : pj ? "Changer de personnage" : "Me connecter";
  $("#footMj").innerHTML = mj ? '<button type="button" id="sortirMj">Quitter le mode MJ</button>' : '<button type="button" id="entrerMj">Mode MJ</button>';
  $("#paste").classList.toggle("hide", v !== "visiteur" && !$("#paste").dataset.force);
  $("#mjb").classList.toggle("hide", !mj);
  $("#editDate").classList.toggle("hide", !mj);
  if (!D) return;
  const outils = D.outils, T = outils.find(o => o.id === "table"), autres = outils.filter(o => o !== T);
  if (T) {
    const se = seance(), href = lien(T);
    const peut = T.ok && href && (T.pub || pj || mj);
    $("#hero").innerHTML = `${ART}<div><div class="lab">Le cœur des séances</div><h2>${esc(T.nom)}</h2><p>${esc(T.desc)}</p>
<ul class="chips"><li>Séances</li><li>Boutiques</li><li>Sénat en direct</li><li>Mini-jeux de taverne</li><li>Énigmes</li></ul>
<div class="next"><span>Prochaine séance</span><b>${esc(se.quand)}</b><span>${esc(se.info)}</span>${mj ? '<br><button class="mjedit" type="button" id="editSeance">Modifier la séance</button>' : ""}</div>
<div class="acts">${peut ? `<a class="btn" href="${esc(href)}" data-n="1">Rejoindre la table</a>` : `<span class="btn" aria-disabled="true" title="${T.ok ? "Réservé aux joueurs" : "En préparation"}">Rejoindre la table · ${T.ok ? "réservé aux joueurs" : "bientôt"}</span>`}${D.discord ? `<a class="btn ghost" href="${esc(D.discord)}">Salon Discord</a>` : ""}</div></div>${peut ? '<kbd class="k">1</kbd>' : ""}`;
    $("#hero").parentElement.parentElement.classList.remove("hide");
  } else $("#hero").parentElement.parentElement.classList.add("hide");
  $("#tools").innerHTML = autres.map((o, i) => {
    const href = lien(o), libre = o.ok && href && (o.pub || pj || mj), n = i + 2;
    const st = !o.ok ? '<span class="st">Bientôt</span>' : !libre ? '<span class="st">Réservé aux joueurs</span>' : mj ? '<span class="st mj">Version MJ</span>' : "";
    const inner = `<svg class="ic" viewBox="0 0 64 64" aria-hidden="true">${ICONES[o.id] || ICONES.autre}</svg><div><h3>${esc(o.nom)}</h3><p>${esc(o.desc)}</p>${st}</div>${libre && n <= 9 ? `<kbd class="k">${n}</kbd>` : ""}`;
    return libre ? `<a class="tool${o.id === "carte" ? " t-carte" : ""}" href="${esc(href)}" data-n="${n}">${inner}</a>`
      : `<div class="tool${o.id === "carte" ? " t-carte" : ""}" aria-disabled="true" title="${o.ok ? "Colle ton lien de joueur pour l’ouvrir" : "En préparation"}">${inner}</div>`;
  }).join("");
  if (mj) {
    $("#etat").innerHTML = outils.map(o => `<div class="row"><span><i class="dot ${o.ok ? "" : "off"}"></i>${esc(o.nom)}</span><span>${o.ok ? "en ligne" : "bientôt"}${o.pub ? " · public" : ""}</span></div>`).join("");
    const se = seance();
    $("#regl").innerHTML = `<div class="row"><span>Date du jeu</span><span>${esc($("#dTitle").textContent)}</span></div><div class="row"><span>Séance</span><span>${esc(se.quand)}</span></div><div class="row"><span>Discord</span><span>${D.discord ? "relié" : "à renseigner"}</span></div><div class="row"><span>Fêtes</span><span>${D.fetes.length}</span></div>`;
    $("#liensMj").innerHTML = `<div class="row"><span>Archives des Arcanes</span><a class="btn" href="https://docs.google.com/spreadsheets/d/${esc(C.feuille)}/edit">Ouvrir</a></div>`
      + (C.bibliotheque ? `<div class="row"><span>Bibliothèque · page MJ et liens des joueurs</span><a class="btn" href="${esc(C.bibliotheque)}?page=mj">Ouvrir</a></div>` : "")
      + `<div class="row"><span>Registre en mode MJ</span><a class="btn" href="${esc(WIKI)}?mj">Ouvrir</a></div>`;
  }
}

/* ---------- chargement ---------- */
async function charger() {
  const O = C.onglets || {};
  try {
    const [R, F, Ou] = await Promise.all([onglet(O.reglages).catch(() => []), onglet(O.fetes).catch(() => []), onglet(O.outils).catch(() => [])]);
    D = modele(R, F, Ou);
    lsSet("portail_cache", JSON.stringify(D));
    await lireKv();
  } catch (e) { if (!D) D = modele([], [], []); }
  appliquerKv(); rendreAlmanach(); rendreVue();
}
try { KV = JSON.parse(lsGet("portail_kv") || "null"); } catch (e) {}
try { const c = JSON.parse(lsGet("portail_cache") || "null"); if (c && c.outils) D = c; } catch (e) {}
if (!D) D = modele([], [], []);
appliquerKv(); rendreAlmanach(); rendreVue(); charger(); nommer(); lireCompte();
setInterval(charger, 5 * 60 * 1000);

/* ---------- thème ---------- */
function majTheme() {
  const sombre = document.documentElement.dataset.theme === "sombre", b = $("#theme");
  b.textContent = sombre ? "☀" : "☾";
  b.title = sombre ? "Passer en mode clair" : "Passer en mode sombre";
  b.setAttribute("aria-label", b.title); b.setAttribute("aria-pressed", sombre ? "true" : "false");
}
$("#theme").addEventListener("click", () => {
  const t = document.documentElement.dataset.theme === "sombre" ? "clair" : "sombre";
  document.documentElement.dataset.theme = t; setCk("arc_theme", t, 365); lsSet("theme", t); majTheme();
});
majTheme();

/* ---------- lien de joueur ---------- */
function erreurLien(t) { const e = $("#pasteErr"); e.textContent = t; e.classList.remove("hide"); $("#paste").dataset.force = "1"; $("#paste").classList.remove("hide"); }
$("#paste").addEventListener("submit", e => {
  e.preventDefault();
  const v = $("#lien").value.trim(); let cle = "";
  try { cle = new URL(v).searchParams.get("pj") || ""; } catch (er) { const m = v.match(/pj=([\w-]+)/); cle = m ? m[1] : (/^[\w-]{4,}$/.test(v) ? v : ""); }
  if (!cle) { erreurLien("Ce lien ne contient pas de clé de joueur (il finit par ?pj=…)."); return; }
  $("#pasteErr").classList.add("hide"); delete $("#paste").dataset.force; $("#lien").value = "";
  reconnaitre(cle); rendreVue();
});
function montrerLien() { $("#paste").dataset.force = "1"; $("#paste").classList.remove("hide"); $("#lien").focus(); }
$("#who").addEventListener("click", () => {
  if (S.mj) { sortirMj(); return; }
  if (S.pj && !S.jeton) { montrerLien(); return; }
  ouvrirCnx();
});

/* ---------- connexion avec le compte de la Table ---------- */
function ouvrirCnx() {
  $("#cnxErr").classList.add("hide");
  $("#cnxIn").classList.toggle("hide", !!S.jeton); $("#cnxOut").classList.toggle("hide", !S.jeton);
  $("#cnxQui").textContent = S.jeton ? `Connecté à la Table${S.compte ? " : " + S.compte.pseudo : ""}.` : "";
  $("#cnxM").value = "";
  $("#cnxOv").classList.add("open");
  (S.jeton ? $("#cnxSortir") : $("#cnxP")).focus();
}
function erreurCnx(t) { $("#cnxErr").textContent = t; $("#cnxErr").classList.remove("hide"); }
$("#cnxF").addEventListener("submit", async e => {
  e.preventDefault();
  $("#cnxErr").classList.add("hide"); $("#cnxOk").disabled = true;
  try {
    const r = await appelTable("api/connexion", {pseudo: $("#cnxP").value.trim(), motDePasse: $("#cnxM").value});
    S.jeton = r.jeton; S.compte = r.moi; setCk("arc_table", r.jeton, 365);
    $("#cnxOv").classList.remove("open"); $("#cnxM").value = "";
    rendreVue(); toast(`Bienvenue, ${r.moi.pseudo}.`);
  } catch (er) {
    erreurCnx(er.statut ? er.message : "La Table ne répond pas. Réessaie dans un instant.");
    $("#cnxM").select();
  } finally { $("#cnxOk").disabled = false; }
});
$("#cnxSortir").addEventListener("click", async () => {
  try { await appelTable("api/deconnexion", {}); } catch (e) { /* session déjà fermée : on oublie le jeton quand même */ }
  S.jeton = ""; S.compte = null; setCk("arc_table", null);
  $("#cnxOv").classList.remove("open"); rendreVue();
});
$("#cnxLien").addEventListener("click", () => { $("#cnxOv").classList.remove("open"); montrerLien(); });
document.addEventListener("click", e => { if (e.target.id === "cnxOv") e.target.classList.remove("open"); });

/* ---------- mode MJ ---------- */
async function empreinte(t) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
let apresMdp = null;
function ouvrirMdp() { $("#mdpErr").classList.add("hide"); $("#mdp").value = ""; $("#mdpOv").classList.add("open"); $("#mdp").focus(); }
function fermerMdp() { $("#mdpOv").classList.remove("open"); }
$("#mdpF").addEventListener("submit", async e => {
  e.preventDefault();
  // pour un enregistrement, c'est le serveur qui vérifie le mot de passe
  const ok = apresMdp || !C.empreinteMj || (await empreinte($("#mdp").value)) === C.empreinteMj.toLowerCase();
  if (!ok) { $("#mdpErr").classList.remove("hide"); $("#mdp").select(); return; }
  S.mj = true; setCk("arc_mj", "1"); try { sessionStorage.setItem("portail_mdp", $("#mdp").value); } catch (er) {}
  fermerMdp(); rendreAlmanach(); rendreVue();
  if (apresMdp) { const f = apresMdp; apresMdp = null; f(); }
});
$("#mdpNon").addEventListener("click", fermerMdp);
function sortirMj() { S.mj = false; setCk("arc_mj", null); try { sessionStorage.removeItem("reg_mj"); sessionStorage.removeItem("portail_mdp"); } catch (e) {} rendreAlmanach(); rendreVue(); }
document.addEventListener("click", e => {
  if (e.target.closest("#entrerMj")) ouvrirMdp();
  if (e.target.closest("#sortirMj")) sortirMj();
  if (e.target.id === "mdpOv") fermerMdp();
  if (e.target.id === "palOv") fermerPal();
});

/* ---------- recherche Ctrl K (articles du Registre) ---------- */
let ARTS = null, sel = 0, items = [];
async function articles() {
  if (ARTS) return ARTS;
  try { const c = JSON.parse(lsGet("portail_arts") || "null"); if (c) ARTS = c; } catch (e) {}
  const frais = onglet((C.onglets || {}).articles || "Registre · Articles").then(rows => {
    ARTS = rows.filter(r => r["Id"]).map(r => ({id: r["Id"], t: r["Titre"] || r["Id"], ty: norm(r["Type"]), e: norm(r["État"] || r["Etat"]).startsWith("conn") ? "connu" : norm(r["État"] || r["Etat"]).startsWith("scel") ? "scelle" : "cache", a: String(r["Alias"] || "").split(/[;,]/).map(x => x.trim()).filter(Boolean)}));
    lsSet("portail_arts", JSON.stringify(ARTS)); return ARTS;
  });
  if (!ARTS) { $("#res").innerHTML = '<li class="msg">Chargement du Registre…</li>'; await frais.catch(() => { ARTS = []; }); } else frais.then(() => chercher()).catch(() => {});
  return ARTS;
}
function chercher() {
  const brut = $("#q").value.trim(), q = norm(brut);
  const vis = (ARTS || []).filter(a => S.mj || a.e === "connu");
  const trouve = q ? vis.filter(a => norm(a.t).includes(q) || a.a.some(x => norm(x).includes(q))).sort((a, b) => norm(a.t).indexOf(q) - norm(b.t).indexOf(q)) : [];
  items = trouve.slice(0, 8).map(a => ({t: a.t, d: (TYPES[a.ty] || "Article"), e: S.mj && a.e !== "connu" ? a.e : "", u: WIKI + "#/a/" + encodeURIComponent(a.id)}));
  items.push({t: q ? (trouve.length ? "Voir tout l’index A–Z" : `Rien pour « ${brut} » : ouvrir l’index A–Z`) : "Index A–Z des Archives", d: "Index", u: WIKI + "#/index"});
  sel = 0;
  $("#res").innerHTML = items.map((x, i) => `<li role="option" aria-selected="${i === sel}"><a class="${i === sel ? "sel" : ""}" href="${esc(x.u)}">${esc(x.t)}${x.e ? `<em class="etat">${x.e === "cache" ? "Caché" : "Scellé"}</em>` : ""}<span>${esc(x.d)}</span></a></li>`).join("");
}
async function ouvrirPal() { $("#palOv").classList.add("open"); $("#q").value = ""; $("#q").focus(); await articles(); chercher(); }
function fermerPal() { $("#palOv").classList.remove("open"); $("#openPal").focus(); }
$("#openPal").addEventListener("click", ouvrirPal);
$("#q").addEventListener("input", chercher);
$("#q").addEventListener("keydown", e => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault(); if (!items.length) return;
    sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    document.querySelectorAll("#res a").forEach((a, i) => { a.classList.toggle("sel", i === sel); a.parentElement.setAttribute("aria-selected", i === sel); if (i === sel) a.scrollIntoView({block: "nearest"}); });
  }
  if (e.key === "Enter") { e.preventDefault(); const a = document.querySelectorAll("#res a")[sel]; if (a) location.href = a.href; }
});
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ouvrirPal(); return; }
  if (e.key === "Escape") { if ($("#palOv").classList.contains("open")) fermerPal(); document.querySelectorAll(".ov.open").forEach(o => o.classList.remove("open")); return; }
  if (/^[1-9]$/.test(e.key) && !e.target.closest("input,textarea") && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector(".ov.open")) {
    const a = document.querySelector(`[data-n="${e.key}"]`); if (a) location.href = a.href;
  }
});
/* ---------- édition par le MJ (Workers KV) ---------- */
function toast(t) { const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); }
function mdpMemorise() { try { return sessionStorage.getItem("portail_mdp") || ""; } catch (e) { return ""; } }
async function enregistrer(partiel, errEl) {
  const mdp = mdpMemorise();
  if (!mdp) { apresMdp = () => enregistrer(partiel, errEl); ouvrirMdp(); return false; }
  errEl.classList.add("hide");
  try {
    const r = await fetch("/api/reglages", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({mdp, reglages: partiel})});
    const j = await r.json().catch(() => ({}));
    if (r.status === 403) { try { sessionStorage.removeItem("portail_mdp"); } catch (e) {} apresMdp = () => enregistrer(partiel, errEl); ouvrirMdp(); $("#mdpErr").classList.remove("hide"); return false; }
    if (!j.ok) throw new Error(j.erreur || ("erreur " + r.status));
    KV = j.reglages; lsSet("portail_kv", JSON.stringify(KV)); appliquerKv(); rendreAlmanach(); rendreVue();
    document.querySelectorAll("#dateOv,#seanceOv").forEach(o => o.classList.remove("open"));
    toast("Enregistré : les joueurs le voient déjà.");
    return true;
  } catch (e) { errEl.textContent = "Impossible d’enregistrer (" + e.message + ")."; errEl.classList.remove("hide"); return false; }
}
$("#dLune").innerHTML = LUNES.map((l, i) => `<option value="${i + 1}">${["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII"][i]} · ${l[0]}</option>`).join("");
function lireDate() { return {an: parseInt($("#dAn").value, 10), lune: parseInt($("#dLune").value, 10), jour: parseInt($("#dJour").value, 10)}; }
function ecrireDate(d) { $("#dAn").value = d.an; $("#dLune").value = d.lune; $("#dJour").value = d.jour; apercuDate(); }
function apercuDate() {
  const d = lireDate();
  $("#dApercu").textContent = d.an && d.jour >= 1 && d.jour <= 28 ? `Dies ${JOURS[(d.jour - 1) % 7]}, ${d.jour} ${LUNES[d.lune - 1][0]}, an ${d.an} · ${saison(d.lune)}` : "Jour entre 1 et 28.";
}
function decaler(d, n) {
  let t = (d.lune - 1) * 28 + (d.jour - 1) + n, an = d.an;
  while (t < 0) { t += 364; an--; } while (t >= 364) { t -= 364; an++; }
  return {an, lune: Math.floor(t / 28) + 1, jour: t % 28 + 1};
}
document.addEventListener("click", e => {
  if (e.target.closest("#editDate")) { ecrireDate(D.date || {an: 2161, lune: 1, jour: 1}); $("#dErr").classList.add("hide"); $("#dateOv").classList.add("open"); $("#dJour").focus(); }
  const pl = e.target.closest("[data-plus]");
  if (pl) { const d = lireDate(); if (!d.an) return; ecrireDate(pl.dataset.plus === "lune" ? (d.lune === 13 ? {an: d.an + 1, lune: 1, jour: 1} : {an: d.an, lune: d.lune + 1, jour: 1}) : decaler(d, parseInt(pl.dataset.plus, 10))); }
  if (e.target.closest("#dOk")) { const d = lireDate(); if (!d.an || !(d.jour >= 1 && d.jour <= 28)) { $("#dErr").textContent = "Vérifie l’an et le jour (1 à 28)."; $("#dErr").classList.remove("hide"); return; } enregistrer(d, $("#dErr")); }
  if (e.target.closest("#editSeance")) {
    const se = D.seance || {}; $("#sDate").value = se.date || ""; $("#sHeure").value = se.heure ? se.heure.padStart(5, "0") : ""; $("#sTitre").value = se.titre || ""; $("#sDiscord").value = D.discord || "";
    $("#sErr").classList.add("hide"); $("#seanceOv").classList.add("open"); $("#sDate").focus();
  }
  if (e.target.closest("#sOk")) {
    const dis = $("#sDiscord").value.trim();
    if (dis && !/^https:\/\/(discord\.gg|discord\.com|www\.discord\.com)\//i.test(dis)) { $("#sErr").textContent = "Le lien Discord doit commencer par https://discord.gg/ ou https://discord.com/."; $("#sErr").classList.remove("hide"); return; }
    enregistrer({seanceDate: $("#sDate").value, seanceHeure: $("#sHeure").value, seanceTitre: $("#sTitre").value, discord: dis}, $("#sErr"));
  }
  if (e.target.closest("#sFin")) enregistrer({seanceDate: "", seanceHeure: "", seanceTitre: "", discord: $("#sDiscord").value.trim()}, $("#sErr"));
  if (e.target.closest("[data-fermer]")) e.target.closest(".ov").classList.remove("open");
  if (e.target.id === "dateOv" || e.target.id === "seanceOv") e.target.classList.remove("open");
});
["#dAn", "#dLune", "#dJour"].forEach(id => $(id).addEventListener("input", apercuDate));

window.portailDiag = () => ({version: "2026-12-10a", vue: vue(), pj: !!S.pj, compteTable: S.compte && S.compte.pseudo, nom: S.nom, date: D && D.date, outils: D && D.outils.map(o => o.id + (o.ok ? "" : " (bientôt)")), domaineCookie: DOM || "(hôte seul)"});
})();
