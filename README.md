# Registre des Archives impériales — site du wiki

Site statique du wiki du jeu de rôle « les Arcanes » (https://wiki.table-arcanes.party).
Les données viennent de la feuille Google « Archives des Arcanes » : on écrit les articles dans la feuille, pas ici.

- `index.html`, `style.css`, `registre.js` : le Registre.
- `bibliotheque.js` : la Bibliothèque (servie par l'Apps Script dont l'adresse est dans `config.js`).
- `blasons.js` : dessins des blasons (RegistreBlasons).
- `carte/` : carte interactive de l’île. Au zoom, le tissu urbain (rues nommées, îlots, forums, palais, bâtiments des extensions) est généré dans la page à partir du numéro de chaque cellule : rien n’est stocké. `data/geo.json` est au format v2 (frontières partagées) ; `carte/outils/encoder-geo.py` le refait depuis l’ancien format.
- `origines/` : onglet Origines (groupes, origines, voies, passé lourd), lu en direct dans les onglets « Origines » et « Voies d’Origine » du Codex Arcana V2 ; `?mj` ajoute l’ancienne origine reprise et le tableau de correspondance.
- `#/commencer` : parcours « Par où commencer » (lignes « Par où commencer · Groupe » de l’onglet Accueil) ; `?mj#/relecture` : page de relecture du MJ.
- `config.js` : réglages (feuille, mot de passe MJ, Bibliothèque).
- `_headers` : pas de cache, pour que chaque mise à jour soit vue tout de suite.
