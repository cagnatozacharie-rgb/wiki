/* Worker du portail : sert les fichiers du site et la petite API des réglages
   (date du jeu, prochaine séance, Discord), stockés dans Workers KV.
   Lecture libre ; écriture seulement avec le mot de passe du MJ, vérifié ici. */
const CLE = "reglages";
const json = (d, s = 200) => new Response(JSON.stringify(d), {status: s, headers: {"content-type": "application/json; charset=utf-8", "cache-control": "no-store"}});
async function sha256(t) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
const entier = (v, min, max) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= min && n <= max ? n : null; };
const texte = (v, max) => String(v == null ? "" : v).trim().slice(0, max);
function nettoyer(r) {
  const o = {};
  const an = entier(r.an, -99999, 99999), lune = entier(r.lune, 1, 13), jour = entier(r.jour, 1, 28);
  if (an !== null && lune !== null && jour !== null) Object.assign(o, {an, lune, jour});
  const date = texte(r.seanceDate, 10), heure = texte(r.seanceHeure, 5);
  o.seanceDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "";
  o.seanceHeure = /^\d{1,2}:\d{2}$/.test(heure) ? heure : "";
  o.seanceTitre = texte(r.seanceTitre, 140);
  const d = texte(r.discord, 300);
  o.discord = /^https:\/\/(discord\.gg|discord\.com|www\.discord\.com)\//i.test(d) ? d : "";
  return o;
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/api/reglages") {
      if (req.method === "GET") return json(JSON.parse((await env.REGLAGES.get(CLE)) || "{}"));
      if (req.method === "POST") {
        let b; try { b = await req.json(); } catch (e) { return json({ok: false, erreur: "Requête illisible."}, 400); }
        if (!env.EMPREINTE_MJ || (await sha256(String(b.mdp || ""))) !== env.EMPREINTE_MJ.toLowerCase()) return json({ok: false, erreur: "Mot de passe du MJ incorrect."}, 403);
        const actuel = JSON.parse((await env.REGLAGES.get(CLE)) || "{}");
        const nouveau = Object.assign({}, actuel, nettoyer(Object.assign({}, actuel, b.reglages || {})), {modifie: new Date().toISOString()});
        await env.REGLAGES.put(CLE, JSON.stringify(nouveau));
        return json({ok: true, reglages: nouveau});
      }
      return json({ok: false, erreur: "Méthode non permise."}, 405);
    }
    return env.ASSETS.fetch(req);
  }
};
