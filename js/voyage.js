document.getElementById("barre").innerHTML = barre();

// Deux options pour le même voyage : ?option=avion, sinon le Trafic
const OPTIONS = { trafic: "🚐 En Trafic", avion: "✈️ Avion + voiture" };
const choisie = new URLSearchParams(location.search).get("option") === "avion" ? "avion" : "trafic";
const parMode = Object.fromEntries(V.voyages.map((x) => [x.mode, x]));
const v = parMode[choisie];
const avion = choisie === "avion";
document.title = `${v.nom} ${avion ? "en avion" : "en Trafic"} : Été 2027`;
document.documentElement.style.setProperty("--theme", v.couleur);

const s = v.stats;
const grand = new Set(v.grands_jours);

function lienCamping(c) {
  const nom = c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.nom)}</a>` : esc(c.nom);
  return `<div class="camping">
    <div>🏕️ <span class="nom">${nom}</span></div>
    <div class="ligne">
      <span>⛰️ ${c.alt.toLocaleString("fr-FR")} m</span>
      <span>💶 ${euros(c.prix)} / nuit</span>
      ${c.estime ? '<span class="estime" title="Prix non trouvé ou calculé : à confirmer">estimé</span>' : '<span class="verifie">prix trouvé</span>'}
    </div>
    ${c.note ? `<div class="ligne">ℹ️ ${esc(c.note)}</div>` : ""}
    <div class="ligne"><a href="${esc(c.maps)}" target="_blank" rel="noopener">📍 Voir sur Google Maps</a></div>
  </div>`;
}

function trajet(i, kmv, min, cols) {
  const long = !grand.has(i) && kmv > 150;
  const colsTxt = cols && cols.length ? ` · par ${cols.map((c) => "⛰️ " + esc(c.nom)).join(", ")}` : "";
  const jour = grand.has(i) ? " · <b>grosse journée de route</b>" : "";
  return `<div class="trajet">🚐 <b>${km(kmv)}</b>, environ ${duree(min)} de route${colsTxt}${jour}
    ${long ? ' · <span class="alerte">plus de 150 km</span>' : ""}</div>`;
}

// Photo du bandeau : la meilleure photo d'une étape du milieu du voyage
const avecPhotos = v.etapes.filter((e) => e.photos && e.photos.length);
const photoBandeau = avecPhotos.length ? avecPhotos[Math.floor(avecPhotos.length / 2)].photos[0].grand : null;

const etapesHtml = v.etapes.map((e, i) => `
  ${trajet(i, e.km, e.min, e.cols)}
  <div class="etape" id="etape-${e.n}">
    <div class="rond">${e.n}</div>
    <div class="contenu">
      <div class="haut">
        <h3>${DRAPEAUX[e.pays] || ""} ${esc(e.nom)}</h3>
        <span class="date">${esc(e.dates_txt)} · ${e.nuits} nuit${e.nuits > 1 ? "s" : ""}</span>
      </div>
      <div class="grille">
        ${lienCamping(e.camping)}
        <dl>
          <dt>Le décor</dt><dd>${esc(e.cadre)}</dd>
          <dt>En route</dt><dd>${esc(e.route)}</dd>
          <dt>À faire</dt><dd><ul>${e.faire.map((f) => `<li>${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.txt)}</a>` : esc(f.txt)}</li>`).join("")}</ul></dd>
        </dl>
      </div>
      ${e.attention ? `<div class="attention">⚠️ ${esc(e.attention)}</div>` : ""}
      ${galerie(e.photos, "e" + e.n)}
    </div>
  </div>`).join("");

// Comparatif des deux options
const poste = (x, ...noms) => x.budget.filter((b) => noms.includes(b.poste)).reduce((t, b) => t + b.montant, 0);
const TRANSPORT = ["Avion et location de voiture", "Carburant", "Péages et vignettes"];
const COMPARER = [
  ["Dates", (x) => `du ${esc(x.depart_txt)} au ${esc(x.retour.date_txt)}`],
  ["Budget total", (x) => euros(x.total), (x) => x.total],
  ["dont transport", (x) => euros(poste(x, ...TRANSPORT)), (x) => poste(x, ...TRANSPORT)],
  ["dont campings", (x) => euros(poste(x, "Campings")), (x) => poste(x, "Campings")],
  ["Kilomètres en voiture", (x) => km(x.stats.km), (x) => x.stats.km],
  ["Heures au volant", (x) => `${x.stats.heures} h`, (x) => x.stats.heures],
  ["Journées de plus de 400 km", (x) => [...x.etapes, x.retour].filter((e) => e.km > 400).length, (x) => [...x.etapes, x.retour].filter((e) => e.km > 400).length],
  ["Étape la plus longue sur place", (x) => km(x.stats.km_max_milieu), (x) => x.stats.km_max_milieu],
  ["Première nuit en montagne", (x) => (x.mode === "avion" ? "Dès le premier soir (Cortina)" : "Le deuxième soir (Zernez)")],
  ["Nuits dans les Dolomites", (x) => x.etapes.filter((e) => e.pays === "IT" && !/Venise|Glorenza/.test(e.nom)).reduce((t, e) => t + e.nuits, 0)],
  ["Seulement dans cette option", (x) => (x.mode === "avion" ? "San Martino di Castrozza (2 nuits), Venise (2 nuits)" : "Engadine et Glorenza (4 nuits), Jura (2 nuits d'étape)")],
  ["Où on dort", (x) => (x.mode === "avion" ? "Sous la tente (à emporter ou à louer)" : "Dans le Trafic")],
];
const comparerHtml = `<table class="options">
  <thead><tr><th></th>${Object.entries(OPTIONS).map(([m, t]) => `<th class="${m === choisie ? "choisie" : ""}">${t}</th>`).join("")}</tr></thead>
  <tbody>${COMPARER.map(([nom, txt, val]) => {
    const xs = Object.keys(OPTIONS).map((m) => parMode[m]);
    const min = val && val(xs[0]) !== val(xs[1]) ? Math.min(...xs.map(val)) : null;
    return `<tr><th>${nom}</th>${xs.map((x) => `<td class="${min !== null && val(x) === min ? "mieux" : ""}">${txt(x)}</td>`).join("")}</tr>`;
  }).join("")}</tbody></table>`;
