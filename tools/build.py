#!/usr/bin/env python3
"""Calcule les trajets réels (OSRM), les dates et les budgets, puis écrit data/voyages.js.

Usage : python3 tools/build.py            (utilise le cache tools/cache/)
        python3 tools/build.py --refresh  (recalcule tous les trajets)
"""
import datetime as dt
import hashlib
import json
import os
import sys
import time
import urllib.parse
import urllib.request

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import voyages_src as S  # noqa: E402
import photos as P  # noqa: E402
import flickr as F  # noqa: E402

CACHE = os.path.join(ICI, "cache")
SORTIE = os.path.join(ICI, "..", "data", "voyages.js")
UA = {"User-Agent": "vacances2027-planner/1.0"}
REFRESH = "--refresh" in sys.argv


def osrm(points):
    coords = ";".join(f"{p['lon']:.5f},{p['lat']:.5f}" for p in points)
    cle = hashlib.sha1(coords.encode()).hexdigest()[:16]
    chemin = os.path.join(CACHE, cle + ".json")
    if os.path.exists(chemin) and not REFRESH:
        return json.load(open(chemin))
    url = f"https://router.project-osrm.org/route/v1/driving/{coords}?overview=full&geometries=geojson"
    for essai in range(4):
        try:
            r = json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60))
            break
        except Exception as e:  # noqa: BLE001
            print("  OSRM erreur, nouvel essai :", e)
            time.sleep(3 + essai * 3)
    else:
        raise SystemExit("OSRM injoignable")
    route = r["routes"][0]
    res = {"km": route["distance"] / 1000, "min": route["duration"] / 60, "geom": route["geometry"]["coordinates"]}
    os.makedirs(CACHE, exist_ok=True)
    json.dump(res, open(chemin, "w"))
    time.sleep(1)
    return res


def simplifier(pts, tol=0.003):
    """Ramer-Douglas-Peucker, coordonnées en degrés."""
    if len(pts) < 3:
        return pts
    garde = [False] * len(pts)
    garde[0] = garde[-1] = True
    pile = [(0, len(pts) - 1)]
    while pile:
        a, b = pile.pop()
        ax, ay = pts[a]
        bx, by = pts[b]
        dx, dy = bx - ax, by - ay
        n2 = dx * dx + dy * dy or 1e-12
        dmax, imax = 0, None
        for i in range(a + 1, b):
            px, py = pts[i]
            t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / n2))
            d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
            if d > dmax:
                dmax, imax = d, i
        if imax is not None and dmax > tol * tol:
            garde[imax] = True
            pile += [(a, imax), (imax, b)]
    return [[round(p[1], 4), round(p[0], 4)] for p, g in zip(pts, garde) if g]  # -> [lat, lon]


LANGUES = {"FR": ("fr", "en"), "CH": ("de", "fr", "en"), "IT": ("it", "en", "de"), "ES": ("es", "en"), "PT": ("pt", "en"), "GB": ("en",),
           "NL": ("nl", "en"), "BE": ("nl", "en"), "DE": ("de", "en"), "AT": ("de", "en"), "DK": ("da", "en"), "CZ": ("cs", "en"), "SK": ("sk", "en")}

