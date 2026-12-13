/* =====================================================================
   REGISTRE DES ARCHIVES IMPÉRIALES — site autonome
   Lit la feuille « Archives des Arcanes » et affiche le Registre.
   Les joueurs ne voient que ce qui est Connu (le tri est fait ici).
   ===================================================================== */
(function () {
"use strict";

const CONF = window.REGISTRE_CONFIG || {};
const ONG = CONF.onglets || {};

/* ---------- types et portails ---------- */
const TYPES = {
  personnage: {nom: "Personnage", pl: "Personnages", g: "etres"},
  peuple: {nom: "Peuple & créature", pl: "Peuples et créatures", g: "etres"},
  puissance: {nom: "Puissance sacrée", pl: "Puissances sacrées", g: "etres"},
  maison: {nom: "Grande Maison", pl: "Grandes maisons", g: "groupes"},
  ordre: {nom: "Ordre & institution", pl: "Ordres et institutions", g: "groupes"},
  lieu: {nom: "Lieu", pl: "Lieux", g: "lieux"},
  evenement: {nom: "Événement", pl: "Événements", g: "histoire"},
  regne: {nom: "Règne & époque", pl: "Règnes et époques", g: "histoire"},
  acte: {nom: "Acte juridique", pl: "Actes", g: "histoire"},
  concept: {nom: "Concept", pl: "Concepts et magie", g: "savoir"},
  langue: {nom: "Langue", pl: "Langues", g: "savoir"},
  objet: {nom: "Objet & œuvre", pl: "Objets et œuvres", g: "savoir"}
};
const DESC_TYPE = {
  personnage: "Empereurs, PNJ, compagnons", peuple: "Les peuples de l’île et d’ailleurs", puissance: "Le Cœur, le Léviathan…",
  maison: "Lignées, armes, vassales", ordre: "Sénat, Archives, Inquisition", lieu: "La Cité, la Citadelle, la Nécropole",
  evenement: "Guerres, chutes, disparitions", regne: "Les grandes époques", acte: "Édits, traités, chartes",
  concept: "Écoles, sigils, métaphysique", langue: "Langues de l’île et leurs écritures", objet: "Reliques, portraits, icônes"
};
const GROUPES = {
  etres: ["Êtres", "#8a2a22"], groupes: ["Groupes", "#6a5a2a"], lieux: ["Lieux", "#3b6a8a"],
  histoire: ["Histoire", "#7a4a7a"], savoir: ["Savoir et objets", "#4f7a45"]
};
const ETAT_LIB = {connu: "CONNU", scelle: "SCELLÉ", cache: "CACHÉ"};

/* ---------- outils ---------- */
const $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const sansAccent = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
const slug = s => sansAccent(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const cle = s => sansAccent(s).toLowerCase().replace(/[’']/g, "'").trim();
const liste = v => String(v || "").split(/[;\n]/).map(x => x.trim()).filter(Boolean);
function etat(v, def) {
  const s = sansAccent(v).toLowerCase().trim();
  if (s.indexOf("cach") === 0) return "cache";
  if (s.indexOf("scel") === 0) return "scelle";
  if (s.indexOf("conn") === 0) return "connu";
  return def || "connu";
}
function image(v) {
  const s = String(v || "").trim();
  if (!s) return "";
  const m = /\/d\/([A-Za-z0-9_-]{20,})/.exec(s) || /[?&]id=([A-Za-z0-9_-]{20,})/.exec(s);
  if (m) return "https://lh3.googleusercontent.com/d/" + m[1] + "=w800";
  if (/^[A-Za-z0-9_-]{25,}$/.test(s)) return "https://lh3.googleusercontent.com/d/" + s + "=w800";
  if (/^https?:\/\//i.test(s)) return s;
  return "";
}
const grand = src => /lh3\.googleusercontent\.com/.test(src) ? src.replace(/=w\d+$/, "=w2000") : src;
const an = v => { const n = Number(String(v || "").replace(/[\s\u00a0\u202f]/g, "").replace(/^[–—−]/, "-").replace(",", ".")); return isFinite(n) ? n : 0; };
const num = v => { const n = Number(String(v || "").replace(",", ".")); return isFinite(n) ? n : 0; };
function toast(m) { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 4200); }
function stocker(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
/* cookies partagés avec le portail table-arcanes.party (clé du PJ, mode MJ, thème) */
const REG_COOKIE = window.REG_COOKIE = window.REG_COOKIE || {
  dom: /(^|\.)table-arcanes\.party$/.test(location.hostname) ? "; domain=.table-arcanes.party" : "",
  get(n) { const m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : ""; },
  set(n, v, jours) { document.cookie = n + "=" + encodeURIComponent(v == null ? "" : v) + (v == null ? "; max-age=0" : jours ? "; max-age=" + jours * 86400 : "") + "; path=/; samesite=lax" + this.dom + (location.protocol === "https:" ? "; secure" : ""); }
};
function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

/* ---------- lecture de la feuille ---------- */
function csv(texte) {
  const lignes = []; let ligne = [], champ = "", guil = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guil) {
      if (c === '"') { if (texte[i + 1] === '"') { champ += '"'; i++; } else guil = false; }
      else champ += c;
    } else if (c === '"') guil = true;
    else if (c === ",") { ligne.push(champ); champ = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texte[i + 1] === "\n") i++;
      ligne.push(champ); lignes.push(ligne); ligne = []; champ = "";
    } else champ += c;
  }
  if (champ !== "" || ligne.length) { ligne.push(champ); lignes.push(ligne); }
  return lignes;
}
function objets(lignes, colonneCle) {
  if (!lignes.length) return [];
  const tete = lignes[0].map(h => String(h).trim());
  if (colonneCle && tete.indexOf(colonneCle) < 0) return [];   // onglet absent ou autre onglet renvoyé
  return lignes.slice(1).map(l => { const o = {}; tete.forEach((h, i) => { if (h) o[h] = l[i] == null ? "" : String(l[i]); }); return o; });
}
const CLES = {articles: "Id", sections: "Article", cartouche: "Clé", liens: "Cible",
  palettes: "Palette", accueil: "Rubrique", parametres: "Paramètre", images: "Image", frise: "Début", plans: "Plan", reperes: "X", personnages: "Clé", cartes: "Fichier", frises: "Échelle"};
if (!ONG.cartes) ONG.cartes = "Registre · Cartes";
if (!ONG.frises) ONG.frises = "Registre · Frises";

async function lireFeuille() {
  const id = CONF.feuille;
  const noms = Object.keys(CLES);
  if (CONF.cleApi) {
    const meta = await (await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}?fields=sheets.properties.title&key=${CONF.cleApi}`)).json();
    if (meta.error) throw new Error(meta.error.message);
    const existants = new Set(meta.sheets.map(s => s.properties.title));
    const voulus = noms.filter(k => existants.has(ONG[k]));
    const q = voulus.map(k => "ranges=" + encodeURIComponent("'" + ONG[k] + "'")).join("&");
    const r = await (await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values:batchGet?${q}&valueRenderOption=FORMATTED_VALUE&key=${CONF.cleApi}`)).json();
    if (r.error) throw new Error(r.error.message);
    const out = {}; noms.forEach(k => out[k] = []);
    voulus.forEach((k, i) => out[k] = objets(r.valueRanges[i].values || [], CLES[k]));
    return out;
  }
  const out = {};
  await Promise.all(noms.map(async k => {
    const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(ONG[k] || "")}`;
    try {
      const rep = await fetch(url);
      if (!rep.ok) throw new Error(rep.status);
      const t = await rep.text();
      if (/^\s*</.test(t)) throw new Error("accès refusé");
      out[k] = objets(csv(t), CLES[k]);
    } catch (e) {
      if (k === "articles") throw new Error("Impossible de lire la feuille. Est-elle partagée « Toute personne disposant du lien » ? (" + e.message + ")");
      out[k] = [];
    }
  }));
  return out;
}

/* ---------- modèle complet (tout, comme la page MJ) ---------- */
function modele(F) {
  const arts = {}, ordre = [];
  F.articles.forEach(r => {
    const id = String(r["Id"] || "").trim();
    if (!id || arts[id]) return;
    const type = TYPES[String(r["Type"] || "").trim()] ? String(r["Type"]).trim() : "lieu";
    const band = slug(r["Bandeau"] || "");
    arts[id] = {
      id, type, titre: String(r["Titre"] || id), sous: String(r["Sous-titre"] || ""), rev: etat(r["État"], "cache"),
      alias: liste(r["Alias"]), cit: String(r["Citation"] || ""), chapo: String(r["Chapô"] || ""),
      blason: {c: String(r["Blason couleur"] || "#6b655c"), m: String(r["Blason meuble"] || ""), d: String(r["Blason"] || "").trim()},
      portrait: image(r["Portrait"]), bandeau: band.indexOf("sceau") >= 0 || band.indexOf("contest") >= 0 ? "contest" : band.indexOf("ebauche") >= 0 ? "ebauche" : "",
      hat: String(r["Homonymie"] || ""), palette: String(r["Palette"] || "").trim(), cats: liste(r["Catégories"]),
      carte: String(r["Lieu sur la carte"] || ""), mj: String(r["Notes MJ"] || ""), maj: String(r["Mis à jour"] || ""),
      sections: [], info: [], voir: [], images: [], plans: []
    };
    ordre.push(id);
  });
  const par = r => arts[String(r["Article"] || "").trim()];
  F.sections.forEach(r => { const a = par(r); if (a) a.sections.push({ordre: num(r["Ordre"]), t: String(r["Titre"] || ""), rev: etat(r["État"]), txt: String(r["Texte"] || "")}); });
  F.cartouche.forEach(r => { const a = par(r); if (a) a.info.push({ordre: num(r["Ordre"]), k: String(r["Clé"] || ""), v: String(r["Valeur"] || ""), rev: etat(r["État"])}); });
  F.liens.forEach(r => { const a = par(r); if (a) a.voir.push({cible: String(r["Cible"] || "").trim(), nature: String(r["Nature"] || ""), rev: etat(r["État"])}); });
  F.images.forEach(r => { const a = par(r); if (a) a.images.push({ordre: num(r["Ordre"]), src: image(r["Image"]), leg: String(r["Légende"] || ""), rev: etat(r["État"])}); });
  ordre.forEach(id => { const a = arts[id]; ["sections", "info", "images"].forEach(k => a[k].sort((x, y) => x.ordre - y.ordre)); });

  const plans = {};
  F.plans.forEach(r => {
    const id = String(r["Plan"] || "").trim(); if (!id || plans[id]) return;
    plans[id] = {id, titre: String(r["Titre"] || ""), src: image(r["Image"]), art: String(r["Article"] || "").trim(), leg: String(r["Légende"] || ""), rev: etat(r["État"]), reperes: []};
  });
  F.reperes.forEach(r => {
    const p = plans[String(r["Plan"] || "").trim()]; if (!p) return;
    p.reperes.push({x: num(r["X"]), y: num(r["Y"]), cible: String(r["Cible"] || "").trim(), lib: String(r["Libellé"] || ""), txt: String(r["Texte"] || ""), rev: etat(r["État"])});
  });
  Object.values(plans).forEach(p => { if (arts[p.art]) arts[p.art].plans.push(p.id); });

  const palettes = {};
  F.palettes.forEach(r => {
    const id = String(r["Palette"] || "").trim(); if (!id) return;
    if (!palettes[id]) palettes[id] = {t: String(r["Titre"] || id), g: []};
    palettes[id].g.push([String(r["Groupe"] || ""), liste(String(r["Articles"] || "").replace(/,/g, ";"))]);
  });
  const acc = {une: "", unes: [], saviez: [], actu: [], commencer: []};
  F.accueil.slice().sort((x, y) => num(x["Ordre"]) - num(y["Ordre"])).forEach(r => {
    const rub = slug(r["Rubrique"] || ""), art = String(r["Article"] || "").trim(), txt = String(r["Texte"] || "");
    if (rub.indexOf("commencer") >= 0) { if (art) acc.commencer.push({art, txt, grp: String(r["Rubrique"] || "").split("·").slice(1).join("·").trim()}); }
    else if (rub.indexOf("une") >= 0) { if (art) { acc.unes.push(art); if (!acc.une) acc.une = art; } }
    else if (rub.indexOf("saviez") >= 0) acc.saviez.push({art, txt});
    else if (rub.indexOf("actu") >= 0) acc.actu.push({art, txt});
  });
  const params = {};
  F.parametres.forEach(r => { if (r["Paramètre"]) params[String(r["Paramètre"]).trim()] = String(r["Valeur"] || "").trim(); });
  const frise = F.frise.map((r, n) => {
    const ty = slug(r["Type"] || "");
    return {debut: an(r["Début"]), fin: String(r["Fin"] || "").trim() === "" ? null : an(r["Fin"]), titre: String(r["Titre"] || ""),
      art: String(r["Article"] || "").trim(), type: ty.indexOf("regne") === 0 ? "regne" : /^(periode|epoque|age|ere)/.test(ty) ? "periode" : "evenement",
      src: image(r["Image"]), rev: etat(r["État"]), frise: slug(r["Frise"] || "") || "couronnes", cat: String(r["Catégorie"] || "").trim(), n};
  }).filter(x => x.titre || x.art).sort((a, b) => a.debut - b.debut);
  const frises = (F.frises || []).map(r => ({id: slug(r["Frise"] || ""), titre: String(r["Titre"] || ""), sous: String(r["Sous-titre"] || ""),
    echelle: slug(r["Échelle"] || ""), art: String(r["Article"] || "").trim(), ordre: num(r["Ordre"]), rev: etat(r["État"])})).filter(f => f.id);
  [...new Set(frise.map(x => x.frise))].forEach(id => { if (!frises.some(f => f.id === id))
    frises.push(id === "couronnes" ? {id, titre: "Frise des Couronnes", sous: "De la fondation de l’Empire à l’Empereur des vivants. Cliquez un règne.", echelle: "", art: "", ordre: 0, rev: "connu"}
      : {id, titre: id, sous: "", echelle: "", art: "", ordre: 99, rev: "connu"}); });
  frises.sort((a, b) => a.ordre - b.ordre);
  const persos = (F.personnages || []).filter(r => r["Clé"] && r["Nom"]).map(r => ({nom: String(r["Nom"]), cle: String(r["Clé"]).trim()}));
  let cartes = (F.cartes || []).map(r => ({id: slug(r["Carte"] || r["Titre"] || ""), titre: String(r["Titre"] || ""), sous: String(r["Sous-titre"] || ""),
    fichier: String(r["Fichier"] || "").trim().replace(/^\/+/, ""), art: String(r["Article"] || "").trim(), img: image(r["Image"]), ordre: num(r["Ordre"]), rev: etat(r["État"])}))
    .filter(c => c.id && c.fichier).sort((a, b) => a.ordre - b.ordre);
  if (!cartes.length) cartes = CARTES_DEFAUT;
  return {articles: ordre.map(id => arts[id]), palettes, accueil: acc, params, frise, frises, plans, persos, cartes};
}

/* ---------- tri pour les joueurs (même règle que l'ancien serveur) ---------- */
function filtrer(T) {
  const vis = {}, titres = {};
  T.articles.forEach(a => { titres[a.id] = a.titre; if (a.rev !== "cache") vis[a.id] = a.rev; });
  const lisibleId = id => vis[id] === "connu";
  const liens = txt => String(txt || "").replace(/\[\[(?!livre:|image:|plan:)([^\]|]+?)(?:\|([^\]]+))?\]\]/g, (m, id, lab) => {
    id = id.trim(); if (vis[id]) return "[[" + id + (lab ? "|" + lab : "") + "]]"; return lab || titres[id] || id;
  });
  const plansVis = {};
  Object.values(T.plans).forEach(p => {
    if (p.rev !== "connu" || !p.src) return;
    plansVis[p.id] = {...p, leg: liens(p.leg), reperes: p.reperes.filter(r => r.rev === "connu").map(r => ({...r, cible: vis[r.cible] ? r.cible : "", txt: liens(r.txt)}))};
  });
  const articles = [];
  T.articles.forEach(a => {
    if (!vis[a.id]) return;
    const base = {id: a.id, type: a.type, titre: a.titre, sous: a.sous, rev: a.rev, alias: a.alias, blason: a.blason, portrait: a.portrait, cats: a.cats, palette: a.palette, mj: "", maj: ""};
    if (a.rev === "scelle") {
      Object.assign(base, {chapo: "", sections: [], info: [], voir: [], cit: "", hat: "", bandeau: "", carte: "", images: [], plans: []});
      articles.push(base); return;
    }
    const texte = t => liens(t).replace(/\{\{\d+\}\}/g, "");
    const imgs = a.images.filter(im => im.rev === "connu" && im.src);
    const imgOk = new Set(imgs.map(im => String(im.ordre)));
    const nettoie = t => texte(t).replace(/\[\[image:([^\]|]+)((?:\|[^\]]*)*)\]\]/g, (m, k) => (/^https?:/.test(k.trim()) || imgOk.has(k.trim())) ? m : "")
      .replace(/\[\[plan:([^\]|]+)\]\]/g, (m, k) => plansVis[k.trim()] ? m : "");
    Object.assign(base, {cit: a.cit, hat: texte(a.hat), bandeau: a.bandeau, carte: a.carte, chapo: nettoie(a.chapo),
      sections: a.sections.filter(s => s.rev !== "cache").map(s => s.rev === "scelle" ? {t: s.t, rev: "scelle", txt: ""} : {t: s.t, rev: "connu", txt: nettoie(s.txt)}),
      info: a.info.filter(r => r.rev !== "cache").map(r => r.rev === "scelle" ? {k: r.k, v: "", rev: "scelle"} : {k: r.k, v: texte(r.v), rev: "connu"}),
      voir: a.voir.filter(v => v.rev === "connu" && vis[v.cible]).map(v => ({cible: v.cible, nature: v.nature, rev: "connu"})),
      images: imgs.map(im => ({ordre: im.ordre, src: im.src, leg: texte(im.leg), rev: "connu"})),
      plans: a.plans.filter(id => plansVis[id])});
    articles.push(base);
  });
  const palettes = {};
  Object.keys(T.palettes).forEach(k => {
    const g = T.palettes[k].g.map(x => [x[0], x[1].filter(id => vis[id])]).filter(x => x[1].length);
    if (g.length) palettes[k] = {t: T.palettes[k].t, g};
  });
  const accueil = {
    une: lisibleId(T.accueil.une) ? T.accueil.une : "", unes: T.accueil.unes.filter(lisibleId),
    commencer: T.accueil.commencer.filter(x => lisibleId(x.art)).map(x => ({...x, txt: liens(x.txt)})),
    saviez: T.accueil.saviez.filter(x => !x.art || lisibleId(x.art)).map(x => ({art: x.art, txt: liens(x.txt)})),
    actu: T.accueil.actu.filter(x => !x.art || vis[x.art]).map(x => ({art: vis[x.art] ? x.art : "", txt: liens(x.txt)}))
  };
  const frises = T.frises.filter(f => f.rev === "connu").map(f => ({...f, art: lisibleId(f.art) ? f.art : ""}));
  const friseVis = new Set(frises.map(f => f.id));
  frises.forEach(f => { if (!friseVis.has(f.echelle)) f.echelle = ""; });
  const frise = T.frise.filter(x => x.rev === "connu" && friseVis.has(x.frise) && (!x.art || vis[x.art])).map(x => ({...x, art: lisibleId(x.art) ? x.art : ""}));
  const cartes = T.cartes.filter(c => c.rev === "connu").map(c => ({...c, art: lisibleId(c.art) ? c.art : ""}));
  return {articles, palettes, accueil, params: T.params, frise, frises, plans: plansVis, persos: [], cartes};
}

/* ---------- état de la page ---------- */
let TOUT = null, D = null, byId = {};
let estMj = false, vueJoueur = false;
const mjActif = () => estMj && !vueJoueur;
const visible = a => !!a && (mjActif() || a.rev !== "cache");
const lisible = a => !!a && (mjActif() || a.rev === "connu");

function poser() {
  D = mjActif() ? TOUT : filtrer(TOUT);
  byId = {}; D.articles.forEach(a => byId[a.id] = a);
  indexer();
}

/* ---------- texte : liens, gras, notes, listes, images, plans ---------- */
function lienLivre(livre, chap) {
  if (window.BIB) return window.BIB.lienLivre(livre, chap);
  return "#/b/" + (chap ? "lire/" + encodeURIComponent(livre) + "/" + encodeURIComponent(chap) : "livre/" + encodeURIComponent(livre));
}
function lienCarte(lieu) { const m = D.params["Lien de la carte"] || ""; return m && lieu ? m.replace("{lieu}", encodeURIComponent(lieu)) : ""; }
const hrefArt = id => "#/a/" + encodeURIComponent(id);

function inline(txt, art) {
  let h = esc(txt).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
  h = h.replace(/\[\[livre:([^\]|#]+)(?:#([^\]|]+))?\|([^\]]+)\]\]/g, (m, id, ch, lab) => `<a class="lien livre" href="${esc(lienLivre(id, ch))}">${lab}</a>`);
  h = h.replace(/\[\[(image|plan):[^\]]*\]\]/g, "");
  h = h.replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (m, id, lab) => {
    const a = byId[id], label = lab || (a ? esc(a.titre) : id);
    if (!a) return mjActif() ? `<span class="lien absent" title="Article à rédiger : ${esc(id)}">${label}</span>` : label;
    if (!visible(a)) return label;
    return `<a class="lien ${a.rev === "cache" ? "cache" : ""}" data-id="${esc(id)}" href="${hrefArt(id)}">${label}</a>`;
  });
  return h.replace(/\{\{\d+\}\}/g, "");
}

function figure(spec, art) {
  const p = spec.split("|"), ref = p[0].trim(), leg = (p[1] || "").trim(), pos = slug(p[2] || "droite");
  let src = "", k = -1;
  if (/^https?:/.test(ref)) src = image(ref) || ref;
  else {
    const l = imagesVisibles(art); k = l.findIndex(im => String(im.ordre) === ref);
    if (k >= 0) src = l[k].src;
  }
  if (!src) return mjActif() ? `<p class="mjcache petit">Image « ${esc(ref)} » introuvable dans l’onglet Images de cet article.</p>` : "";
  const legende = leg || (k >= 0 ? imagesVisibles(art)[k].leg : "");
  const cls = pos.indexOf("gauche") >= 0 ? "gauche" : pos.indexOf("large") >= 0 || pos.indexOf("pleine") >= 0 ? "large" : "droite";
  return `<figure class="fig ${cls}"><img src="${esc(src)}" alt="${esc(plain(legende))}" loading="lazy" referrerpolicy="no-referrer" data-zoom="${esc(art.id)}" data-k="${k}" data-src="${esc(src)}" data-leg="${esc(legende)}">${legende ? `<figcaption>${inline(legende, art)}</figcaption>` : ""}</figure>`;
}
function bloc(txt, art) {
  let h = "", ul = false;
  for (let l of String(txt || "").split("\n")) {
    let avant = "";
    if (art) l = l.replace(/\[\[image:([^\]]+)\]\]/g, (m, s) => { avant += figure(s, art); return ""; })
      .replace(/\[\[plan:([^\]|]+)\]\]/g, (m, id) => { avant += planHtml(id.trim()); return ""; });
    if (/^\s*[-•] /.test(l)) { if (!ul) { h += avant + "<ul>"; ul = true; } else h += avant; h += `<li>${inline(l.replace(/^\s*[-•] /, ""), art)}</li>`; }
    else { if (ul) { h += "</ul>"; ul = false; } h += avant; if (l.trim()) h += `<p>${inline(l, art)}</p>`; }
  }
  return h + (ul ? "</ul>" : "");
}
const plain = s => String(s || "").replace(/\[\[(?:image|plan):[^\]]*\]\]/g, "").replace(/\[\[(?:livre:)?[^\]|]+\|([^\]]+)\]\]/g, "$1")
  .replace(/\[\[([^\]]+)\]\]/g, (m, id) => byId[id] ? byId[id].titre : id).replace(/\{\{\d+\}\}/g, "").replace(/\*\*/g, "");

/* ---------- blasons et portraits ---------- */
const MEUBLES = {
  bouclier: '<path d="M50 38 70 46v18c0 12-9 20-20 25-11-5-20-13-20-25V46z" fill="none" stroke="#f3e6c8" stroke-width="4"/>',
  epee: '<path d="M50 30v52M40 70h20M47 82h6v8h-6z" stroke="#f3e6c8" stroke-width="4" fill="none"/>',
  plume: '<path d="M64 30C40 40 36 62 38 86M64 30c-4 18-12 30-24 40" stroke="#f3e6c8" stroke-width="3" fill="none"/>',
  corbeau: '<path d="M30 66c10-14 24-22 40-18l8-6-2 10c-6 10-20 16-34 14l-6 8z" fill="#f3e6c8"/>',
  tour: '<path d="M38 88V50h24v38M36 50h28l-4-12H40z" fill="none" stroke="#f3e6c8" stroke-width="3"/>',
  livre: '<path d="M28 44c8-4 16-4 22 2 6-6 14-6 22-2v36c-8-4-16-4-22 2-6-6-14-6-22-2z" fill="none" stroke="#f3e6c8" stroke-width="3"/>',
  enclume: '<path d="M30 52h40c0 8-6 10-12 10v10h8v6H34v-6h8V62c-8 0-12-4-12-10z" fill="#f3e6c8"/>',
  crane: '<circle cx="50" cy="54" r="14" fill="#f3e6c8"/><rect x="43" y="64" width="14" height="10" fill="#f3e6c8"/><circle cx="45" cy="54" r="3.5" fill="#2e2a26"/><circle cx="55" cy="54" r="3.5" fill="#2e2a26"/>',
  serpent: '<path d="M36 82c20 0 28-10 18-18s-14-14 2-22c6-3 10-2 12 1" stroke="#f3e6c8" stroke-width="5" fill="none" stroke-linecap="round"/>',
  loup: '<path d="M32 76 40 46l6 8h8l6-8 8 30-18 10z" fill="none" stroke="#f3e6c8" stroke-width="3"/>',
  coeur: '<path d="M50 84C30 70 28 54 36 48s14-2 14 6c0-8 6-12 14-6s6 22-14 36z" fill="#f3e6c8"/>',
  lion: '<path d="M36 80V58c0-10 6-16 14-16s14 6 14 16v8l8 4-8 4v6M42 54h2M56 54h2" fill="none" stroke="#f3e6c8" stroke-width="3"/>',
  cerf: '<path d="M50 84V58M50 58l-12-14-4-10M38 44l-8 2M50 58l12-14 4-10M62 44l8 2M44 66h12" fill="none" stroke="#f3e6c8" stroke-width="3"/>',
  aigle: '<path d="M50 48l-6 8-16-8 6 16 16 6 16-6 6-16-16 8zM50 70v14" fill="none" stroke="#f3e6c8" stroke-width="3"/>',
  couronne: '<path d="M32 74V50l10 10 8-16 8 16 10-10v24z" fill="none" stroke="#f3e6c8" stroke-width="3"/>',
  etoile: '<path d="M50 36l5 15h16l-13 9 5 16-13-10-13 10 5-16-13-9h16z" fill="#f3e6c8"/>'
};
function clair(c) { const m = /^#?([0-9a-f]{6})$/i.exec(c || ""); if (!m) return false; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 170; }
const VERSION_SITE = "2026-11-30a";
let BLASON_EXT = null, BLASON_LIB = null, BLASON_FIGS_LIB = null, blasonId = 0;   // regBlasonSvg de l'ancien RegistreBlasons, s'il est collé dans blasons.js
const TEINTES = [["bleu marine", "#24395e"], ["bleu nuit", "#1f2d4f"], ["bleu clair", "#7aa3c8"], ["bleu ciel", "#8fb8d8"], ["azur fonce", "#2c4f7c"], ["azur", "#4a73a8"], ["bleu", "#3d5f8f"],
  ["rouge profond", "#7d1f22"], ["rouge sang", "#8a1c1c"], ["rouge vif", "#c0392b"], ["gueules", "#b0302a"], ["rouge", "#a8302b"], ["pourpre", "#6b3a6e"], ["violet", "#6b4a8a"],
  ["vert fonce", "#2e5236"], ["vert foret", "#2f4a2e"], ["vert olive", "#6b7034"], ["vert", "#3f7a4a"], ["sinople", "#3f7a4a"], ["champagne", "#e8d9a8"], ["jaune dore", "#d4a93a"], ["jaune", "#dcbf4a"],
  ["or", "#d4a93a"], ["argent", "#dcdcd6"], ["blanc", "#ecebe6"], ["gris moyen", "#8a8a88"], ["gris", "#9a9a96"], ["noir", "#2b2a28"], ["sable", "#2b2a28"], ["brun", "#6e4b32"], ["orange", "#d27a32"], ["turquoise", "#3c8c8a"], ["bronze", "#9a6b3a"], ["cuivre", "#b06a3a"]];
const FAMILLES = [[/lion|griffon|tigre|ours/, "lion"], [/aigle|phenix|coq|corbeau|faucon|oiseau/, "aigle"], [/hibou|chouette/, "chouette"], [/dragon|serpent|wyverne|hydre/, "serpent"],
  [/cerf|licorne|cheval|taureau|belier|chevre/, "cerf"], [/loup|renard|chien/, "loup"], [/baleine|phoque|loutre|poisson|dauphin/, "poisson"], [/couronne/, "couronne"], [/etoile|soleil/, "etoile"],
  [/tour|chateau/, "tour"], [/epee/, "epee"], [/livre/, "livre"], [/crane/, "crane"], [/enclume|marteau/, "enclume"], [/plume/, "plume"], [/rose|fleur|lys/, "rose"], [/coeur/, "coeur"]];
const MEUBLES_EXTRA = {
  chouette: '<ellipse cx="50" cy="60" rx="14" ry="18" fill="#f3e6c8"/><circle cx="44" cy="54" r="4" fill="#2e2a26"/><circle cx="56" cy="54" r="4" fill="#2e2a26"/><path d="M38 44l4 6M62 44l-4 6" stroke="#f3e6c8" stroke-width="3"/>',
  poisson: '<path d="M28 60c10-12 30-14 42 0-12 14-32 12-42 0zM70 60l10-8v16z" fill="#f3e6c8"/><circle cx="38" cy="58" r="2.5" fill="#2e2a26"/>',
  rose: '<circle cx="50" cy="58" r="12" fill="#f3e6c8"/><circle cx="50" cy="58" r="5" fill="none" stroke="#2e2a26" stroke-width="2"/><path d="M50 46v-6M62 58h6M50 70v6M38 58h-6" stroke="#f3e6c8" stroke-width="4"/>'
};
function blasonDecrit(a, w) {
  const d = sansAccent(a.blason && a.blason.d).toLowerCase().replace(/[()]/g, " ");
  if (!d) return "";
  const id = "bl" + (++blasonId), h = Math.round(w * 118 / 100);
  let champ = /^#[0-9a-f]{6}$/i.test(a.blason.c || "") ? a.blason.c : "#8a8a88";
  for (const [n, c] of TEINTES) if (new RegExp("\\b" + n + "\\b").test(d)) { champ = c; break; }
  const metal = clair(champ) ? "#2b2a28" : "#e9dcb8", trait = clair(champ) ? "#2b2a28" : "#f3e6c8";
  const forme = /ecu rond/.test(d) ? "M10 8H90V58A40 40 0 0 1 10 58Z" : /ogival/.test(d) ? "M10 8H90V50Q90 92 50 112Q10 92 10 50Z" : /arrondi/.test(d) ? "M10 8H90V70Q90 104 50 112Q10 104 10 70Z" : /losange/.test(d) ? "M50 4L94 60L50 116L6 60Z" : "M10 8H90V58Q90 98 50 112Q10 98 10 58Z";
  let [avant, apres] = d.split(/ orne(?:e)? d/);
  if (apres == null) { const m = / (?:a la |a l'|a l’|au |aux )(.+)$/.exec(avant); if (m) { apres = m[1]; avant = avant.slice(0, m.index); } }
  const charge = (apres || "").split(" et ")[0] || "", orn = (apres || "").split(" et ").slice(1).join(" et ");
  let part = "";
  if (/barre ondee|ondee|ondes/.test(avant)) part = '<path d="M-10 92 Q10 80 25 72 T55 46 T85 22 T115 0 L115 22 Q100 34 85 44 T55 70 T25 96 T-10 116Z"/>';
  else if (/chevron/.test(avant)) part = '<path d="M0 86L50 40L100 86V104L50 58L0 104Z"/>';
  else if (/sautoir/.test(avant)) part = '<path d="M0 0L14 0L100 106V120L86 120L0 14ZM100 0V14L14 120H0V106L86 0Z"/>';
  else if (/fasce/.test(avant)) part = '<rect x="0" y="44" width="100" height="22"/>';
  else if (/barre/.test(avant)) part = '<path d="M110 -5L125 10L10 125L-5 110Z"/>';
  else if (/bande/.test(avant)) part = '<path d="M-10 10L5 -5L120 110L105 125Z"/>';
  else if (/\bpal\b/.test(avant)) part = '<rect x="39" y="0" width="22" height="120"/>';
  else if (/croix/.test(avant)) part = '<rect x="40" y="0" width="20" height="120"/><rect x="0" y="40" width="100" height="20"/>';
  else if (/parti/.test(avant)) part = '<rect x="50" y="0" width="50" height="120" opacity=".55"/>';
  else if (/coupe/.test(avant)) part = '<rect x="0" y="60" width="100" height="60" opacity=".55"/>';
  else if (/ecartele/.test(avant)) part = '<rect x="50" y="0" width="50" height="60" opacity=".55"/><rect x="0" y="60" width="50" height="60" opacity=".55"/>';
  else if (/bordure/.test(avant)) part = '<path d="M0 0H100V120H0Z M16 16V60Q16 88 50 98Q84 88 84 60V16Z" fill-rule="evenodd"/>';
  let fam = ""; for (const [re, f] of FAMILLES) if (re.test(charge)) { fam = f; break; }
  let meuble = MEUBLES_EXTRA[fam] || MEUBLES[fam] || "";
  if (meuble) meuble = meuble.replace(/#f3e6c8/g, trait).replace(/#2e2a26|#2a1f17/g, champ);
  const fond = '<g fill="' + metal + '" opacity="' + (meuble ? ".45" : ".9") + '">' + part + "</g>";
  let haut = "", bas = "", derriere = "";
  if (/couronne|cimier|heaume/.test(orn)) haut = `<path d="M30 6V-8L40 0L50 -12L60 0L70 -8V6Z" fill="#d4a93a" stroke="#3a352e" stroke-width="1.5"/>`;
  if (/ruban|devise|banderole/.test(orn)) bas = `<path d="M8 110Q50 124 92 110L96 122Q50 136 4 122Z" fill="#ecebe6" stroke="#3a352e" stroke-width="1.5"/>`;
  if (/epee/.test(orn)) derriere = `<path d="M4 -6L96 126M96 -6L4 126" stroke="#8a8a88" stroke-width="5"/>`;
  if (/lierre|laurier|feuill/.test(orn)) derriere += `<path d="M6 100Q-4 60 10 20M94 100Q104 60 90 20" stroke="#3f7a4a" stroke-width="5" fill="none" stroke-dasharray="6 4"/>`;
  return `<svg width="${w}" height="${h}" viewBox="-6 -14 112 150" aria-hidden="true"><defs><clipPath id="${id}"><path d="${forme}"/></clipPath></defs>${derriere}<g clip-path="url(#${id})"><rect x="0" y="0" width="100" height="120" fill="${champ}"/>${fond}<g transform="translate(0,2)" style="paint-order:stroke" stroke="${champ}" stroke-width="0">${meuble}</g></g><path d="${forme}" fill="none" stroke="#3a352e" stroke-width="2.5"/>${haut}${bas}</svg>`;
}
/* Description étendue, en plus du format de RegistreBlasons :
   - écu uni : « Écu rond Pourpre orné d'un Lion et Couronne » (sans « avec … ») ;
   - couleur de la pièce : « … avec Fasce d'or orné d'un … », « … avec Pal de bleu marine orné d'un … ». */
const PIECES = ["pal", "fasce", "bande", "barre ondee"];
const normB = s => sansAccent(String(s || "")).toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
function lireBlason(desc) {
  let t = normB(desc), forme = "classique", m;
  if (!t) return null;
  if ((m = t.match(/^ecu (rond|arrondi|ogival)\s+/))) { forme = m[1]; t = t.slice(m[0].length); }
  let champ, piece = "", meuble, orn = "";
  if ((m = t.match(/^(.+?)\s+avec\s+(.+?)\s+orne d'une?\s+(.+?)(?:\s+et\s+(.+))?$/))) { champ = m[1]; piece = m[2]; meuble = m[3]; orn = m[4] || ""; }
  else if ((m = t.match(/^(.+?)\s+orne d'une?\s+(.+?)(?:\s+et\s+(.+))?$/))) { champ = m[1].replace(/\s+uni$/, ""); meuble = m[2]; orn = m[3] || ""; }
  else return null;
  let pc = "";
  if (piece) {
    const q = piece.match(/^(pal|fasce|bande|barre ondee)(?:\s+(?:de |d'|d’)(.+))?$/);
    if (q) { piece = q[1]; pc = q[2] || ""; }
  }
  return {forme, champ, partition: piece, pcouleur: pc, meuble, ornement: orn};
}
function blasonLibSvg(desc, taille, autonome) {
  if (!BLASON_LIB) return "";
  const b = lireBlason(desc); if (!b) return "";
  let svg = "";
  try { svg = BLASON_LIB.svg({forme: b.forme, champ: b.champ, partition: b.partition, meuble: b.meuble, ornement: b.ornement}, {size: taille, standalone: !!autonome}); } catch (e) { return ""; }
  const hex = b.pcouleur && BLASON_LIB.colors[b.pcouleur];
  if (hex) svg = svg.replace(/(<g clip-path="url\(#[^)]+\)">)([\s\S]*?)(<\/g>)/, (x, a, mid, c) => a + mid.replace(/(fill|stroke)="#(?:d4af37|23232b)"/g, '$1="' + hex + '"') + c);
  return svg;
}
async function chargerBlasons() {
  try {
    const rep = await fetch("blasons.js", {cache: "no-cache"}); if (!rep.ok) return;
    let code = await rep.text();
    // Fichier HTML d'Apps Script (RegistreBlasons) : on ne garde que le contenu des balises <script> placées en début de ligne.
    const blocs = []; code.replace(/(?:^|\n)[ \t]*<script[^>]*>([\s\S]*?)<\/script>/gi, (m, c) => { blocs.push(c); return m; });
    if (blocs.length) code = blocs.join("\n");
    code = code.replace(/<\?[\s\S]*?\?>/g, "");   // balises de modèle Apps Script <?= ?>
    if (!/function\s+regBlasonSvg|regBlasonSvg\s*=/.test(code)) return;
    const r = new Function("esc", "MEUBLES", "clair", code + "\n;return {f: typeof regBlasonSvg === 'function' ? regBlasonSvg : null, B: typeof BLASON !== 'undefined' ? BLASON : null, G: typeof BLASON_FIGS !== 'undefined' ? BLASON_FIGS : null};")(esc, MEUBLES, clair);
    if (!r || !r.f) return;
    // Les figures sont des <use href="#blf-…"> : il faut le « sprite » (les tracés) une fois dans la page.
    if (r.B && typeof r.B.sprite === "function" && !document.getElementById("spriteBlasons")) {
      const div = document.createElement("div"); div.id = "spriteBlasons";
      div.setAttribute("aria-hidden", "true"); div.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
      div.innerHTML = r.B.sprite(); document.body.appendChild(div);
    }
    BLASON_EXT = r.f; BLASON_LIB = r.B; BLASON_FIGS_LIB = r.G; if (D) route();
  } catch (e) { console.warn("blasons.js ignoré (les blasons sont dessinés d'après la description) :", e); }
}
function blason(a, w) {
  w = w || 110;
  const b = a.blason || {};
  if (b.d && BLASON_LIB) { const s = blasonLibSvg(b.d, w); if (s) return s; }
  if (BLASON_EXT) { try { const s = String(BLASON_EXT(b, w) || ""); if (/<svg[\s>]/i.test(s)) return s; } catch (e) { console.warn("regBlasonSvg :", e); } }
  if (b.d) { const s = blasonDecrit(a, w); if (s) return s; }
  const h = Math.round(w * 118 / 100), c = /^#[0-9a-f]{3,6}$/i.test(b.c) ? b.c : "#6b655c";
  let meuble = MEUBLES[b.m] || `<text x="50" y="68" text-anchor="middle" font-family="Cinzel,serif" font-size="34" font-weight="700" fill="#f3e6c8">${esc((a.titre || "?").replace(/^(L’|L'|Le |La |Les |Maison )/, "").charAt(0).toUpperCase())}</text>`;
  if (clair(c)) meuble = meuble.replace(/#f3e6c8/g, "#2a1f17");
  return `<svg width="${w}" height="${h}" viewBox="0 0 100 118" aria-hidden="true"><path d="M10 8h80v46c0 30-20 48-40 58C30 102 10 84 10 54z" fill="${c}" stroke="#8f887d" stroke-width="2"/><g transform="translate(0,2)">${meuble}</g></svg>`;
}
function vignette(a, cls) {
  if (a && a.portrait) return `<img class="${cls || ""}" src="${esc(a.portrait)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
  return blason(a || {}, 40);
}
function imagesVisibles(a) { return (a.images || []).filter(im => im.src && (mjActif() || im.rev === "connu")); }

/* ---------- pastilles d'état (MJ) ---------- */
const pastille = rev => mjActif() ? ` <span class="etat ${rev}">${ETAT_LIB[rev] || ""}</span>` : "";
function bandeauMj() {
  const b = $("#bandeau-mj");
  if (!estMj) { b.innerHTML = ""; return; }
  b.className = "bandeau-mj";
  b.innerHTML = vueJoueur
    ? `<div><b>VUE JOUEUR</b><span>Ce que voient les joueurs.</span><button type="button" data-act="vue">Revenir à la vue MJ</button></div>`
    : `<div><b>MODE MJ</b><span>Tout est visible : pastilles d’état, liens violets vers les articles cachés, notes du MJ. Les modifications se font dans la feuille.</span><a class="btn-mj" href="#/relecture">Relecture</a><button type="button" data-act="vue">Voir comme un joueur</button><button type="button" data-act="recharger">Recharger la feuille</button>${window.BIB && TOUT ? window.BIB.choixMj(TOUT.persos) : ""}</div>`;
}

/* ---------- pages ---------- */
const vue = () => $("#vue");
function menuActif(k) {
  document.querySelectorAll("#menu a, .entete a.outil[data-nav]").forEach(a => a.classList.toggle("on", !!k && a.dataset.nav === k));
  document.querySelectorAll("#menu .dd").forEach(d => { d.classList.toggle("on", !!d.querySelector("a.on")); d.classList.remove("ouvert"); d.querySelector(".dd-btn").setAttribute("aria-expanded", "false"); });
  const f = document.activeElement; if (f && f.closest && f.closest("#menu .dd")) f.blur();
}
function titrePage(t) { document.title = t ? t + " — Registre des Archives" : "Registre des Archives impériales"; }

function regnes() { return D.frise.filter(x => x.frise === "couronnes" && x.type === "regne"); }
function fAn(a) { return a < 0 ? "–" + Math.abs(a).toLocaleString("fr-FR") : a.toLocaleString("fr-FR").replace(/\s/g, "") + " AR"; }
function imageFrise(x) { return x.src || (byId[x.art] && byId[x.art].portrait) || ""; }

function uneDuJour(lis) {
  const riche = a => a.portrait && a.chapo && a.type !== "maison" && a.sections.length >= 2;
  const pool = [...new Set([...(D.accueil.unes || []).map(id => byId[id]).filter(a => a && lisible(a)), ...lis.filter(riche)])];
  if (!pool.length) return lis[0];
  return pool[Math.floor(Date.now() / 864e5) % pool.length];
}
function rendreAccueil() {
  menuActif("accueil"); titrePage("");
  const lis = D.articles.filter(lisible);
  const une = uneDuJour(lis);
  let h = `<div class="cadre"><section class="une-ligne">`;
  if (une) h += `<article class="une"><div class="une-img">${une.portrait ? `<img src="${esc(une.portrait)}" alt="" referrerpolicy="no-referrer">` : blason(une, 180)}</div>
    <div class="une-txt"><span class="rubrique">Article à la une</span><h1>${esc(une.titre)}</h1>${une.sous ? `<p class="sous">${esc(une.sous)}</p>` : ""}
    <div>${bloc(une.chapo, une)}</div>
    <div class="pastilles">${une.cats.slice(0, 3).map(c => `<a class="pastille" href="#/cat/${slug(c)}">${esc(c)}</a>`).join("")}${imagesVisibles(une).length ? `<span class="pastille">${imagesVisibles(une).length} image${imagesVisibles(une).length > 1 ? "s" : ""}</span>` : ""}</div>
    <a class="btn" href="${hrefArt(une.id)}">Lire l’article</a></div></article>`;
  h += `<aside class="cote"><div class="boite"><h2 class="rubrique">Pour jouer</h2><ul class="liste-ins">
    <li><a href="#/commencer">Par où commencer</a><br><span class="muted">Les articles à lire avant d’entrer dans l’Empire</span></li>
    <li><a href="#/magie">Magie</a><br><span class="muted">Domaines, écoles, académies et cursus</span></li>
    <li><a href="#/origines">Origines</a><br><span class="muted">Les sept groupes et leurs voies</span></li>
    <li><a href="#/personnage">Personnage</a><br><span class="muted">Créer ou imprimer une fiche</span></li></ul>`;
  h += `</div>`;
  if (D.accueil.saviez.length) {
    const x = D.accueil.saviez[Math.floor(Date.now() / 864e5) % D.accueil.saviez.length];
    h += `<div class="boite"><h2 class="rubrique">Le saviez-vous ?</h2><p style="margin:0;font-size:15px;line-height:1.55">${inline(x.txt)}${x.art && byId[x.art] ? ` <a data-id="${esc(x.art)}" href="${hrefArt(x.art)}">(en savoir plus)</a>` : ""}</p></div>`;
  }
  h += `</aside></section>`;
  if (window.BIB && window.BIB.cle()) h += `<section class="section-acc" id="bib-accueil"></section>`;
  const R = regnes();
  if (R.length) {
    h += `<section class="section-acc"><div class="entre"><h2 class="h-section" style="margin:0">Les ${R.length > 1 ? R.length + " " : ""}Couronnes</h2><a href="#/frise">Ouvrir la frise chronologique →</a></div><div style="overflow-x:auto"><div class="couronnes" style="grid-template-columns:repeat(${R.length},minmax(0,1fr));min-width:${R.length * 34}px">`;
    R.forEach((x, i) => { const src = imageFrise(x); h += `<a href="#/frise/${i}" title="${esc(x.titre)}">${src ? `<img src="${esc(src)}" alt="${esc(x.titre)}" loading="lazy" referrerpolicy="no-referrer">` : `<span class="vide"></span>`}</a>`; });
    h += `</div></div><div class="bornes"><span>${R[0].debut} AR · ${esc(R[0].titre)}</span><span>${R[R.length - 1].debut} AR · ${esc(R[R.length - 1].titre)}</span></div></section>`;
  }
  const comptes = {}; lis.forEach(a => comptes[a.type] = (comptes[a.type] || 0) + 1);
  h += `<section class="section-acc"><h2 class="h-section">Parcourir les Archives</h2><div class="portails">`;
  Object.keys(TYPES).filter(k => comptes[k]).forEach(k => h += `<a class="portail" href="#/type/${k}"><span class="pn">${TYPES[k].pl}</span><span class="pd">${DESC_TYPE[k]}</span><span class="pc">${comptes[k]} article${comptes[k] > 1 ? "s" : ""}</span></a>`);
  h += `</div></section><section class="section-acc deux">`;
  if (D.accueil.actu.length) h += `<div class="boite claire"><h2 class="rubrique">Actualité de l’Empire</h2>${D.accueil.actu.map(x => `<p style="margin:0 0 8px;font-size:15px;line-height:1.55">${inline(x.txt)}</p>`).join("")}</div>`;
  h += `<div class="boite claire"><h2 class="rubrique">Cartes et plans</h2><ul class="cartes-acc">${D.cartes.map(c => `<li><a href="#/cartes/${encodeURIComponent(c.id)}">${esc(c.titre)}</a>${c.sous ? `<span class="muted"> · ${esc(c.sous)}</span>` : ""}</li>`).join("")}</ul><a href="#/cartes">Toutes les cartes →</a></div>`;
  h += `</section></div>`;
  vue().innerHTML = h;
  if (window.BIB) window.BIB.blocAccueil(document.getElementById("bib-accueil"));
}

function rendreArticle(id) {
  const a = byId[id];
  if (!a || !visible(a)) return rendreIntrouvable(id);
  menuActif(""); titrePage(a.titre); retenir(a.id);
  const T = TYPES[a.type] || TYPES.lieu, m = mjActif();
  const scelle = a.rev === "scelle" && !m;
  const secs = a.sections;
  const imgs = imagesVisibles(a);
  const vs = (a.voir || []).filter(v => byId[v.cible] && visible(byId[v.cible]) && (m || v.rev === "connu"));
  const plansAuto = (a.plans || []).filter(pid => !(a.chapo + secs.map(s => s.txt).join("")).includes("[[plan:" + pid));
  // sommaire
  let toc = `<nav class="sommaire" aria-label="Sommaire"><p class="rubrique">Sommaire</p><ol><li><a href="#haut" data-sec="haut">Début</a></li>`;
  if (!scelle) {
    secs.forEach((s, i) => toc += `<li><a class="${s.rev !== "connu" && !m ? "sc" : ""}" href="#s-${i}" data-sec="s-${i}">${esc(s.t)}${s.rev === "scelle" && !m ? " · scellé" : ""}</a></li>`);
    if (plansAuto.length) toc += `<li><a href="#plans" data-sec="plans">Plans</a></li>`;
    if (imgs.length) toc += `<li><a href="#images" data-sec="images">Images (${imgs.length})</a></li>`;
    if (vs.length) toc += `<li><a href="#liens" data-sec="liens">Liens</a></li>`;
  }
  toc += `</ol></nav>`;
  let h = `<div class="art-cadre">${toc}<article class="article" id="haut">
    <p class="ariane"><a href="#/">Accueil</a> › <a href="#/type/${a.type}">${esc(T.pl)}</a>${a.cats[0] ? ` › <a href="#/cat/${slug(a.cats[0])}">${esc(a.cats[0])}</a>` : ""}${pastille(a.rev)}</p>
    <h1>${esc(a.titre)}</h1>${a.sous ? `<p class="sous">${esc(a.sous)}</p>` : ""}
    <div class="onglets"><a class="on" href="${hrefArt(a.id)}">Article</a><button class="droite" type="button" data-act="copier">Copier le lien</button></div>`;
  if (REDIR.depuis && REDIR.cible === a.id) h += `<p class="redir">(Redirigé depuis « ${esc(REDIR.depuis)} »)</p>`;
  if (scelle) {
    vue().innerHTML = h + `<div class="corps"><div class="texte"><div class="scelle-box"><span class="sceau petit">A</span>Cet article est scellé par les Archives. Vous savez qu’il existe, rien de plus.</div></div></div></article></div>`; return apres();
  }
  if (a.hat) h += `<p class="hat">${inline(a.hat)}</p>`;
  if (a.bandeau === "ebauche") h += `<div class="bandeau"><span class="sceau petit" style="background:#8a6a45">É</span><div><b>ÉBAUCHE</b>Les Archives n’en savent guère plus. Cet article s’étoffera à mesure que vous en apprendrez.</div></div>`;
  if (a.bandeau === "contest") h += `<div class="bandeau"><span class="sceau petit">S</span><div><b>SUJET SOUS SCEAU</b>Une partie de ce que l’on sait de ce sujet est réservée par les Archives. Ce qui suit est la doctrine publique.</div></div>`;
  // cartouche
  const carte = lienCarteArticle(a);
  let ib = `<aside class="infobox"><div class="ib-img">${a.portrait ? `<a href="#" data-zoom="${esc(a.id)}" data-k="-1" aria-label="Agrandir le portrait"><img src="${esc(a.portrait)}" alt="${esc(a.titre)}" referrerpolicy="no-referrer"></a>` : blason(a, 130)}</div><div class="ib-in">`;
  if (a.cit) ib += `<p class="ib-cit">${esc(a.cit)}</p>`;
  const info = a.info.filter(r => m || r.rev !== "cache");
  ib += `<dl class="ib-dl"><dt>Type</dt><dd>${esc(T.nom)}</dd>${info.map(r => `<dt class="${r.rev !== "connu" && m ? "mj" : ""}">${esc(r.k)}</dt><dd>${r.rev === "scelle" && !m ? `<i class="muted">scellé</i>` : inline(r.v, a)}${m && r.rev !== "connu" ? pastille(r.rev) : ""}</dd>`).join("")}</dl>`;
  if (carte) ib += `<a class="btn" href="${esc(carte)}">Voir sur la carte de l’île</a>`;
  D.cartes.filter(c => c.art === a.id).forEach(c => ib += `<a class="btn" href="#/cartes/${encodeURIComponent(c.id)}">Ouvrir le plan : ${esc(c.titre)}</a>`);
  ib += `</div></aside>`;
  // texte
  let tx = `<div class="texte"><div class="chapo">${bloc(a.chapo, a)}</div>`;
  secs.forEach((s, i) => {
    tx += `<h2 id="s-${i}" class="${s.rev === "scelle" && !m ? "sc" : ""}">${esc(s.t)}${pastille(s.rev)}</h2>`;
    if (s.rev === "scelle" && !m) tx += `<div class="scelle-box"><span class="sceau petit">A</span>Ce passage est scellé par les Archives. Vous savez qu’il existe, rien de plus.</div>`;
    else tx += `<div class="sec ${m && s.rev !== "connu" ? "mjcache" : ""}">${bloc(s.txt, a)}</div>`;
  });
  if (plansAuto.length) { tx += `<h2 id="plans">Plans</h2>`; plansAuto.forEach(pid => tx += planHtml(pid)); }
  tx += `</div>`;
  h += `<div class="corps">${tx}${ib}</div>`;
  if (imgs.length) {
    h += `<div class="texte"><h2 id="images">Images</h2></div><div class="galerie">`;
    imgs.forEach((im, k) => h += `<button type="button" data-zoom="${esc(a.id)}" data-k="${k}"><img src="${esc(im.src)}" alt="" loading="lazy" referrerpolicy="no-referrer">${im.leg ? `<span>${esc(plain(im.leg))}</span>` : ""}${m && im.rev !== "connu" ? pastille(im.rev) : ""}</button>`);
    h += `</div>`;
  }
  if (vs.length) {
    h += `<div class="texte"><h2 id="liens">Liens</h2></div><div class="liens-art"><div class="pastilles">`;
    vs.forEach(v => { const b = byId[v.cible]; h += `<a class="lienp ${b.rev === "cache" ? "cache" : ""}" data-id="${esc(b.id)}" href="${hrefArt(b.id)}">${esc(b.titre)}${v.nature ? ` <i>· ${esc(v.nature)}</i>` : ""}${m && v.rev !== "connu" ? pastille(v.rev) : ""}</a>`; });
    h += `</div></div>`;
  }
  if (m && a.mj) h += `<div class="marge-mj"><b>NOTES DU MJ</b>${bloc(a.mj, null)}</div>`;
  const P = D.palettes[a.palette];
  if (P) {
    h += `<div class="palette"><p class="rubrique">${esc(P.t)}</p>`;
    P.g.forEach(([g, ids]) => {
      const items = ids.map(id => { const b = byId[id]; if (!b || !visible(b)) return ""; return b.id === a.id ? `<b>${esc(b.titre)}</b>` : `<a class="lien ${b.rev === "cache" ? "cache" : ""}" data-id="${esc(b.id)}" href="${hrefArt(b.id)}">${esc(b.titre)}</a>`; }).filter(Boolean).join("");
      if (items) h += `<div class="pg">${g ? `<b>${esc(g)}</b>` : ""}<span>${items}</span></div>`;
    });
    h += `</div>`;
  }
  h += `<p class="pied-art">${a.cats.length ? "Catégories : " + a.cats.map(c => `<a href="#/cat/${slug(c)}">${esc(c)}</a>`).join(" · ") : ""}${m && a.maj ? ` · Modifié le ${esc(a.maj)}` : ""}</p>`;
  vue().innerHTML = h + `</article></div>`;
  apres();
}
function apres() { window.scrollTo(0, 0); activerPlans(); espionSommaire(); }
function rendreIntrouvable(id) {
  menuActif(""); titrePage("Introuvable");
  vue().innerHTML = `<div class="cadre"><div class="boite"><h1 class="h-section">Rien aux Archives</h1><p>Aucun article ne porte ce nom${id ? ` (« ${esc(id)} »)` : ""}, ou vos personnages n’en ont jamais entendu parler.</p><p><a href="#/">Retour à l’accueil</a></p></div></div>`;
}

/* ---------- listes ---------- */
function pageListe(rub, titre, intro, items) {
  const grp = {};
  items.slice().sort((x, y) => x.titre.localeCompare(y.titre, "fr")).forEach(a => { const L = sansAccent(a.titre.replace(/^(L’|L'|Le |La |Les )/, "")).charAt(0).toUpperCase(); (grp[L] = grp[L] || []).push(a); });
  let h = `<div class="cadre"><div class="article" style="max-width:none"><p class="ariane"><a href="#/">Accueil</a> › ${esc(rub)}</p><h1>${esc(titre)}</h1>${intro ? `<p class="sous">${intro}</p>` : ""}<div class="lettres">`;
  Object.keys(grp).sort().forEach(L => h += `<div class="grp"><h3>${esc(L)}</h3><ul>${grp[L].map(a => `<li><a class="lien ${a.rev === "cache" ? "cache" : ""}" data-id="${esc(a.id)}" href="${hrefArt(a.id)}">${esc(a.titre)}</a></li>`).join("")}</ul></div>`);
  if (!items.length) h += `<p class="muted">Aucun article connu.</p>`;
  vue().innerHTML = h + `</div></div></div>`; window.scrollTo(0, 0);
}
function rendreType(k) {
  const T = TYPES[k]; if (!T) return rendreAccueil();
  menuActif(""); titrePage(T.pl);
  pageListe("Portails", T.pl, esc(DESC_TYPE[k] || ""), D.articles.filter(a => a.type === k && visible(a)));
}
function rendreCategorie(s) {
  let nom = s; D.articles.forEach(a => a.cats.forEach(c => { if (slug(c) === s) nom = c; }));
  menuActif(""); titrePage(nom);
  pageListe("Catégorie", nom, "", D.articles.filter(a => visible(a) && a.cats.some(c => slug(c) === s)));
}
function rendreIndex() { menuActif("index"); titrePage("Index"); pageListe("Index", "Index de A à Z", "Tous les articles que vos personnages connaissent.", D.articles.filter(visible)); }
/* ---------- par où commencer ---------- */
function carteArt(a, txt) {
  return `<a class="lecture" data-id="${esc(a.id)}" href="${hrefArt(a.id)}"><span class="lec-img">${a.portrait ? `<img src="${esc(a.portrait)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : blason(a, 56)}</span>
    <span class="lec-t"><b>${esc(a.titre)}</b>${a.sous ? `<i>${esc(a.sous)}</i>` : ""}${txt ? `<span>${inline(txt)}</span>` : ""}</span></a>`;
}
function rendreCommencer() {
  menuActif("commencer"); titrePage("Par où commencer");
  const L = (D.accueil.commencer || []).filter(x => lisible(byId[x.art]));
  let h = `<div class="cadre"><div class="article" style="max-width:none"><p class="ariane"><a href="#/">Accueil</a> › Par où commencer</p><h1>Par où commencer</h1>
    <p class="sous">Quelques articles pour comprendre l’Empire avant d’y jouer. Lisez-les dans l’ordre, ou piochez.</p>`;
  if (!L.length) h += `<p class="muted">Les Archives n’ont pas encore préparé de parcours.</p>`;
  const grps = [];
  L.forEach(x => { let g = grps.find(y => y.t === x.grp); if (!g) grps.push(g = {t: x.grp, l: []}); g.l.push(x); });
  grps.forEach(g => {
    h += `<section class="section-acc">${g.t ? `<h2 class="h-section">${esc(g.t)}</h2>` : ""}<div class="lectures">${g.l.map(x => carteArt(byId[x.art], x.txt)).join("")}</div></section>`;
  });
  h += `<section class="section-acc"><h2 class="h-section">Et pour créer votre personnage</h2><div class="portails">
    <a class="portail" href="#/origines"><span class="pn">Origines</span><span class="pd">D’où vient votre personnage : les sept groupes et leurs voies.</span></a>
    <a class="portail" href="#/magie"><span class="pn">Magie</span><span class="pd">Domaines, écoles, académies et cursus.</span></a>
    <a class="portail" href="#/personnage"><span class="pn">Personnage</span><span class="pd">Créer ou imprimer une fiche.</span></a></div></section>`;
  vue().innerHTML = h + `</div></div>`; window.scrollTo(0, 0);
}

/* ---------- relecture (MJ) ---------- */
const MOTS_INTERDITS = [[/Sanité/i, "Sanité"], [/(^|[^\p{L}])Éteints?(?!\p{L})/u, "Éteints"], [/morts?[- ]vivants?/i, "morts-vivants"], [/(^|[^\p{L}])spectres?(?!\p{L})/iu, "spectre"]];
function rendreRelecture() {
  if (!mjActif()) return rendreIntrouvable("relecture");
  menuActif(""); titrePage("Relecture");
  const A = TOUT.articles, hors = A.filter(a => a.type !== "maison");
  const textes = a => [a.chapo, a.hat, ...a.sections.map(s => s.txt), ...a.info.map(r => r.v)].join("\n");
  const cites = new Set();
  A.forEach(a => { (textes(a).match(/\[\[[a-z0-9-]+/g) || []).forEach(m => { const id = m.slice(2); if (id !== a.id) cites.add(id); }); });
  const groupes = [
    ["Notes MJ encore à valider", "La note du MJ contient « à valider » ou « pas encore validé ».", A.filter(a => /à valider|pas encore valid|non valid/i.test(a.mj))],
    ["Mots retirés du lore", "Le texte emploie un mot que le MJ a retiré (Sanité, Éteints, morts-vivants, spectres).", A.map(a => { const t = textes(a); const m = MOTS_INTERDITS.filter(([r]) => r.test(t)).map(x => x[1]); return m.length ? Object.assign(Object.create(a), {_note: m.join(", ")}) : null; }).filter(Boolean)],
    ["Ébauches (hors maisons)", "Bandeau « Ébauche » en tête de l’article.", hors.filter(a => a.bandeau === "ebauche")],
    ["Articles sans aucune section", "Seulement un chapô (les maisons ne sont pas comptées).", hors.filter(a => !a.sections.length)],
    ["Jamais cités ailleurs", "Aucun autre article n’y renvoie par un lien [[…]] dans son texte.", hors.filter(a => !cites.has(a.id))],
    ["Sans lien vers un autre article", "Le texte ne contient aucun lien [[…]].", hors.filter(a => !/\[\[[a-z0-9-]+/.test(textes(a)))],
    ["Personnages, lieux et objets sans image", "Ni portrait ni image dans l’onglet Images.", hors.filter(a => ["personnage", "lieu", "objet"].includes(a.type) && !a.portrait && !a.images.length)]
  ];
  let h = `<div class="cadre"><div class="article" style="max-width:none"><p class="ariane"><a href="#/">Accueil</a> › Relecture</p><h1>Relecture du Registre</h1>
    <p class="sous">Ce qui reste à valider, à écrire ou à relier. Page réservée au MJ ; les corrections se font dans la feuille.</p><div class="relecture">`;
  groupes.forEach(([t, d, l]) => {
    h += `<details class="boite claire"${l.length && l.length < 40 ? " open" : ""}><summary><b>${esc(t)}</b> <span class="compte">${l.length}</span></summary><p class="muted">${esc(d)}</p>`;
    h += l.length ? `<ul class="rel-liste">${l.slice().sort((x, y) => x.titre.localeCompare(y.titre, "fr")).map(a => `<li><a class="lien ${a.rev === "cache" ? "cache" : ""}" data-id="${esc(a.id)}" href="${hrefArt(a.id)}">${esc(a.titre)}</a>${pastille(a.rev)}${a._note ? ` <span class="muted">· ${esc(a._note)}</span>` : ""}</li>`).join("")}</ul>` : `<p>Rien à signaler.</p>`;
    h += `</details>`;
  });
  vue().innerHTML = h + `</div></div></div>`; window.scrollTo(0, 0);
}

/* ---------- frises ---------- */
let FRISE_ID = "couronnes", FRISE_SEL = null, FRISE_EV = true;
const FRISE_OFF = {};
const COUL_CATS = ["#8a2a22", "#3b6a8a", "#4f7a45", "#7a4a7a", "#a0702a", "#2f6f6a", "#6a5a2a", "#5a4f8a"];
function catsFrise(E) {
  const m = new Map();
  E.slice().sort((a, b) => a.n - b.n).forEach(x => { const c = x.cat || "Autres"; if (!m.has(c)) m.set(c, COUL_CATS[m.size % COUL_CATS.length]); });
  if (m.has("Autres") && m.size > 1) { const v = m.get("Autres"); m.delete("Autres"); m.set("Autres", v); }
  return m;
}
function boutonsCats(E) {
  if (!E.length) return "";
  const m = catsFrise(E);
  if (m.size < 2 && !E.some(x => x.cat)) return `<button type="button" class="btn ${FRISE_EV ? "" : "leger"}" data-act="evts">Événements</button>`;
  return `<span class="fr-chips">${[...m].map(([c, col]) => { const off = FRISE_OFF[FRISE_ID + "|" + c]; return `<button type="button" class="fr-chip${off ? " off" : ""}" data-fcat="${esc(c)}" style="--c:${col}" aria-pressed="${off ? "false" : "true"}"><i></i>${esc(c)}</button>`; }).join("")}</span>`;
}
/* événements rangés par catégorie, chaque catégorie sur sa bande */
function blocEvenements(E, px, pc, W, balise) {
  if (!FRISE_EV || !E.length) return "";
  const m = catsFrise(E), avecCats = m.size > 1 || E.some(x => x.cat);
  let h = "";
  [...m].forEach(([c, col]) => {
    if (FRISE_OFF[FRISE_ID + "|" + c]) return;
    const liste = E.filter(x => (x.cat || "Autres") === c);
    let hauteur = 0; const der = [];
    const ev = liste.map(x => { const a = px(x.debut), x0 = a > W - 140 ? a - 140 : a; let r = 0; while (der[r] != null && x0 < der[r] + 10) r++; der[r] = x0 + 140; hauteur = Math.max(hauteur, r); return {x, r}; });
    h += `<div class="fr-cat" style="--c:${col}">${avecCats ? `<div class="fr-cat-t"><i></i>${esc(c)}</div>` : ""}<div class="fr-evts" style="height:${(hauteur + 1) * 62 + 4}px">`;
    ev.forEach(({x, r}) => {
      const droite = px(x.debut) > W - 140, [o, f] = balise(x);
      h += `${o} style="left:${pc(x.debut)};top:${r * 62}px${droite ? ";transform:translateX(-100%);text-align:right" : ""}"><span class="tr" style="height:12px${droite ? ";margin-left:auto" : ""}"></span>${esc(x.titre)}${etatMini(x)}<br><span class="muted">${x.fin == null ? fAn(x.debut) : fAn(x.debut) + " – " + fAn(x.fin)}</span>${f}`;
    });
    h += `</div></div>`;
  });
  return h;
}
const FRISE_ZOOM = {};
function frisesVisibles() { return (D.frises || []).filter(f => D.frise.some(x => x.frise === f.id)); }
function routeFrise(arg) {
  const [a, b] = String(arg || "").split("/");
  if (a === "") { FRISE_ID = "couronnes"; FRISE_SEL = null; }
  else if (/^\d+$/.test(a)) { FRISE_ID = "couronnes"; FRISE_SEL = Number(a); }
  else { if (FRISE_ID !== slug(a)) FRISE_SEL = null; FRISE_ID = slug(a); if (b != null && /^\d+$/.test(b)) FRISE_SEL = Number(b); }
  rendreFrise();
}
function ongletsFrises(F) {
  if (F.length < 2) return "";
  return `<div class="fr-onglets">${F.map(f => `<a href="#/frise/${esc(f.id)}" class="${f.id === FRISE_ID ? "on" : ""}">${esc(f.titre)}${mjActif() && f.rev !== "connu" ? ` <span class="etat ${f.rev}">${ETAT_LIB[f.rev]}</span>` : ""}</a>`).join("")}</div>`;
}
function rendreFrise(i) {
  menuActif("frise");
  const F = frisesVisibles();
  if (!F.length) {
    titrePage("Frise");
    vue().innerHTML = `<div class="cadre"><div class="boite"><h1 class="h-section">Frise</h1><p class="muted">L’onglet « ${esc(ONG.frise)} » de la feuille est vide ou absent.</p></div></div>`; return;
  }
  let f = F.find(x => x.id === FRISE_ID);
  if (!f) { f = F[0]; FRISE_ID = f.id; FRISE_SEL = null; }
  if (i != null) FRISE_SEL = i;
  titrePage(f.titre);
  const lignes = D.frise.filter(x => x.frise === f.id);
  if (lignes.some(x => x.type === "regne")) rendreFriseRegnes(f, F, lignes);
  else rendreFrisePeriodes(f, F, lignes);
}
function teteFrise(f, F, droite) {
  return `<div class="cadre">${ongletsFrises(F)}<div class="entre"><div><h1 class="h-section" style="font-size:36px;font-weight:600;margin:0">${esc(f.titre)}</h1>${f.sous ? `<p class="muted" style="margin:6px 0 0">${inline(f.sous)}</p>` : ""}${f.art && byId[f.art] && visible(byId[f.art]) ? `<p style="margin:6px 0 0"><a href="${hrefArt(f.art)}" data-id="${esc(f.art)}">Lire l’article : ${esc(byId[f.art].titre)} →</a></p>` : ""}</div>
    <div class="fr-outils">${droite}</div></div>`;
}

/* frise à portraits (les Couronnes) */
function rendreFriseRegnes(f, F, lignes) {
  const R = lignes.filter(x => x.type === "regne"), E = lignes.filter(x => x.type !== "regne");
  if (FRISE_SEL == null || !R[FRISE_SEL]) FRISE_SEL = R.length - 1;
  const debut = Math.min(...lignes.map(x => x.debut)), finMax = Math.max(...lignes.map(x => x.fin == null ? x.debut : x.fin));
  const FIN = Math.ceil((finMax + Math.max(20, (finMax - debut) * .02)) / 10) * 10, L = FIN - debut;
  const pc = a => ((a - debut) / L * 100).toFixed(3) + "%";
  let h = teteFrise(f, F, boutonsCats(E)) + `
    <div class="frise-boite"><div class="frise-in"><div class="fr-portraits">`;
  R.forEach((x, k) => {
    const src = imageFrise(x), on = k === FRISE_SEL, mid = (x.debut + (x.fin == null ? FIN : x.fin)) / 2, w = on ? 58 : 42, hh = on ? 78 : 56;
    if (src) h += `<img src="${esc(src)}" alt="" title="${esc(x.titre)}" data-frise="${k}" loading="lazy" referrerpolicy="no-referrer" style="bottom:${k % 2 ? 0 : 18}px;left:${pc(mid)};width:${w}px;height:${hh}px;margin-left:-${w / 2}px;${on ? "outline:3px solid var(--rouge);z-index:2" : "opacity:.85"}">`;
  });
  h += `</div><div class="fr-barres">`;
  R.forEach((x, k) => {
    const fin = x.fin == null ? FIN : x.fin, on = k === FRISE_SEL;
    h += `<button type="button" data-frise="${k}" title="${esc(x.titre)}" aria-label="${esc(x.titre)}" style="left:${pc(x.debut)};width:calc(${pc(fin - x.debut + debut)} - 2px);background:${on ? "var(--rouge)" : k % 2 ? "var(--barre1)" : "var(--barre2)"}${x.fin == null ? ";background-image:repeating-linear-gradient(90deg,transparent 0 6px,rgba(255,255,255,.5) 6px 8px)" : ""}"></button>`;
  });
  h += `</div><div class="fr-grad">`;
  const pas = L > 1500 ? 200 : L > 600 ? 100 : 50;
  for (let a = Math.ceil(debut / pas) * pas; a <= FIN; a += pas) if (a - debut > L * .02) h += `<span style="left:${pc(a)}">${a}</span>`;
  h += `<span style="left:${pc(debut)};transform:none">${fAn(debut)}</span></div>`;
  const Wc = Math.max(900, Math.min(vue().clientWidth || 1000, 1500) - 150);
  h += blocEvenements(E, a => (a - debut) / L * Wc, pc, Wc, x => { const lien = x.art && byId[x.art] && visible(byId[x.art]);
    return lien ? [`<a class="fr-ev" href="${hrefArt(x.art)}" data-id="${esc(x.art)}"`, `</a>`] : [`<span class="fr-ev"`, `</span>`]; });
  h += `</div></div>`;
  const x = R[FRISE_SEL];
  if (x) {
    const a = byId[x.art], src = imageFrise(x), rang = ["Première", "Deuxième", "Troisième", "Quatrième", "Cinquième", "Sixième", "Septième", "Huitième", "Neuvième", "Dixième", "Onzième", "Douzième", "Treizième", "Quatorzième", "Quinzième", "Seizième", "Dix-septième", "Dix-huitième", "Dix-neuvième", "Vingtième", "Vingt et unième", "Vingt-deuxième"][FRISE_SEL] || (FRISE_SEL + 1) + "e";
    h += `<section class="fr-fiche"><div class="img">${src ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer">` : a ? blason(a, 150) : ""}</div><div class="t">
      <span class="rubrique" style="margin:0">${f.id === "couronnes" ? rang + " Couronne" : "Règne"}</span><h2>${esc(x.titre)}</h2>
      <p class="muted" style="margin:0">${x.fin == null ? "depuis " + fAn(x.debut) + " · règne en cours" : fAn(x.debut) + " – " + fAn(x.fin) + " · " + (x.fin - x.debut) + " ans de règne"}</p>
      ${a && lisible(a) ? `<div style="font-size:17px;line-height:1.65;max-width:680px">${bloc(a.chapo, a)}</div>` : ""}
      <div class="actions">${a && visible(a) ? `<a class="btn" href="${hrefArt(a.id)}">Lire l’article</a>` : ""}<button type="button" class="btn leger" data-frise="${(FRISE_SEL + R.length - 1) % R.length}">← Précédent</button><button type="button" class="btn leger" data-frise="${(FRISE_SEL + 1) % R.length}">Suivant →</button></div></div></section>`;
  }
  vue().innerHTML = h + `</div>`;
}
function etatMini(x) { return mjActif() && x.rev !== "connu" ? ` <span class="etat ${x.rev}">${ETAT_LIB[x.rev]}</span>` : ""; }

/* frise à périodes et événements (Élythéa, les arts…), avec une autre frise en dessous pour l'échelle */
function rendreFrisePeriodes(f, F, lignes) {
  const P = lignes.filter(x => x.type !== "evenement"), E = lignes.filter(x => x.type === "evenement");
  const items = [...P, ...E].sort((a, b) => a.debut - b.debut || (a.type === "evenement") - (b.type === "evenement"));
  const ech = f.echelle && f.echelle !== f.id ? D.frise.filter(x => x.frise === f.echelle && x.type !== "evenement") : [];
  const fEch = ech.length ? (D.frises || []).find(z => z.id === f.echelle) : null;
  const tous = [...lignes, ...ech];
  const finDe = x => x.fin == null ? Math.max(...tous.map(y => y.fin == null ? y.debut : y.fin), x.debut) : x.fin;
  const debut0 = Math.min(...tous.map(x => x.debut)), fin0 = Math.max(...tous.map(x => x.fin == null ? x.debut : x.fin));
  const marge = Math.max(10, (fin0 - debut0) * .015);
  const debut = Math.floor((debut0 - marge) / 10) * 10, FIN = Math.ceil((fin0 + marge) / 10) * 10, L = FIN - debut;
  const z = FRISE_ZOOM[f.id] || 1, W = Math.round(Math.max(860, Math.min(vue().clientWidth || 1000, 1500) - 150) * z);
  const pc = a => ((a - debut) / L * 100).toFixed(4) + "%", px = a => (a - debut) / L * W;
  if (FRISE_SEL == null || !items[FRISE_SEL]) FRISE_SEL = -1;
  const outils = `<span class="muted petit">Échelle</span><button type="button" class="btn leger" data-fzoom="0.5" ${z <= 1 ? "disabled" : ""} aria-label="Dézoomer">−</button><span class="petit" style="min-width:34px;text-align:center">×${z}</span><button type="button" class="btn leger" data-fzoom="2" ${z >= 32 ? "disabled" : ""} aria-label="Zoomer">+</button>`
    + boutonsCats(E);
  let h = teteFrise(f, F, outils) + `<div class="frise-boite" id="frise-defil"><div class="frise-in" style="min-width:${W}px;width:${W}px">`;
  // bande de l'échelle (ex. l'Empire des Arcanes) sur toute la hauteur
  if (ech.length && (Math.max(...ech.map(finDe)) - Math.min(...ech.map(x => x.debut))) < L * .8) {
    const e0 = Math.min(...ech.map(x => x.debut)), e1 = Math.max(...ech.map(finDe));
    h += `<div class="fr-zone" style="left:${pc(e0)};width:${pc(e1 - e0 + debut)}" title="${esc(fEch ? fEch.titre : "")}"></div>`;
  }
  // périodes, rangées sur plusieurs lignes si elles se chevauchent
  const fins = [];
  const rangees = P.map(x => { const a = px(x.debut), b = px(finDe(x)); let r = 0; while (fins[r] != null && a < fins[r] + 2) r++; fins[r] = b; return r; });
  const nbR = Math.max(0, ...rangees) + 1;
  if (P.length) {
    h += `<div class="fr-periodes" style="height:${nbR * 34}px">`;
    P.forEach((x, k) => {
      const idx = items.indexOf(x), on = idx === FRISE_SEL, w = Math.max(px(finDe(x)) - px(x.debut), 3);
      h += `<button type="button" data-frise="${idx}" title="${esc(x.titre)} · ${fAn(x.debut)} – ${x.fin == null ? "aujourd’hui" : fAn(x.fin)}" style="left:${pc(x.debut)};width:${w - 2}px;top:${rangees[k] * 34}px;background:${on ? "var(--rouge)" : k % 2 ? "var(--barre1)" : "var(--barre2)"}${on ? ";color:#fff" : ""}${x.rev !== "connu" && mjActif() ? ";outline:2px dashed var(--mj);outline-offset:-2px" : ""}">${w > 60 ? `<span>${esc(x.titre)}</span>` : ""}</button>`;
    });
    h += `</div>`;
  }
  // graduation
  h += `<div class="fr-grad">`;
  const cible = L / (W / 110), pas = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000].find(p => p >= cible) || 10000;
  for (let a = Math.ceil(debut / pas) * pas; a <= FIN; a += pas) h += `<span style="left:${pc(a)}">${a < 0 ? "–" + Math.abs(a).toLocaleString("fr-FR") : a === 0 ? "1 AR" : a.toLocaleString("fr-FR")}</span>`;
  h += `</div>`;
  // échelle : l'autre frise en fines barres
  if (ech.length) {
    h += `<div class="fr-ech"><span class="fr-ech-t">${esc(fEch ? fEch.titre : "")}</span>`;
    ech.forEach((x, k) => { h += `<a href="#/frise/${esc(f.echelle)}/${D.frise.filter(y => y.frise === f.echelle && y.type === "regne").indexOf(x)}" title="${esc(x.titre)} · ${fAn(x.debut)} – ${x.fin == null ? "aujourd’hui" : fAn(x.fin)}" style="left:${pc(x.debut)};width:${Math.max(px(finDe(x)) - px(x.debut) - 1, 1)}px;background:${k % 2 ? "var(--barre1)" : "var(--barre2)"}"></a>`; });
    h += `</div>`;
  }
  // événements, par catégorie
  h += blocEvenements(E, px, pc, W, x => { const idx = items.indexOf(x); return [`<button type="button" class="fr-ev${idx === FRISE_SEL ? " on" : ""}" data-frise="${idx}"`, `</button>`]; });
  h += `</div></div>`;
  const x = items[FRISE_SEL];
  if (x) {
    const a = byId[x.art], src = imageFrise(x);
    h += `<section class="fr-fiche">${src || a ? `<div class="img">${src ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer">` : blason(a, 150)}</div>` : ""}<div class="t"${src || a ? "" : ` style="padding-left:30px"`}>
      <span class="rubrique" style="margin:0">${x.type === "evenement" ? "Événement" + (x.cat ? " · " + esc(x.cat) : "") : "Période"}${etatMini(x)}</span><h2>${esc(x.titre)}</h2>
      <p class="muted" style="margin:0">${x.type === "evenement" && x.fin == null ? fAn(x.debut) : fAn(x.debut) + " – " + (x.fin == null ? "aujourd’hui" : fAn(x.fin) + " · " + (x.fin - x.debut).toLocaleString("fr-FR") + " ans")}</p>
      ${a && lisible(a) ? `<div style="font-size:17px;line-height:1.65;max-width:680px">${bloc(a.chapo, a)}</div>` : ""}
      <div class="actions">${a && visible(a) ? `<a class="btn" href="${hrefArt(a.id)}">Lire l’article</a>` : ""}<button type="button" class="btn leger" data-frise="${(FRISE_SEL + items.length - 1) % items.length}">← Précédent</button><button type="button" class="btn leger" data-frise="${(FRISE_SEL + 1) % items.length}">Suivant →</button></div></div></section>`;
  } else h += `<p class="muted" style="margin-top:16px">Cliquez une période ou un événement. Le bouton + resserre l’échelle ; faites défiler la frise de côté.</p>`;
  const avant = $("#frise-defil"), ratio = avant && avant.scrollWidth ? (avant.scrollLeft + avant.clientWidth / 2) / avant.scrollWidth : null;
  vue().innerHTML = h + `</div>`;
  const boite = $("#frise-defil");
  if (boite) {
    const cw = boite.clientWidth;
    let c = ratio == null ? boite.scrollWidth : ratio * boite.scrollWidth - cw / 2;
    if (x) { const xp = px(x.debut) + 28; if (xp < c || xp > c + cw - 60) c = xp - cw / 2; }
    boite.scrollLeft = c;
  }
}

/* ---------- carte des liens ---------- */
let LIENS_OFF = {};
function voisins(a) {
  const out = new Map();
  (a.voir || []).forEach(v => { const b = byId[v.cible]; if (b && visible(b) && (mjActif() || v.rev === "connu") && b.id !== a.id) out.set(b.id, {b, rel: v.nature, sens: "→"}); });
  D.articles.forEach(b => { if (b.id === a.id || !visible(b) || out.has(b.id)) return; const v = (b.voir || []).find(v => v.cible === a.id && (mjActif() || v.rev === "connu")); if (v) out.set(b.id, {b, rel: v.nature, sens: "←"}); });
  return [...out.values()];
}
function rendreLiens(id) {
  menuActif("liens");
  let a = byId[id];
  if (!a || !visible(a)) a = byId[lire("reg_dernier")] || byId[D.accueil.une] || D.articles.find(x => lisible(x) && x.voir && x.voir.length);
  if (!a) return rendreIntrouvable(id);
  titrePage("Liens — " + a.titre);
  const tous = voisins(a);
  const V = tous.filter(x => !LIENS_OFF[(TYPES[x.b.type] || TYPES.lieu).g]).slice(0, 20);
  const deux = V.length > 10, nIn = deux ? Math.min(8, Math.ceil(V.length / 2.5)) : V.length, nOut = V.length - nIn;
  const W = 900, H = deux ? 760 : 620, cx = W / 2, cy = H / 2;
  let lignes = "", noeuds = "";
  V.forEach((x, k) => {
    const dehors = k >= nIn, j = dehors ? k - nIn : k, n = dehors ? nOut : nIn;
    const ang = -Math.PI / 2 + (j + (dehors ? .5 : 0)) * 2 * Math.PI / n;
    const rx = dehors ? 360 : (deux ? 210 : 320), ry = dehors ? 320 : (deux ? 160 : 230);
    const nx = Math.round(Math.min(W - 120, Math.max(120, cx + rx * Math.cos(ang)))), ny = Math.round(cy + ry * Math.sin(ang));
    const col = GROUPES[(TYPES[x.b.type] || TYPES.lieu).g][1];
    lignes += `<line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}" stroke="#d6d2ca" stroke-width="1.5"/>`;
    if (x.rel && !deux) noeuds += `<span class="rel" style="left:${Math.round((cx + nx) / 2)}px;top:${Math.round((cy + ny) / 2)}px">${esc(x.rel)}</span>`;
    noeuds += `<a class="noeud ${x.b.rev === "cache" ? "cache" : ""}" href="#/liens/${encodeURIComponent(x.b.id)}" title="${esc(x.rel || "")}" style="left:${nx}px;top:${ny}px"><span class="dot" style="background:${col}"></span>${esc(x.b.titre)}</a>`;
  });
  let h = `<div class="liens-cadre"><aside class="liens-cote"><div><h1 class="h-section" style="font-size:30px;font-weight:600;margin:0">Carte des liens</h1><p class="muted" style="margin:6px 0 0;font-size:15px;line-height:1.5">Tout ce qui touche à un article. Cliquez un nom pour le placer au centre.</p></div>
    <div class="boite" style="padding:16px 18px"><p class="rubrique">Afficher</p>`;
  Object.keys(GROUPES).forEach(g => { const n = tous.filter(x => (TYPES[x.b.type] || TYPES.lieu).g === g).length; h += `<button type="button" class="filtre ${LIENS_OFF[g] ? "off" : ""}" data-groupe="${g}"><span class="dot" style="background:${LIENS_OFF[g] ? "#d6d2ca" : GROUPES[g][1]}"></span>${GROUPES[g][0]} <span class="muted" style="margin-left:auto">${n}</span></button>`; });
  h += `</div><div class="boite" style="padding:0;overflow:hidden">${a.portrait ? `<img src="${esc(a.portrait)}" alt="" referrerpolicy="no-referrer" style="width:100%;height:170px;object-fit:cover;object-position:top;display:block">` : ""}<div style="padding:14px 18px"><p class="rubrique" style="margin:0">${esc((TYPES[a.type] || TYPES.lieu).nom)}</p><p style="margin:4px 0 6px;font-family:var(--titre);font-size:20px;line-height:1.25">${esc(a.titre)}</p>${a.sous ? `<p class="petit muted" style="margin:0 0 10px">${esc(a.sous)}</p>` : ""}<a class="petit" href="${hrefArt(a.id)}">Ouvrir l’article →</a></div></div>
    ${tous.length > 20 ? `<p class="petit muted">${tous.length} liens : les 20 premiers sont affichés. Masquez des familles pour voir les autres.</p>` : ""}${deux ? `<p class="petit muted">Survolez un nom pour voir la nature du lien.</p>` : ""}</aside>
    <section class="graphe-boite"><div class="graphe" style="height:${H}px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${lignes}</svg>${noeuds}
    <div class="centre" style="left:${cx}px;top:${cy}px">${a.portrait ? `<img class="rond" src="${esc(a.portrait)}" alt="" referrerpolicy="no-referrer">` : `<span class="rond">${blason(a, 60)}</span>`}<span>${esc(a.titre)}</span></div>
    ${V.length ? "" : `<p class="muted" style="position:absolute;left:0;right:0;top:${cy + 90}px;text-align:center">Aucun lien connu.</p>`}</div></section></div>`;
  vue().innerHTML = h; window.scrollTo(0, 0);
}

/* ---------- cartes et plans ---------- */
const CARTES_DEFAUT = [{id: "ile", titre: "Carte des Arcanes", sous: "L’île, ses quartiers et ses grandes maisons", fichier: "carte/index.html", art: "", img: "", ordre: 1, rev: "connu"}];
function rendreCartes(id) {
  const l = D.cartes;
  if (!id && l.length === 1) id = l[0].id;
  if (!id) {
    menuActif("carte"); titrePage("Cartes et plans");
    vue().innerHTML = `<div class="cadre"><h1 class="h-section">Cartes et plans</h1><p class="muted" style="margin:0 0 18px">Les relevés conservés par les Archives. Chaque plan est daté : les lieux changent.</p><div class="cartes-liste">${l.map(c => `<a class="carte-carte" href="#/cartes/${encodeURIComponent(c.id)}">${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="cc-vide">${esc(c.titre.charAt(0))}</span>`}<span class="cc-t">${esc(c.titre)}</span>${c.sous ? `<span class="cc-s">${esc(c.sous)}</span>` : ""}${c.art && byId[c.art] ? `<span class="cc-a">Article : ${esc(byId[c.art].titre)}</span>` : ""}</a>`).join("")}</div></div>`;
    return;
  }
  const c = l.find(x => x.id === id);
  if (!c) return rendreIntrouvable("cartes/" + id);
  if (c.fichier === "carte/index.html") return rendreCarte("");
  menuActif("carte"); titrePage(c.titre);
  const src = c.fichier + (estMj && !vueJoueur ? (c.fichier.indexOf("?") < 0 ? "?" : "&") + "mj" : "");
  vue().innerHTML = `<div class="carte-page"><div class="carte-barre"><a href="#/cartes">← Cartes et plans</a>${c.art && byId[c.art] ? `<a href="${hrefArt(c.art)}">Lire l’article : ${esc(byId[c.art].titre)} →</a>` : ""}</div><iframe id="plan-cadre" class="plan-cadre" title="${esc(c.titre)}" src="${esc(src)}"></iframe></div>`;
  const f = $("#plan-cadre"); f.style.height = Math.max(600, window.innerHeight - 120) + "px";
  // le plan peut proposer « Lire l'article » : on lui donne les noms des articles visibles
  f.addEventListener("load", () => { try { f.contentWindow.postMessage({carte: "articles", noms: D.articles.filter(visible).flatMap(a => [a.titre, ...a.alias])}, "*"); } catch (e) {} });
}

/* ---------- magie : l'Atlas (domaines, écoles, académies, cursus et sorts, lus dans le Codex) ---------- */
function rendreMagie() {
  menuActif("magie"); titrePage("Magie");
  vue().innerHTML = `<div class="carte-page"><iframe id="magie-cadre" class="plan-cadre" title="Atlas de la magie" src="magie/index.html${mjActif() ? "?mj" : ""}"></iframe></div>`;
  const f = $("#magie-cadre"); f.style.height = Math.max(600, window.innerHeight - f.getBoundingClientRect().top - window.scrollY) + "px";
}

/* ---------- origines : les groupes, les origines, leurs voies et le passé lourd (lus dans le Codex) ---------- */
function rendreOrigines() {
  menuActif("origines"); titrePage("Origines");
  vue().innerHTML = `<div class="carte-page"><iframe id="origines-cadre" class="plan-cadre" title="Origines des Arcanes" src="origines/index.html${mjActif() ? "?mj" : ""}"></iframe></div>`;
  const f = $("#origines-cadre"); f.style.height = Math.max(600, window.innerHeight - f.getBoundingClientRect().top - window.scrollY) + "px";
}

/* ---------- carte de l'île ---------- */
let CARTE_PRETE = false, CARTE_ATTENTE = null;
function rendreCarte(nom) {
  menuActif("carte"); titrePage("Carte des Arcanes");
  let f = $("#carte-cadre");
  if (!f) {
    CARTE_PRETE = false;
    vue().innerHTML = `<div class="carte-page"><iframe id="carte-cadre" title="Carte des Arcanes" src="carte/index.html${estMj && !vueJoueur ? "?mj" : ""}"></iframe></div>`;
    f = $("#carte-cadre"); ajusterCarte();
  }
  if (nom) { CARTE_ATTENTE = nom; if (CARTE_PRETE) envoyerCarte(); }
}
function envoyerCarte() { const f = $("#carte-cadre"); if (f && CARTE_ATTENTE) { f.contentWindow.postMessage({carte: "centrer", nom: CARTE_ATTENTE}, "*"); CARTE_ATTENTE = null; } }
function ajusterCarte() { const f = $("#carte-cadre"); if (f) f.style.height = Math.max(420, window.innerHeight - f.getBoundingClientRect().top - window.scrollY) + "px"; }
window.addEventListener("resize", ajusterCarte);
window.addEventListener("message", e => {
  const d = e.data || {};
  if (d.carte === "hauteur") { const f = $("#plan-cadre"); if (f && e.source === f.contentWindow && d.h > 200) f.style.height = Math.ceil(d.h) + "px"; return; }
  if (d.carte === "prete") { CARTE_PRETE = true; envoyerCarte(); }
  else if (d.carte === "introuvable") toast("« " + d.nom + " » n’est pas sur la carte.");
  else if (d.carte === "registre") {
    const a = trouverParNom((d.type === "house" ? "Maison " : "") + d.nom) || trouverParNom(d.nom);
    if (a && visible(a)) location.hash = hrefArt(a.id); else toast("Les Archives n’ont pas d’article sur « " + d.nom + " ».");
  }
});
function trouverParNom(nom) {
  const n = cle(nom); if (!n) return null;
  if (byId[nom] && visible(byId[nom])) return byId[nom];
  const v = D.articles.filter(visible);
  return v.find(a => cle(a.titre) === n) || v.find(a => a.alias.some(x => cle(x) === n)) || v.find(a => a.id === slug(nom))
    || v.find(a => cle(a.titre.replace(/^(le |la |les |l’|l')/i, "")) === n.replace(/^(le |la |les |l’|l')/, "")) || null;
}
function lienCarteArticle(a) {
  if (a.carte) return "#/carte/" + encodeURIComponent(a.carte);
  if (a.type === "maison") return "#/carte/" + encodeURIComponent(a.titre.replace(/^Maison\s+/i, ""));
  if (a.type === "lieu" || a.type === "ordre") return "#/carte/" + encodeURIComponent(a.titre);
  return "";
}

/* ---------- plans interactifs ---------- */
function planHtml(id) {
  const p = D.plans[id];
  if (!p || !p.src) return mjActif() ? `<p class="mjcache petit">Plan « ${esc(id)} » introuvable ou sans image (onglet ${esc(ONG.plans)}).</p>` : "";
  const reps = p.reperes.filter(r => mjActif() || r.rev === "connu");
  return `<figure class="plan" data-plan="${esc(id)}"><div class="plan-zone"><div class="plan-calque"><img src="${esc(p.src.replace(/=w\d+$/, "=w2000"))}" alt="${esc(p.titre)}" referrerpolicy="no-referrer" draggable="false">
    ${reps.map((r, k) => `<button type="button" class="repere ${r.rev !== "connu" ? "mj" : ""}" data-r="${k}" style="left:${r.x}%;top:${r.y}%" aria-label="${esc(r.lib || (byId[r.cible] || {}).titre || "Repère")}"></button>`).join("")}</div>
    <div class="plan-outils"><button type="button" data-z="1" aria-label="Zoomer">+</button><button type="button" data-z="-1" aria-label="Dézoomer">−</button><button type="button" data-z="0" aria-label="Recadrer">⤢</button></div><div class="plan-fiche" hidden></div></div>
    ${p.titre || p.leg ? `<figcaption>${p.titre ? `<b>${esc(p.titre)}</b>${p.leg ? " — " : ""}` : ""}${inline(p.leg)}</figcaption>` : ""}</figure>`;
}
function activerPlans() {
  document.querySelectorAll(".plan").forEach(fig => {
    const p = D.plans[fig.dataset.plan]; if (!p) return;
    const reps = p.reperes.filter(r => mjActif() || r.rev === "connu");
    const zone = $(".plan-zone", fig), calque = $(".plan-calque", fig), img = $("img", calque), fiche = $(".plan-fiche", fig);
    let s = 1, tx = 0, ty = 0, s0 = 1;
    const poser = () => { calque.style.transform = `translate(${tx}px,${ty}px) scale(${s})`; calque.querySelectorAll(".repere").forEach(b => b.style.transform = `scale(${1 / s})`); };
    const borner = () => { const W = img.naturalWidth * s, H = img.naturalHeight * s, zw = zone.clientWidth, zh = zone.clientHeight;
      tx = W < zw ? (zw - W) / 2 : Math.min(0, Math.max(zw - W, tx)); ty = H < zh ? (zh - H) / 2 : Math.min(0, Math.max(zh - H, ty)); };
    const ajuster = () => { if (!img.naturalWidth) return; s0 = Math.min(zone.clientWidth / img.naturalWidth, zone.clientHeight / img.naturalHeight); s = s0; tx = 0; ty = 0; borner(); poser(); };
    const zoomer = (f, px, py) => { const ns = Math.min(s0 * 8, Math.max(s0, s * f)); px = px == null ? zone.clientWidth / 2 : px; py = py == null ? zone.clientHeight / 2 : py;
      tx = px - (px - tx) * ns / s; ty = py - (py - ty) * ns / s; s = ns; borner(); poser(); };
    if (img.complete) ajuster(); else img.addEventListener("load", ajuster);
    zone.addEventListener("wheel", e => { e.preventDefault(); const r = zone.getBoundingClientRect(); zoomer(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - r.left, e.clientY - r.top); }, {passive: false});
    let glisse = null;
    zone.addEventListener("pointerdown", e => { if (e.target.closest("button")) return; glisse = {x: e.clientX, y: e.clientY, tx, ty}; zone.classList.add("saisi"); zone.setPointerCapture(e.pointerId); });
    zone.addEventListener("pointermove", e => { if (!glisse) return; tx = glisse.tx + e.clientX - glisse.x; ty = glisse.ty + e.clientY - glisse.y; borner(); poser(); });
    const lacher = () => { glisse = null; zone.classList.remove("saisi"); };
    zone.addEventListener("pointerup", lacher); zone.addEventListener("pointercancel", lacher);
    fig.querySelectorAll("[data-z]").forEach(b => b.addEventListener("click", () => { const z = Number(b.dataset.z); if (z === 0) ajuster(); else zoomer(z > 0 ? 1.4 : 1 / 1.4); }));
    calque.querySelectorAll(".repere").forEach(b => b.addEventListener("click", () => {
      calque.querySelectorAll(".repere").forEach(x => x.classList.remove("on")); b.classList.add("on");
      const r = reps[Number(b.dataset.r)], c = byId[r.cible];
      fiche.innerHTML = `<b>${esc(r.lib || (c ? c.titre : ""))}</b>${pastille(r.rev)}${r.txt ? `<br>${inline(r.txt)}` : c && lisible(c) && c.sous ? `<br>${esc(c.sous)}` : ""}${c && visible(c) ? `<br><a data-id="${esc(c.id)}" href="${hrefArt(c.id)}">Lire l’article →</a>` : ""}`;
      fiche.hidden = false;
    }));
    window.addEventListener("resize", ajuster);
  });
}

/* ---------- visionneuse ---------- */
let VISION = null;
function agrandir(liste, i) {
  VISION = {liste, i};
  const v = $("#vision");
  v.innerHTML = `<button class="vx" type="button" data-v="x" aria-label="Fermer (Échap)">×</button>${liste.length > 1 ? `<button class="vp" type="button" data-v="-1" aria-label="Précédente">‹</button><button class="vn" type="button" data-v="1" aria-label="Suivante">›</button>` : ""}<figure><img alt="" referrerpolicy="no-referrer"><figcaption></figcaption></figure>`;
  v.hidden = false; document.body.classList.add("bloque"); montrer();
}
function montrer() {
  const x = VISION.liste[VISION.i], v = $("#vision");
  $("img", v).src = grand(x.src);
  $("figcaption", v).innerHTML = (x.leg ? inline(x.leg, x.art) : "") + (VISION.liste.length > 1 ? ` <span style="opacity:.7">${VISION.i + 1} / ${VISION.liste.length}</span>` : "");
}
function fermerVision() { $("#vision").hidden = true; document.body.classList.remove("bloque"); VISION = null; }
function zoomDepuis(el) {
  const a = byId[el.dataset.zoom], k = Number(el.dataset.k);
  if (!a) return;
  const l = [];
  if (a.portrait) l.push({src: a.portrait, leg: a.titre, art: a});
  imagesVisibles(a).forEach(im => l.push({src: im.src, leg: im.leg, art: a}));
  if (k < 0 && !a.portrait && el.dataset.src) return agrandir([{src: el.dataset.src, leg: el.dataset.leg, art: a}], 0);
  agrandir(l, k < 0 ? 0 : k + (a.portrait ? 1 : 0));
}

/* ---------- recherche ---------- */
let INDEX = [], RECH = {q: "", f: "tout", sel: 0, res: []}, REDIR = {depuis: null, cible: null};
function indexer() {
  INDEX = D.articles.filter(visible).map(a => ({a, t: cle(a.titre), al: a.alias.map(cle),
    x: cle([a.sous, plain(a.chapo), ...(lisible(a) ? a.sections.filter(s => mjActif() || s.rev === "connu").map(s => s.t + " " + plain(s.txt)) : [])].join(" ")), brut: [a.sous, plain(a.chapo), ...a.sections.map(s => plain(s.txt))].join(" ")}));
}
function chercher(q) {
  const n = cle(q); if (!n) return [];
  const mots = n.split(/\s+/).filter(Boolean);
  const out = [];
  INDEX.forEach(e => {
    let sc = 0, alias = null;
    if (e.t === n) sc = 100; else if (e.t.startsWith(n)) sc = 80; else if (e.t.includes(n)) sc = 60;
    e.al.forEach((al, i) => { const v = al === n ? 90 : al.startsWith(n) ? 70 : al.includes(n) ? 50 : 0; if (v > sc) { sc = v; alias = e.a.alias[i]; } });
    if (!sc && mots.every(m => e.t.includes(m) || e.x.includes(m))) sc = 10 + mots.filter(m => e.t.includes(m)).length * 5;
    if (sc) out.push({a: e.a, sc, alias, ex: extrait(e.brut, mots)});
  });
  return out.sort((x, y) => y.sc - x.sc || x.a.titre.localeCompare(y.a.titre, "fr"));
}
function extrait(txt, mots) {
  const n = cle(txt); let i = -1;
  for (const m of mots) { i = n.indexOf(m); if (i >= 0) break; }
  if (i < 0) return txt.slice(0, 140);
  const d = Math.max(0, i - 50); return (d ? "…" : "") + txt.slice(d, d + 150) + "…";
}
function surligner(txt, q) {
  const mots = cle(q).split(/\s+/).filter(m => m.length > 1); let h = esc(txt);
  if (!mots.length) return h;
  const n = cle(txt), marques = [];
  mots.forEach(m => { let i = n.indexOf(m); while (i >= 0) { marques.push([i, i + m.length]); i = n.indexOf(m, i + m.length); } });
  if (!marques.length) return h;
  marques.sort((a, b) => a[0] - b[0]);
  let out = "", p = 0;
  marques.forEach(([d, f]) => { if (d < p) return; out += esc(txt.slice(p, d)) + "<mark>" + esc(txt.slice(d, f)) + "</mark>"; p = f; });
  return out + esc(txt.slice(p));
}
function ouvrirRecherche(q) {
  const r = $("#recherche");
  r.innerHTML = `<div class="palette-r" role="dialog" aria-label="Recherche dans le Registre"><label class="pr-champ"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7a746a" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="pr-q" type="search" autocomplete="off" placeholder="Chercher dans le Registre…" aria-label="Rechercher"><kbd>Échap</kbd></label><div class="pr-filtres" id="pr-f"></div><div class="pr-res" id="pr-res"></div><div class="pr-pied"><span>↑ ↓ pour choisir</span><span>Entrée pour ouvrir</span><span class="d">${mjActif() ? "Mode MJ : la recherche porte sur tout." : "La recherche ne porte que sur ce que vos personnages savent."}</span></div></div>`;
  r.hidden = false; document.body.classList.add("bloque");
  const inp = $("#pr-q"); inp.value = q || ""; RECH = {q: inp.value, f: "tout", sel: 0, res: []};
  inp.addEventListener("input", () => { RECH.q = inp.value; RECH.sel = 0; RECH.f = "tout"; majRecherche(); });
  inp.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); RECH.sel = Math.min(RECH.sel + 1, RECH.res.length - 1); majRecherche(true); }
    else if (e.key === "ArrowUp") { e.preventDefault(); RECH.sel = Math.max(RECH.sel - 1, 0); majRecherche(true); }
    else if (e.key === "Enter") { e.preventDefault(); const x = RECH.res[RECH.sel]; if (x) choisir(x); }
  });
  majRecherche(); setTimeout(() => inp.focus(), 0);
}
function fermerRecherche() { $("#recherche").hidden = true; document.body.classList.remove("bloque"); }
function choisir(x) { fermerRecherche(); REDIR = {depuis: x.alias, cible: x.a.id}; location.hash = hrefArt(x.a.id); }
function majRecherche(garderFiltres) {
  const q = RECH.q.trim();
  let tous;
  if (!q) {
    const rec = (JSON.parse(lire("reg_recents") || "[]")).map(id => byId[id]).filter(a => a && visible(a)).slice(0, 6);
    tous = rec.map(a => ({a, sc: 1, ex: a.sous || plain(a.chapo).slice(0, 120)}));
  } else tous = chercher(q);
  if (!garderFiltres) {
    const comptes = {}; tous.forEach(x => comptes[x.a.type] = (comptes[x.a.type] || 0) + 1);
    $("#pr-f").innerHTML = q ? `<button type="button" class="${RECH.f === "tout" ? "on" : ""}" data-f="tout">Tout <span style="opacity:.7">${tous.length}</span></button>` + Object.keys(TYPES).filter(k => comptes[k]).map(k => `<button type="button" class="${RECH.f === k ? "on" : ""}" data-f="${k}">${TYPES[k].pl} <span style="opacity:.7">${comptes[k]}</span></button>`).join("") : `<span class="petit muted">${tous.length ? "Consultés récemment" : "Tapez un nom, un lieu, une maison, ou un mot du texte."}</span>`;
  }
  const res = tous.filter(x => RECH.f === "tout" || x.a.type === RECH.f).slice(0, 60);
  RECH.res = res;
  if (q && !res.length && !(window.BIB && window.BIB.cle())) { $("#pr-res").innerHTML = `<p class="pr-vide">Aucun article ne correspond à « ${esc(q)} ».</p>`; return; }
  const grp = {}; res.forEach((x, i) => (grp[x.a.type] = grp[x.a.type] || []).push([x, i]));
  let h = "";
  const ordreTypes = q ? Object.keys(grp).sort((a, b) => grp[a][0][1] - grp[b][0][1]) : Object.keys(grp);
  ordreTypes.forEach(k => {
    h += `<p class="pr-groupe">${esc((TYPES[k] || TYPES.lieu).pl.toUpperCase())}</p>`;
    grp[k].forEach(([x, i]) => h += `<a class="pr-item ${i === RECH.sel ? "on" : ""}" href="${hrefArt(x.a.id)}" data-i="${i}"><span class="pr-vig">${vignette(x.a)}</span><span class="pr-t"><span><b>${surligner(x.a.titre, q)}</b>${x.alias ? ` <span class="s">· « ${esc(x.alias)} »</span>` : x.a.sous ? ` <span class="s">· ${esc(x.a.sous)}</span>` : ""}</span><span class="x">${surligner(x.ex || "", q)}</span></span></a>`);
  });
  if (q && window.BIB && window.BIB.cle() && (RECH.f === "tout")) {
    const ls = window.BIB.livresPour(q);
    h += `<p class="pr-groupe">BIBLIOTHÈQUE</p>` + ls.map(l => `<a class="pr-item" href="#/b/livre/${encodeURIComponent(l.id)}"><span class="pr-vig">❦</span><span class="pr-t"><span><b>${window.BIB.titreHTML(l)}</b>${l.auteur ? ` <span class="s">· ${esc(l.auteur)}</span>` : ""}</span><span class="x">${esc(l.etat || "Livre")}</span></span></a>`).join("")
      + `<a class="pr-item" href="#/b/recherche/${encodeURIComponent(q)}"><span class="pr-vig">⌕</span><span class="pr-t"><b>Chercher « ${esc(q)} » dans le texte des livres</b><span class="x">Seulement ce que votre personnage sait lire</span></span></a>`;
  }
  $("#pr-res").innerHTML = h;
  const on = $("#pr-res .on"); if (on && garderFiltres) on.scrollIntoView({block: "nearest"});
}
function retenir(id) {
  stocker("reg_dernier", id);
  const l = JSON.parse(lire("reg_recents") || "[]").filter(x => x !== id); l.unshift(id); stocker("reg_recents", JSON.stringify(l.slice(0, 8)));
}

/* ---------- aperçu au survol ---------- */
let apT = null;
function apercu(el) {
  const a = byId[el.dataset.id]; if (!a) return;
  clearTimeout(apT);
  apT = setTimeout(() => {
    const ap = $("#apercu"), txt = lisible(a) ? plain(a.chapo) : "Article scellé par les Archives.";
    ap.innerHTML = `<div class="at">${vignette(a)}<div><b>${esc(a.titre)}</b><i>${esc(a.sous)}</i></div></div><p>${esc(txt.length > 260 ? txt.slice(0, 260) + "…" : txt)}</p>`;
    const r = el.getBoundingClientRect();
    ap.hidden = false;
    const x = Math.min(window.innerWidth - 336, Math.max(8, r.left)), y = r.bottom + 8 + ap.offsetHeight > window.innerHeight ? r.top - ap.offsetHeight - 8 : r.bottom + 8;
    ap.style.left = x + "px"; ap.style.top = y + "px";
  }, 380);
}
function cacherApercu() { clearTimeout(apT); $("#apercu").hidden = true; }

/* ---------- sommaire actif ---------- */
let espion = null;
function espionSommaire() {
  if (espion) espion.disconnect();
  const liens = [...document.querySelectorAll(".sommaire a[data-sec]")]; if (!liens.length) return;
  const cibles = liens.map(l => document.getElementById(l.dataset.sec)).filter(Boolean);
  espion = new IntersectionObserver(() => {
    let cur = cibles[0];
    cibles.forEach(c => { if (c.getBoundingClientRect().top < 140) cur = c; });
    liens.forEach(l => l.classList.toggle("on", l.dataset.sec === (cur && cur.id)));
  }, {rootMargin: "0px 0px -60% 0px", threshold: [0, 1]});
  cibles.forEach(c => espion.observe(c));
}

/* ---------- routage ---------- */
function route() {
  cacherApercu();
  if (!D) return;
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
  const [p, ...reste] = h.split("/"), arg = reste.join("/");
  if (!p) rendreAccueil();
  else if (p === "a") rendreArticle(arg);
  else if (p === "hist") location.replace(hrefArt(arg));
  else if (p === "frise") routeFrise(arg);
  else if (p === "liens") rendreLiens(arg);
  else if (p === "b" && window.BIB) window.BIB.route(arg);
  else if (p === "carte") rendreCarte(arg);
  else if (p === "cartes") rendreCartes(arg);
  else if (p === "magie") rendreMagie();
  else if (p === "origines") rendreOrigines();
  else if (p === "armorial" && window.MAISONS) window.MAISONS.armorial();
  else if (p.split("?")[0] === "personnage" && window.PERSONNAGE) window.PERSONNAGE.page();
  else if (p.split("?")[0] === "atelier" && window.MAISONS) window.MAISONS.atelier();
  else if (p === "r") { const a = trouverParNom(arg); if (a) location.replace(hrefArt(a.id)); else rendreIntrouvable(arg); }
  else if (p === "index") rendreIndex();
  else if (p === "type") rendreType(arg);
  else if (p === "cat") rendreCategorie(arg);
  else if (p === "commencer") rendreCommencer();
  else if (p === "relecture") rendreRelecture();
  else if (p === "hasard") { const l = D.articles.filter(lisible); if (l.length) location.replace(hrefArt(l[Math.floor(Math.random() * l.length)].id)); }
  else if (byId[h]) location.replace(hrefArt(h));   // ancien lien direct vers un id
  else rendreIntrouvable(h);
  bandeauMj();
  if (REDIR.cible && !h.startsWith("a/")) REDIR = {depuis: null, cible: null};
}

/* ---------- événements ---------- */
document.addEventListener("click", e => {
  const t = e.target;
  const z = t.closest("[data-zoom]"); if (z) { e.preventDefault(); zoomDepuis(z); return; }
  const v = t.closest("[data-v]"); if (v) { e.stopPropagation(); if (v.dataset.v === "x") fermerVision(); else { VISION.i = (VISION.i + Number(v.dataset.v) + VISION.liste.length) % VISION.liste.length; montrer(); } return; }
  if (t.id === "vision") { fermerVision(); return; }
  const dd = t.closest(".dd-btn");
  document.querySelectorAll("#menu .dd").forEach(d => { const o = dd && d.contains(dd) ? !d.classList.contains("ouvert") : false; d.classList.toggle("ouvert", o); d.querySelector(".dd-btn").setAttribute("aria-expanded", String(o)); });
  if (dd) return;
  if (t.closest("#ouvrir-recherche")) { ouvrirRecherche(""); return; }
  if (t.id === "recherche") { fermerRecherche(); return; }
  const item = t.closest(".pr-item"); if (item) { if (item.dataset.i == null) { fermerRecherche(); return; } e.preventDefault(); const x = RECH.res[Number(item.dataset.i)]; if (x) choisir(x); return; }
  const f = t.closest("[data-f]"); if (f) { RECH.f = f.dataset.f; RECH.sel = 0; document.querySelectorAll("#pr-f button").forEach(b => b.classList.toggle("on", b === f)); majRecherche(true); $("#pr-q").focus(); return; }
  const fr = t.closest("[data-frise]"); if (fr) { FRISE_SEL = Number(fr.dataset.frise); rendreFrise(); return; }
  const fc = t.closest("[data-fcat]"); if (fc) { const k = FRISE_ID + "|" + fc.dataset.fcat; FRISE_OFF[k] = !FRISE_OFF[k]; rendreFrise(); return; }
  const fz = t.closest("[data-fzoom]"); if (fz) { FRISE_ZOOM[FRISE_ID] = Math.max(1, Math.min(32, (FRISE_ZOOM[FRISE_ID] || 1) * Number(fz.dataset.fzoom))); rendreFrise(); return; }
  const g = t.closest("[data-groupe]"); if (g) { LIENS_OFF[g.dataset.groupe] = !LIENS_OFF[g.dataset.groupe]; route(); return; }
  const s = t.closest(".sommaire a, a[href^='#s-'], a[href='#haut'], a[href='#images'], a[href='#liens'], a[href='#plans']");
  if (s && s.getAttribute("href").length > 1 && !s.getAttribute("href").startsWith("#/")) { e.preventDefault(); const el = document.getElementById(s.getAttribute("href").slice(1)); if (el) el.scrollIntoView({behavior: "smooth"}); return; }
  const act = t.closest("[data-act]"); if (!act) return;
  const k = act.dataset.act;
  if (k === "vue") { vueJoueur = !vueJoueur; poser(); route(); }
  else if (k === "recharger") charger(true).then(() => toast("Feuille relue."));
  else if (k === "evts") { FRISE_EV = !FRISE_EV; rendreFrise(); }
  else if (k === "copier") { const u = location.href.split("?")[0]; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast("Lien copié."), () => toast(u)); }
});
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ouvrirRecherche(""); return; }
  if (e.key === "Escape") { if (!$("#vision").hidden) fermerVision(); else if (!$("#recherche").hidden) fermerRecherche(); return; }
  if (!$("#vision").hidden && VISION && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { VISION.i = (VISION.i + (e.key === "ArrowRight" ? 1 : -1) + VISION.liste.length) % VISION.liste.length; montrer(); return; }
  if (e.key === "/" && !/input|textarea/i.test((document.activeElement || {}).tagName) && $("#recherche").hidden) { e.preventDefault(); ouvrirRecherche(""); }
});
document.addEventListener("mouseover", e => { const a = e.target.closest("a[data-id]"); if (a && !a.closest(".pr-item")) apercu(a); });
document.addEventListener("mouseout", e => { if (e.target.closest("a[data-id]")) cacherApercu(); });
window.addEventListener("hashchange", route);

/* ---------- mode MJ ---------- */
async function empreinte(txt) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function verifierMj() {
  const demande = /[?&]mj\b/.test(location.search);
  if (REG_COOKIE.get("arc_mj") === "1") { sessionStorage.setItem("reg_mj", "1"); return true; }
  if (!demande && sessionStorage.getItem("reg_mj") !== "1") return false;
  if (sessionStorage.getItem("reg_mj") === "1") return true;
  if (!CONF.empreinteMj) { sessionStorage.setItem("reg_mj", "1"); return true; }
  const mdp = window.prompt("Mot de passe du MJ :");
  if (mdp && (await empreinte(mdp)) === CONF.empreinteMj.toLowerCase()) { sessionStorage.setItem("reg_mj", "1"); REG_COOKIE.set("arc_mj", "1"); return true; }
  toast("Mot de passe incorrect : vue joueur."); return false;
}
window.registreEmpreinte = t => empreinte(t).then(h => { console.log(h); return h; });   // pour fabriquer l'empreinte depuis la console

/* ---------- chargement ---------- */
let signature = "";
async function charger(force) {
  try {
    const F = await lireFeuille();
    const sig = JSON.stringify(F).length + ":" + F.articles.length + ":" + F.sections.length;
    if (!force && sig === signature) return;
    signature = sig;
    TOUT = modele(F);
    try { const brut = JSON.stringify(F); if (brut.length < 4.5e6) stocker("reg_cache", brut); } catch (e) {}
    poser(); route();
  } catch (e) {
    console.error(e);
    if (!D) vue().innerHTML = `<div class="cadre"><div class="boite"><h1 class="h-section">Le Registre est fermé</h1><p>${esc(e.message || e)}</p></div></div>`;
    else toast("Lecture de la feuille impossible pour l’instant.");
  }
}
async function demarrer() {
  estMj = await verifierMj();
  chargerBlasons();
  const c = lire("reg_cache");
  if (c) { try { TOUT = modele(JSON.parse(c)); poser(); route(); } catch (e) {} }
  await charger(true);
  if (CONF.rafraichir > 0) setInterval(() => { if (document.visibilityState === "visible") charger(false); }, CONF.rafraichir * 1000);
}
window.REGISTRE_TEST = {csv, objets, modele, filtrer};
window.REG = {menuActif, titrePage, toast, estMj: () => estMj, vue, blason, visible: a => visible(a),
  csv, objets, articles: () => (D ? D.articles : []), blasonLib: () => BLASON_LIB, blasonFigs: () => BLASON_FIGS_LIB, lireBlason, blasonSvg: blasonLibSvg};   // utilisé par les tests
/* Diagnostic : taper registreDiag() dans la console (F12). */
window.registreDiag = function () {
  const arts = D ? D.articles : [];
  const avec = arts.filter(a => a.blason && a.blason.d);
  return {version: VERSION_SITE, articles: arts.length, avecDescriptionDeBlason: avec.length, exemple: avec[0] ? avec[0].id + " : " + avec[0].blason.d : "aucun", blasonsJsColle: !!BLASON_EXT};
};
/* ---------- mode sombre ---------- */
function majTheme() {
  const b = document.getElementById("theme-btn"); if (!b) return;
  const sombre = document.documentElement.dataset.theme === "sombre";
  b.textContent = sombre ? "☀" : "☾";
  b.title = b.ariaLabel = sombre ? "Passer en mode clair" : "Passer en mode sombre";
  b.setAttribute("aria-pressed", sombre ? "true" : "false");
}
document.addEventListener("click", e => {
  if (!e.target.closest("#theme-btn")) return;
  const t = document.documentElement.dataset.theme === "sombre" ? "clair" : "sombre";
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem("theme", t); } catch (er) {}
  REG_COOKIE.set("arc_theme", t, 365);
  majTheme();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", e => {
  let choisi = REG_COOKIE.get("arc_theme") || null; try { choisi = choisi || localStorage.getItem("theme"); } catch (er) {}
  if (!choisi) { document.documentElement.dataset.theme = e.matches ? "sombre" : "clair"; majTheme(); }
});
majTheme();
demarrer();
})();

