# Vacances 2027

Site statique (non responsive, prévu pour un écran de 1 280 px et plus) qui présente 7 voyages possibles pour l'été 2027 : carte, jour par jour, budget, infos pratiques et comparatif avec votes.

## Ouvrir le site

Ouvrir `index.html` dans un navigateur (marche aussi en `file://`, il faut Internet pour les fonds de carte).
Ou : `python3 -m http.server 8790` puis http://127.0.0.1:8790/

## Modifier un voyage

1. Changer les données dans `tools/voyages_src.py` (étapes, campings, prix, textes).
2. Lancer `python3 tools/build.py` : calcule les trajets réels avec OSRM, les dates et les budgets, et réécrit `data/voyages.js`.
   Les trajets sont mis en cache dans `tools/cache/` ; `--refresh` force le recalcul.

Les prix marqués `"estime": True` n'ont pas été trouvés tels quels : à confirmer auprès des campings.
