"""Photos Creative Commons de Flickr (via Openverse), pour compléter les étapes pauvres en photos.

Identifiants dans .env (hors git) : OPENVERSE_CLIENT_ID et OPENVERSE_CLIENT_SECRET.
"""
import hashlib
import json
import os
import re
import time
import unicodedata
import urllib.parse
import urllib.request

from photos import BONUS, CACHE, EXCLURE, ICI

API = "https://api.openverse.org/v1/"
UA = {"User-Agent": "photo-client/1.0"}
SEUIL, CIBLE = 8, 10  # on complète sous 8 photos, jusqu'à 10
# Photos écartées à la main (identifiants Flickr)
REFUS = set("""
5465030890 2965907724 20567046468 53181398997 708868969 8141034230 4098241737 16117371001 317709193 53182434720 2965860268
20705259534 10652686026 10652875453 32912258584 31396668370 20567052808 53182491988 15056397425
11434374775 23639453635 20842525508 28142599393
5976844838 35029593573
905224670 9553102609 21319659172 3522833405 49892281836 3749422369 12750861864 20742037735
152904365 6850929443 3128158493 15832040236 8240979167 48149332926 4225241794 4805038890
9697463105 23773186204 52018032540 41701446041 49335116228 28038550894 5738338175 53871976179
1490745357 48680472138 14697634496
30051573667 8504489364 49891777128 48149422137 36262979266 9700768978 24105768990 52017763664
52526570939 52018032415 24033575669 36170737191 5507813082 8504563700 40328869574
9720123600 17598593435 11468813835 3684518272 43894136865 30465013397 27107693670 9153711812 3392812631 49206561892 2969461107 4925681809 9906121656 15040148556 40463020881 3427945945 6888259795 132929393 5311860268 18490910739 10817422343 22424146560 10817164166 9523892457 4482204122 12272017863 131001920 2363692632 30263871054 24153860338 49892469753 8750932344 131010192 6886918690
41449968094 3163824407 51854690610 5880441014 15115416262 44513020684 29930079657 12695962455 31263720186 10949550236 16130869465 9939890824 33467794661 2987182942 6202855995 6139091760 53801096758 28704585393 34962286996 33208930944 27249190528 8719019912
49049879262 54115195595 3058807466 5880406680 44870653231 311351328 4073737436 342377592 3507488142 24581571646 6203355724 6139148220 53801184454 2351226077
5880440922 185175 3129502924 3855838540 5012018213 53799920832 53869848245
5880430082 6815090076
52380772210 25447045793
""".split())
# Hiver, noir et blanc (peu parlant pour août) et homonymes situés ailleurs
HORS_SUJET = re.compile(r"(black.?and.?white|\bbw\b|\bb&w|monochrom|blanco ?y ?negro|noir et blanc|schwarzwei|snow|neige|nieve|\bneve\b|schnee|winter|hiver|invierno|inverno|satellit|sentinel|tarentaise|west highland way)", re.I)
_jeton = None


def _env():
    chemin = os.path.join(ICI, "..", ".env")
    if not os.path.exists(chemin):
        return {}
    return dict(l.strip().split("=", 1) for l in open(chemin) if "=" in l)


def _appel(chemin, data=None, entetes=None):
    req = urllib.request.Request(API + chemin, data=data, headers={**UA, **(entetes or {})})
    return json.load(urllib.request.urlopen(req, timeout=60))


def _chercher(q):
    global _jeton
    cle = hashlib.sha1(f"v1 {q}".encode()).hexdigest()[:16]
    chemin = os.path.join(CACHE, "flickr_" + cle + ".json")
    if os.path.exists(chemin):
        return json.load(open(chemin))
    if not _jeton:
        env = _env()
        if "OPENVERSE_CLIENT_ID" not in env:
            raise SystemExit("Identifiants Openverse absents de .env")
        _jeton = _appel("auth_tokens/token/", urllib.parse.urlencode({
            "client_id": env["OPENVERSE_CLIENT_ID"], "client_secret": env["OPENVERSE_CLIENT_SECRET"],
            "grant_type": "client_credentials"}).encode())["access_token"]
    time.sleep(1)
    r = _appel("images/?" + urllib.parse.urlencode({"q": q, "source": "flickr", "page_size": 50}),
               entetes={"Authorization": "Bearer " + _jeton})["results"]
    os.makedirs(CACHE, exist_ok=True)
    json.dump(r, open(chemin, "w"))
    return r


def _plat(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]", "", s)


def _en_ligne(url):
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers=UA, method="HEAD"), timeout=30)
        return r.status == 200 and "unavailable" not in r.geturl()
    except Exception:  # noqa: BLE001
        return False


def completer(photos, requetes):
    """Ajoute des photos Flickr à la suite de celles de Commons."""
    if len(photos) >= SEUIL:
        return photos
    listes = []
    for q in requetes:
        mots = [_plat(m) for m in re.split(r"[\s'’-]+", q) if len(_plat(m)) > 3]
        bons = []
        for rang, p in enumerate(_chercher(q)):
            titre, tags = p.get("title") or "", " ".join(t["name"] for t in p.get("tags") or [])
            w, h = p.get("width") or 0, p.get("height") or 0
            if w < 1000 or not h or not 1.2 <= w / h <= 2.2 or p.get("mature") or "nd" in p["license"].split("-"):
                continue
            if p["foreign_landing_url"].rstrip("/").split("/")[-1] in REFUS or not p["url"].endswith("_b.jpg"):
                continue
            if EXCLURE.search(titre) or EXCLURE.search(tags) or HORS_SUJET.search(titre + " " + tags) or "New Year" in titre or "Archiv " in titre or not all(m in _plat(titre + tags) for m in mots):
                continue
            bons.append((-(3 if BONUS.search(titre + " " + tags) else 0) + rang / 10, p))
        listes.append([p for _, p in sorted(bons, key=lambda x: x[0])])
    res, vus = list(photos), {p["page"] for p in photos}
    titres = {_plat(re.sub(r"[\d()]+", "", p["nom"]))[:25] for p in photos}
    auteurs = {}
    while any(listes) and len(res) < CIBLE:  # une photo par site, à tour de rôle
        for l in listes:
            while l and len(res) < CIBLE:
                p = l.pop(0)
                t, a = _plat(re.sub(r"[\d()]+", "", p["title"]))[:25], p.get("creator") or "Flickr"
                if p["foreign_landing_url"] in vus or t in titres or auteurs.get(a, 0) >= 2 or not _en_ligne(p["url"]):
                    continue
                vus.add(p["foreign_landing_url"])
                titres.add(t)
                auteurs[a] = auteurs.get(a, 0) + 1
                code = p["license"]
                licence = {"cc0": "CC0", "pdm": "Domaine public"}.get(code) or f"CC {code.upper()} {p.get('license_version') or ''}".strip()
                res.append({"nom": p["title"], "petit": p["url"].replace("_b.jpg", ".jpg"), "grand": p["url"],
                            "page": p["foreign_landing_url"], "auteur": a[:60], "licence": licence, "source": "Flickr"})
                break
    return res