const boutons = `<div class="bascule" role="group" aria-label="Option affichée">${Object.entries(OPTIONS).map(([m, t]) => `<a href="?option=${m}" ${m === choisie ? 'class="on" aria-current="true"' : ""}>${t}</a>`).join("")}</div>`;

const maxBudget = Math.max(v.total, BUDGET_MAX) * 1.08;
const budgetHtml = `
  <div class="budget">
    <table>
      <thead><tr><th>Poste</th><th style="text-align:right">Montant</th><th>Comment on a calculé</th></tr></thead>
      <tbody>
        ${v.budget.map((b) => `<tr><td>${esc(b.poste)}</td><td class="montant">${euros(b.montant)}</td><td class="hyp">${esc(b.hyp)}</td></tr>`).join("")}
        <tr class="total"><td>Total</td><td class="montant">${euros(v.total)}</td><td class="hyp">Précision d'environ 10 à 15 %</td></tr>
      </tbody>
    </table>
    <div class="boite jauge">
      <div class="sous">Total estimé</div>
      <div class="grand">${euros(v.total)}</div>
      <div class="barre-fond">
        <div class="barre-plein" style="width:${(v.total / maxBudget) * 100}%;background:var(--${classeBudget(v.total)})"></div>
        <div class="repere" style="left:${(BUDGET_MAX / maxBudget) * 100}%"></div>
      </div>
      <div class="petits"><span>0 €</span><span>budget : ${euros(BUDGET_MAX)}</span></div>
      <div class="verdict">${verdictBudget(v.total)}</div>
      <p class="sous" style="margin:12px 0 0;font-size:15px">Campings : ${euros(s.nuit_moy)} par nuit en moyenne. ${s.nb_estimes} prix sur ${s.nb_etapes} sont estimés.</p>
    </div>
  </div>`;

const icones = { papiers: "🛂 Papiers", monnaie: "💶 Argent", conduite: "🚐 Conduite", telephone: "📱 Téléphone", decalage: "🕐 Heure", sante: "🩺 Santé", urgences: "🚑 Urgences", enfants: "👨‍👧‍👦 Enfants" };
const infosHtml = Object.entries(v.infos)
  .map(([k, t]) => `<div class="boite"><h3>${icones[k] || k}</h3><p style="margin:0">${esc(t)}</p></div>`)
  .join("");