JOURS_FR = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
MOIS_FR = ["", "janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]


def date_fr(d):
    return f"{JOURS_FR[d.weekday()]} {d.day}{'er' if d.day == 1 else ''} {MOIS_FR[d.month]}"


def maps(nom, lat, lon):
    q = urllib.parse.quote(f"{nom}")
    return f"https://www.google.com/maps/search/?api=1&query={q}&center={lat},{lon}"


def photos_etape(e):
    sites = tuple(S.PHOTOS_Q.get(e["nom"], ()))
    commons = P.photos(e["lat"], e["lon"], sites, LANGUES.get(e["pays"], ("en",)))
    # le cache peut contenir des photos choisies avec d'anciens filtres
    return F.completer([p for p in commons if not P.EXCLURE.search(p["nom"]) and not p["nom"].startswith(P.REFUS_COMMONS)], sites)


def construire(v):
    print("→", v["id"])
    debut = dt.date.fromisoformat(v.get("debut", S.DEBUT))
    base = v.get("depart", S.DEPART)
    fin = v.get("arrivee", base)
    nuits = v.get("nuits", S.JOURS - 1)
    jours = nuits + 1
    limite = v.get("limite_km", 150)
    precedent = base
    jour = debut
    etapes = []
    total_km = total_min = 0
    for i, e in enumerate(v["etapes"], 1):
        pts = [precedent] + e.get("via", []) + e.get("cols", []) + [e]
        r = osrm(pts)
        arrivee = jour
        depart = jour + dt.timedelta(days=e["nuits"])
        km, mn = round(r["km"]), round(r["min"])
        total_km += r["km"]
        total_min += r["min"]
        cam = dict(e["camping"])
        cam["maps"] = maps(f"{cam['nom']} {e['nom']}", e["lat"], e["lon"])
        etapes.append({
            **{k: e[k] for k in ("nom", "pays", "lat", "lon", "nuits", "cadre", "route", "faire")},
            "n": i, "camping": cam, "cols": e.get("cols", []), "attention": e.get("attention"),
            "arrivee": arrivee.isoformat(), "depart": depart.isoformat(),
            "dates_txt": date_fr(arrivee) if e["nuits"] == 1 else f"du {date_fr(arrivee)} au {date_fr(depart - dt.timedelta(days=1))}",
            "km": km, "min": mn, "geom": simplifier(r["geom"]),
            "photos": photos_etape(e),
        })
        precedent = e
        jour = depart
    pts = [precedent] + v.get("retour_via", []) + [fin]
    r = osrm(pts)
    total_km += r["km"]
    total_min += r["min"]
    retour = {"km": round(r["km"]), "min": round(r["min"]), "date": jour.isoformat(), "date_txt": date_fr(jour), "geom": simplifier(r["geom"])}
    assert jour == debut + dt.timedelta(days=nuits), (v["id"], jour)

    campings = sum(e["camping"]["prix"] * e["nuits"] for e in v["etapes"])
    km_budget = total_km + S.KM_SUR_PLACE
    conso = S.CONSO_L_100
    carburant = km_budget * conso / 100 * v["carburant_prix"]
    repas = S.REPAS_PAR_JOUR * jours
    budget = [
        {"poste": "Repas", "montant": repas, "hyp": f"{S.REPAS_PAR_JOUR} € par jour, {jours} jours, cuisinés au camping"},
        {"poste": "Campings", "montant": campings, "hyp": f"{nuits} nuits, prix pour 3 personnes + le Trafic"},
        {"poste": "Carburant", "montant": carburant, "hyp": f"{round(km_budget):,} km (dont {S.KM_SUR_PLACE} km de balades), {conso} L/100 km, {v['carburant_prix']:.2f} €/L".replace(",", " ").replace(".", ",")},
        {"poste": "Péages et vignettes", "montant": v["peages"], "hyp": v["peages_txt"]},
    ]
    if v["ferry"]:
        budget.append({"poste": "Traversée", "montant": v["ferry"], "hyp": v.get("ferry_txt", "")})
    budget.append({"poste": "Activités", "montant": v["activites"], "hyp": "Provision (entrées, remontées, bateaux…)"})
    for b in budget:
        b["montant"] = round(b["montant"] / 5) * 5
    total = sum(b["montant"] for b in budget)

    jours_route = [e["km"] for e in etapes] + [retour["km"]]
    entre = [e["km"] for e in etapes[1:]] if v["etapes"][0]["nuits"] > 1 or True else []
    # étapes "longues" = celles qui dépassent 150 km hors jours de grand trajet (aller/retour)
    grands = {0, len(jours_route) - 1}
    if v["id"] in ("ecosse", "italie"):
        grands |= {1, len(jours_route) - 2}  # 2 jours de route à l'aller et au retour
    if v["id"] == "danemark":
        grands = {0, len(jours_route) - 2, len(jours_route) - 1}  # aller en 1 jour, retour en 2
    if v["id"] == "boheme":
        grands = {0, 1, len(jours_route) - 2, len(jours_route) - 1}  # aller et retour en 2 jours
    if v["id"] in ("italie", "baviere"):
        grands = {0, 1, len(jours_route) - 2, len(jours_route) - 1}
    if "grands" in v:
        grands = set(v["grands"])
    depassements = [{"etape": (etapes[i]["nom"] if i < len(etapes) else "Retour"), "km": k} for i, k in enumerate(jours_route) if i not in grands and k > limite]
    alts = [e["camping"]["alt"] for e in v["etapes"]]
    nb_estimes = sum(1 for e in v["etapes"] if e["camping"].get("estime"))

    out = {k: v[k] for k in ("id", "nom", "emoji", "couleur", "pays", "accroche", "plus", "moins", "chaleur", "chaleur_txt", "mots", "infos", "a_verifier")}
    out.update({"base": base, "fin": fin, "nuits": nuits, "limite_km": limite, "depart_txt": date_fr(debut)})
    out["infos"] = {**v["infos"], **S.INFOS_COMMUNES}
    out.update({
        "etapes": etapes, "retour": retour, "budget": budget, "total": total,
        "stats": {
            "km": round(total_km), "heures": round(total_min / 60), "km_max_premier": etapes[0]["km"],
            "km_max_milieu": max([etapes[i]["km"] for i in range(len(etapes)) if i not in grands] or [0]),
            "depassements": depassements, "alt_moy": round(sum(alts) / len(alts)), "alt_max": max(alts),
            "nb_etapes": len(etapes), "nb_estimes": nb_estimes, "campings": campings,
            "nuit_moy": round(campings / nuits),
        },
        "grands_jours": sorted(grands),
    })
    print(f"   {out['stats']['km']} km, budget {total} €, dépassements {depassements}")
    return out


def main():
    data = {"debut": S.DEBUT, "depart": S.DEPART, "voyages": [construire(v) for v in S.VOYAGES if v["id"] in S.PUBLIES],
            "genere": dt.date.today().isoformat()}
    os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
    with open(SORTIE, "w") as f:
        f.write("// Généré par tools/build.py : ne pas modifier à la main.\nwindow.VACANCES = ")
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")
    print("écrit", os.path.relpath(SORTIE), os.path.getsize(SORTIE) // 1024, "Ko")


main()
