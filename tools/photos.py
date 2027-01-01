"""Photos libres (Wikimedia Commons) autour de chaque étape, avec auteur et licence."""
import hashlib
import json
import os
import re
import time
import urllib.parse
import urllib.request

ICI = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ICI, "cache")
UA = {"User-Agent": "vacances2027-planner/1.0"}
API = "https://commons.wikimedia.org/w/api.php"

EXCLURE = re.compile(
    r"(map|carte|karte|plan\b|logo|wappen|coat.of.arms|blason|stemma|sign|panneau|schild|cartello|plaque|"
    r"interior|intérieur|innen|interno|grave|tomb|memorial|gedenk|bus\b|train|zug|locomot|station|bahnhof|"
    r"car\b|auto\b|truck|tractor|portrait|selfie|menu|ticket|document|scan|diagram|profil|elevation|"
    r"rathaus|mairie|municipio|school|école|hotel|hôtel|parking|tunnel|construction|baustelle|"
    r"\d{3,}px|ausweis|flag|drapeau|bandiera|insect|spider|beetle|moth|butterfly|fungus|mushroom|"
    r"orchid|flower|fleur|blume|fiore|macro|dsc_?\d+$|img_?\d+$|tank|panzer|jeep|militar|military|soldat|"
    r"denkmal|monument|kriegs|war\b|guerre|cemetery|friedhof|cimeti|^p\d{5,}|apartment|appartment|wohnung|"
    r"satellit|sentinel|landsat|copernicus|from space|space station|\biss\d|nasa|astronaut|earth observation|orbit|"
    r"vélo|\bvelo|bike|bicycl|fahrrad|cycling|cyclist|radweg|motorbike|motorcycle|motorrad|\bmoto\b|"
    r"voiture|\bcars\b|vehicle|véhicule|fahrzeug|automobil|oldtimer|vintage car|classic car|rally|camion|\blkw\b|\bpkw\b|"
    r"volkswagen|porsche|\bsaab\b|\bmazda\b|hatchback|mitsubishi|incendi|\d+ ?kv\b|geopora|view of earth|mercedes|skoda|citroën|peugeot|renault|\bvw\b|traffic|verkehr|"
    r"\brail|railway|railroad|eisenbahn|ferrovia|ferrocarril|lokomotiv|steam|dampf|jacobite|\btram|straßenbahn|"
    r"buses|autobus|postauto|postbus|ferry|fähre|traghetto|aircraft|airplane|avion|flugzeug|helicop)",
    re.I,
)
# Photos Commons écartées à la main (début du nom)
REFUS_COMMONS = ("Notre-Dame de Paris", "Chapelle Notre-Dame-des-Vernettes - ca", "Boloria pales", "Roof - panoramio", "A13 Autobahnbrücke",
                 "Splügen Haus von Schorsch", "Kalk-Brennofen", "Buffalora1", "Milestone", "Auf dem Ballband", "2018.06.23.-0",
                 "Lac d Onoz", "Lac d'Onoz", "Charchilla - Entrée", "Charchilla - Place", "RD 87 arrivant",
                 "Ortler 1891", "Ortler-Vorgipfel", "2014 12 04 288", "2014 08 08 001", "Stilfser Joch Pass", "Aiguille Verte - North face")
BONUS = re.compile(r"(lac|lake|see|lago|glacier|gletscher|ghiacciaio|panorama|vue|view|blick|vista|"
                   r"valley|vallée|tal\b|valle|cascade|waterfall|wasserfall|cascata|mont|berg|monte|"
                   r"village|dorf|paese|gorge|schlucht|forra|beach|plage|strand|playa|castle|château|"
                   r"burg|castello|castillo|river|rivière|fluss|fiume|río|alpe|cliff|falaise)", re.I)


def _get(params, essais=8, obligatoire=True, api=API):
    time.sleep(2)
    url = api + "?" + urllib.parse.urlencode({**params, "format": "json", "formatversion": 2})
    for essai in range(essais):
        try:
            r = json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60))
            if "query" in r:
                return r
            if "error" not in r:
                return {"query": {}}
            print("  Commons réponse inattendue :", str(r)[:200])
            time.sleep(15 + 15 * essai)
        except Exception as e:  # noqa: BLE001
            print("  Commons erreur, nouvel essai :", e)
            time.sleep(15 + 15 * essai)
    if obligatoire:
        raise SystemExit("Commons injoignable")
    return None


def _texte(html):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html or "")).strip()


