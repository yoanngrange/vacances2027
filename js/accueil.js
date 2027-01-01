document.getElementById("barre").innerHTML = barre("accueil");
document.getElementById("pied").innerHTML = pied();

const votes = lireVotes();

// Trois photos prises à des étapes différentes du voyage
function apercu(v) {
  const et = v.etapes.filter((e) => e.photos && e.photos.length);
  if (et.length < 3) return "";
  const pick = [et[1], et[Math.floor(et.length / 2)], et[et.length - 2]];
  return `<div class="apercu">${pick.map((e) => `<img loading="lazy" src="${esc(e.photos[0].petit)}" alt="${esc(e.nom)}" title="${esc(e.nom)}">`).join("")}</div>`;
}

// Les finalistes d'abord
const enFinale = (v) => FINALISTES.includes(v.id);
const ordre = [...V.voyages.filter(enFinale), ...V.voyages.filter((v) => !enFinale(v))];
document.getElementById("cartes").innerHTML = ordre.map((v) => {
  const s = v.stats;
  const score = voixVoyage(v.id, votes);
  return `<a class="voyage-carte" href="voyage.html?id=${v.id}">
    <div class="tete" style="background:${v.couleur}">
      <div class="gros">${v.emoji}</div>
      <div><h3>${esc(v.nom)}</h3><div class="pays">${v.pays.join(" · ")}</div></div>
    </div>
    ${apercu(v)}
    <div class="corps">
      <p>${esc(v.accroche)}</p>
      <div class="chips">
        <span class="chip ${classeBudget(v.total)}">💶 <b>${euros(v.total)}</b></span>
        <span class="chip">🛣️ ${km(s.km)}</span>
        <span class="chip">⛺ ${s.nb_etapes} étapes</span>
        <span class="chip">🏔️ campings à ${s.alt_moy.toLocaleString("fr-FR")} m en moyenne</span>
        <span class="chip">${"🌡️".repeat(v.chaleur)} ${chaleurMot(v.chaleur)}</span>
        ${enFinale(v) ? '<span class="chip ok">🏅 <b>En finale</b></span>' : ""}
        <span class="chip" data-coeurs="${v.id}"${score ? "" : ' style="display:none"'}>❤️ ${score} voix</span>
      </div>
    </div>
  </a>`;
}).join("");

const carte = fondCarte("carte-globale");
const groupe = [];
V.voyages.forEach((v) => {
  const ligne = tracerVoyage(carte, v, { weight: 4 });
  ligne.bindTooltip(`${v.emoji} ${v.nom}`, { sticky: true });
  ligne.on("click", () => (location.href = `voyage.html?id=${v.id}`));
  ligne.on("mouseover", () => ligne.setStyle({ weight: 8 }));
  ligne.on("mouseout", () => ligne.setStyle({ weight: 4 }));
  groupe.push(ligne);
});
L.marker([V.depart.lat, V.depart.lon], {
  icon: L.divIcon({ className: "", html: '<div class="num-marqueur maison">🏠</div>', iconSize: [30, 30], iconAnchor: [15, 15] }),
}).addTo(carte).bindTooltip("Nantes : départ et retour");
carte.fitBounds(L.featureGroup(groupe).getBounds(), { padding: [20, 20] });

document.getElementById("legende").innerHTML = V.voyages
  .map((v) => `<a href="voyage.html?id=${v.id}"><i style="background:${v.couleur}"></i>${v.emoji} ${esc(v.nom)}</a>`)
  .join("");

// Voix à jour depuis les votes partagés
if (EN_LIGNE) chargerVotesEnLigne().then((vs) => {
  document.querySelectorAll("[data-coeurs]").forEach((el) => {
    const n = voixVoyage(el.dataset.coeurs, vs);
    el.textContent = `❤️ ${n} voix`;
    el.style.display = n ? "" : "none";
  });
}).catch(() => {});
