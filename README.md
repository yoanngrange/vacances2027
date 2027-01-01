# Vacances 2027

Site statique (non responsive, prévu pour un écran de 1 280 px et plus) d'une seule page qui présente le voyage de l'été 2027, en deux options : « Engadine et Dolomites » en Trafic, ou « Dolomites et Venise » en avion : carte, jour par jour, budget et infos pratiques.

## Ouvrir le site

Ouvrir `index.html` dans un navigateur (marche aussi en `file://`, il faut Internet pour les fonds de carte).
Ou : `python3 -m http.server 8790` puis http://127.0.0.1:8790/

## Modifier le voyage

1. Changer les données dans `tools/voyages_src.py` (étapes, campings, prix, textes).
2. Lancer `python3 tools/build.py` : calcule les trajets réels avec OSRM, les dates et les budgets, et réécrit `data/voyages.js`.
   Seuls les voyages listés dans `PUBLIES` (les options Trafic et avion) sont publiés ; les autres restent dans le fichier source.
   Les trajets sont mis en cache dans `tools/cache/` ; `--refresh` force le recalcul.

Les prix marqués `"estime": True` n'ont pas été trouvés tels quels : à confirmer auprès des campings.

## Photos

Elles viennent de Wikimedia Commons (`tools/photos.py`). Les étapes qui en ont moins de 8 sont complétées avec des photos Creative Commons de Flickr, trouvées par Openverse (`tools/flickr.py`).
Il faut pour cela un fichier `.env` (non versionné) avec `OPENVERSE_CLIENT_ID` et `OPENVERSE_CLIENT_SECRET`. Pour écarter une photo Flickr, ajouter son numéro à `REFUS`.