def _candidats(titres):
    infos = {}
    for i in range(0, len(titres), 50):
        lot = titres[i:i + 50]
        for largeur, cle_url in ((500, "petit"), (1280, "grand")):
            r = _get({"action": "query", "titles": "|".join(lot), "prop": "imageinfo|categories",
                      "iiprop": "url|size|extmetadata", "iiurlwidth": largeur, "cllimit": "max"})
            for p in r["query"].get("pages", []):
                ii = (p.get("imageinfo") or [{}])[0]
                if not ii:
                    continue
                d = infos.setdefault(p["title"], {"titre": p["title"], "ii": ii, "cats": [c["title"] for c in p.get("categories", [])]})
                d[cle_url] = ii.get("thumburl")
    choix = []
    for rang, t in enumerate(titres):
        d = infos.get(t)
        if not d or not d.get("petit") or not d.get("grand"):
            continue
        ii, meta = d["ii"], d["ii"].get("extmetadata", {})
        w, h = ii.get("width", 0), ii.get("height", 0)
        nom = t[5:].rsplit(".", 1)[0]
        if w < 1200 or h < 700 or w / h < 1.2 or w / h > 2.6:
            continue
        if EXCLURE.search(nom) or any(EXCLURE.search(c) for c in d["cats"][:15]):
            continue
        licence = _texte(meta.get("LicenseShortName", {}).get("value"))
        if not licence or "fair use" in licence.lower():
            continue
        cats = " ".join(d["cats"])
        score = 0
        score += 6 if re.search(r"Featured pictures|Quality images|Valued images", cats) else 0
        score += 3 if BONUS.search(nom) or BONUS.search(cats) else 0
        score += min(w, 6000) / 3000
        choix.append({
            "score": score, "rang": rang, "beau": score >= 3, "nom": nom.replace("_", " "),
            "petit": d["petit"], "grand": d["grand"], "page": ii.get("descriptionurl"),
            "auteur": _texte(meta.get("Artist", {}).get("value"))[:60] or "Wikimedia Commons",
            "licence": licence,
        })
    return choix


def photos(lat, lon, requetes=(), langues=("en",), n_max=10, rayon=10000):
    cle = hashlib.sha1(f"v6 {lat:.4f},{lon:.4f},{n_max},{rayon},{'|'.join(requetes)}".encode()).hexdigest()[:16]
    chemin = os.path.join(CACHE, "photos_" + cle + ".json")
    if os.path.exists(chemin):
        return json.load(open(chemin))
    ordre = []
    incomplet = False
    # 1) les sites phares : photos des articles Wikipédia correspondants (pas de moteur de recherche)
    for q in requetes:
        fichiers = []
        for lang in langues:
            r = _get({"action": "query", "titles": q, "redirects": 1, "prop": "images", "imlimit": 60},
                     essais=3, obligatoire=False, api=f"https://{lang}.wikipedia.org/w/api.php")
            if not r:
                continue
            for p in r["query"].get("pages", []):
                fichiers += [i["title"].split(":", 1)[1] for i in p.get("images", [])]
            if fichiers:
                break
        titres = ["File:" + f for f in fichiers if f.lower().endswith((".jpg", ".jpeg"))]
        c = _candidats(titres)
        c.sort(key=lambda x: -x["score"])
        ordre += c[:4]
    # 2) les alentours du camping
    geo = _get({"action": "query", "list": "geosearch", "gscoord": f"{lat}|{lon}", "gsradius": rayon,
                "gsnamespace": 6, "gslimit": 100})["query"]["geosearch"]
    c = _candidats([g["title"] for g in geo if g["title"].lower().endswith((".jpg", ".jpeg"))])
    c.sort(key=lambda x: -x["score"])
    ordre += [x for x in c if x["beau"]]  # photos parlantes (paysage, label qualité)
    reserve = [x for x in c if not x["beau"]]  # seulement pour compléter jusqu'à 5
    vus, garde, par_auteur, par_requete = set(), [], {}, {}
    for c in ordre:
        if par_auteur.get(c["auteur"], 0) >= 3:
            continue
        racine = re.sub(r"[\s_\-]*\(?\d+\)?$", "", c["nom"])[:25].lower()
        if racine in vus or c["page"] in vus:
            continue
        vus.update([racine, c["page"]])
        par_auteur[c["auteur"]] = par_auteur.get(c["auteur"], 0) + 1
        garde.append({k: v for k, v in c.items() if k not in ("score", "rang", "beau")})
        if len(garde) >= n_max:
            break
    for c in reserve:
        if len(garde) >= 5:
            break
        if c["page"] in vus or par_auteur.get(c["auteur"], 0) >= 3:
            continue
        vus.add(c["page"])
        par_auteur[c["auteur"]] = par_auteur.get(c["auteur"], 0) + 1
        garde.append({k: v for k, v in c.items() if k not in ("score", "rang", "beau")})
    if not incomplet:  # ne garder en cache que les résultats complets
        os.makedirs(CACHE, exist_ok=True)
        json.dump(garde, open(chemin, "w"))
    return garde