document.getElementById("app").innerHTML = `
  <div class="bandeau ${photoBandeau ? "photo" : ""}" style="background-color:${v.couleur};${photoBandeau ? `background-image:url('${photoBandeau}')` : ""}">
    <div class="page">
      <h1><span>${v.emoji}</span>${esc(v.nom)}</h1>
      <p>${esc(v.accroche)}</p>
      <div class="chips">
        <span class="chip">🗺️ ${v.pays.join(", ")}</span>
        <span class="chip">🛣️ ${km(s.km)} au total</span>
        <span class="chip">⏱️ ${s.heures} h de route</span>
        <span class="chip">⛺ ${s.nb_etapes} étapes</span>
        <span class="chip">🏔️ camping le plus haut : ${s.alt_max.toLocaleString("fr-FR")} m</span>
        <span class="chip">💶 ${euros(v.total)}</span>
      </div>
    </div>
  </div>
  <nav class="sommaire"><div class="page">
    <a href="#comparer">⚖️ Comparer</a>
    <a href="#carte-titre">🗺️ Carte</a>
    <a href="#jours">📅 Jour par jour</a>
    <a href="#budget">💶 Budget</a>
    <a href="#infos">🎒 Infos pratiques</a>
    <a href="#verifier">🔎 À vérifier</a>
    ${boutons}
  </div></nav>
  <div class="page">
    <h2 id="comparer"><span class="emoji">⚖️</span>Trafic ou avion ?</h2>
    <div class="sous">En vert : le plus avantageux. Les boutons du menu changent la carte, les étapes et le budget affichés dessous.</div>
    ${comparerHtml}

    <h2 id="carte-titre"><span class="emoji">🗺️</span>La carte</h2>
    <div class="sous">Clique sur un numéro pour voir l'étape. ⛰️ = col.</div>
    <div id="carte"></div>
    <div class="pourquoi">
      <div class="boite"><h3>👍 Ce qui est génial</h3><ul>${v.plus.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
      <div class="boite"><h3>👎 Ce qui est moins bien</h3><ul>${v.moins.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
      <div class="boite mots"><h3>🗣️ Les mots à connaître</h3>
        <dl>
          <dt>Langue</dt><dd>${esc(v.mots.langue)}</dd>
          <dt>Bonjour</dt><dd>${esc(v.mots.bonjour)}</dd>
          <dt>Merci</dt><dd>${esc(v.mots.merci)}</dd>
          <dt>Une glace</dt><dd>${esc(v.mots.glace)}</dd>
        </dl>
        <p class="sous" style="margin:12px 0 0;font-size:15px">${thermo(v.chaleur)}<br>${esc(v.chaleur_txt)}</p>
      </div>
    </div>

    <h2 id="jours"><span class="emoji">📅</span>Jour par jour</h2>
    <div class="frise">
      <div class="maison-ligne"><div class="rond">${avion ? "✈️" : "🏠"}</div>${avion ? "Vol Nantes → Venise, puis voiture de location" : "Départ de Nantes, tôt le matin"} · ${esc(v.depart_txt)}</div>
      ${etapesHtml}
      ${trajet(v.etapes.length, v.retour.km, v.retour.min, [])}
      <div class="maison-ligne"><div class="rond">${avion ? "✈️" : "🏠"}</div>${avion ? "Vol Venise → Nantes" : "Retour à Nantes"} · ${esc(v.retour.date_txt)}</div>
    </div>

    <h2 id="budget"><span class="emoji">💶</span>Le budget</h2>
    ${budgetHtml}

    <h2 id="infos"><span class="emoji">🎒</span>Infos pratiques</h2>
    <div class="infos">${infosHtml}</div>

    <h2 id="verifier"><span class="emoji">🔎</span>À vérifier avant de réserver</h2>
    <div class="boite verifier"><ul>${v.a_verifier.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
    ${pied(v)}
  </div>`;

// Carte
const carte = fondCarte("carte");
const ligne = tracerVoyage(carte, v);
const icone = (html, cls = "") => {
  const w = String(html).length > 2 && !cls ? 22 + 8 * String(html).length : 30;
  return L.divIcon({ className: "", html: `<div class="num-marqueur ${cls}" style="background:${v.couleur};width:${w}px;border-radius:15px">${html}</div>`, iconSize: [w, 30], iconAnchor: [w / 2, 15] });
};
L.marker([v.base.lat, v.base.lon], { icon: icone(avion ? "✈️" : "🏠", "maison") }).addTo(carte).bindTooltip(`${v.base.nom} : départ et retour`);
const dejaCols = new Set();
v.etapes.forEach((e) => {
  e.cols.forEach((c) => {
    if (dejaCols.has(c.nom)) return;
    dejaCols.add(c.nom);
    L.marker([c.lat, c.lon], { icon: L.divIcon({ className: "", html: '<div class="col-marqueur">⛰️</div>', iconSize: [20, 20], iconAnchor: [10, 10] }) })
      .addTo(carte).bindTooltip(c.nom);
  });
});
// Étapes au même endroit (aller/retour) : un seul marqueur avec deux numéros
const parLieu = {};
v.etapes.forEach((e) => {
  const cle = `${e.lat},${e.lon}`;
  (parLieu[cle] = parLieu[cle] || []).push(e);
});
Object.values(parLieu).forEach((liste) => {
  const e = liste[0];
  const nums = liste.map((x) => x.n).join("+");
  const m = L.marker([e.lat, e.lon], { icon: icone(nums), zIndexOffset: 1000 }).addTo(carte);
  m.bindTooltip(liste.map((x) => `<b>${x.n}. ${esc(x.nom)}</b><br>${esc(x.dates_txt)}<br>🏕️ ${esc(x.camping.nom)}`).join("<hr>"), { direction: "top", offset: [0, -12] });
  m.on("click", () => {
    const cible = document.getElementById(`etape-${liste[0].n}`);
    document.querySelectorAll(".etape.vu").forEach((x) => x.classList.remove("vu"));
    cible.classList.add("vu");
    cible.querySelector(".contenu").scrollIntoView({ behavior: "smooth", block: "center" });
  });
});
carte.fitBounds(ligne.getBounds(), { padding: [30, 30] });

const albums = {};
v.etapes.forEach((e) => (albums["e" + e.n] = (e.photos || []).map((p) => ({ ...p, etape: `${e.n}. ${e.nom}` }))));
activerVisionneuse(albums);
