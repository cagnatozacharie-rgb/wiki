/* =====================================================================
   REGISTRE DES ARCHIVES — réglages du site
   Seul fichier à modifier. Garde-le quand tu mets le site à jour.
   ===================================================================== */
window.REGISTRE_CONFIG = {
  // Identifiant de la feuille « Archives des Arcanes » (dans son adresse, entre /d/ et /edit).
  // La feuille doit être partagée en « Toute personne disposant du lien peut consulter ».
  feuille: "1fd7v60Hqkpkh4WOrLdroEjIVDPN_avUzi0g2oIMdyKc",

  // Facultatif : une clé d'API Google Sheets. Vide = lecture directe par lien, sans clé.
  // Avec une clé, la lecture est plus fiable (aucune conversion de type par Google).
  cleApi: "",

  // Mode MJ : ouvrir le site avec ?mj puis saisir le mot de passe.
  // Ce n'est qu'un rideau : les secrets sont dans les données envoyées au navigateur.
  // Empreinte SHA-256 du mot de passe (voir LISEZ-MOI). Vide = mode MJ sans mot de passe.
  empreinteMj: "51c94a510b50e68f490e35edd977845f9b008e3bb1a5c7f0d8eecf8b0b9794bf",

  // Adresse de l'application Apps Script de la Bibliothèque (Déployer → Gérer les déploiements → URL,
  // qui finit par /exec). Vide = la Bibliothèque n'est pas reliée.
  bibliotheque: "https://script.google.com/macros/s/AKfycbzNmNfCNQWaHSQA7RATHNl76qOFS4ZiO7e8GmwmX40QNCEAeUfwhIhuwpR1IOfbfXr3xg/exec",

  // Codex Arcana V2 (règles, écoles, voies, sorts) pour l'atelier de personnage.
  // Il doit être partagé « Tous les utilisateurs disposant du lien ».
  codex: "1FlvOi2eEkCDeOMOqZ-LfDpxrC7yNySreptoCaKu6msc",

  // Rafraîchissement automatique des données, en secondes (0 = jamais).
  rafraichir: 300,

  // Noms des onglets (à changer seulement si tu les renommes dans la feuille).
  onglets: {
    articles: "Registre · Articles",
    sections: "Registre · Sections",
    cartouche: "Registre · Cartouche",
    liens: "Registre · Liens",
    sources: "Registre · Sources",
    historique: "Registre · Historique",
    palettes: "Registre · Palettes",
    accueil: "Registre · Accueil",
    parametres: "Registre · Paramètres",
    images: "Registre · Images",
    frise: "Registre · Frise",
    frises: "Registre · Frises",
    plans: "Registre · Plans",
    reperes: "Registre · Repères",
    personnages: "Personnages",
    cartes: "Registre · Cartes"
  }
};
