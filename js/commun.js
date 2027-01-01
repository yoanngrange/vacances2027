// Fonctions partagées par les trois pages.
const V = window.VACANCES;
const BUDGET_MAX = 2500;
const DRAPEAUX = { FR: "🇫🇷", CH: "🇨🇭", IT: "🇮🇹", ES: "🇪🇸", GB: "🇬🇧", NL: "🇳🇱", BE: "🇧🇪", DE: "🇩🇪", DK: "🇩🇰", SK: "🇸🇰", CZ: "🇨🇿" };
// Vote en cours : voyages en lice, nombre maximum de choix par personne, et nom du tour dans le fichier de votes.
// Changer TOUR fait repartir les votes de zéro (tours précédents : "choix", "tour2", "tour3").
const EN_LICE = ["iberie", "italie", "baviere"].map((id) => V.voyages.find((v) => v.id === id)); // les 3 retenus de "tour3"
const NB_CHOIX = 2;
const TOUR = "tour4";
const TOUR_PRECEDENT = "tour3";
const VOTANTS = [
  { id: "grand", nom: "Valentin" },
  { id: "petit", nom: "Héloïse" },
  { id: "parent", nom: "Yoann" },
  { id: "marie", nom: "Marie", departage: true }, // ne compte pas dans les voix, départage les égalités
];

const euros = (n) => Math.round(n).toLocaleString("fr-FR") + " €";
const km = (n) => Math.round(n).toLocaleString("fr-FR") + " km";
const duree = (min) => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, "0")}`;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const thermo = (n) => "🌡️".repeat(n) + `<span style="opacity:.2">${"🌡️".repeat(5 - n)}</span>`;
const chaleurMot = (n) => ["", "frais", "doux", "chaud par endroits", "chaud", "très chaud"][n];

function classeBudget(total) {
  if (total <= BUDGET_MAX - 150) return "ok";
  if (total <= BUDGET_MAX) return "moyen";
  return "ko";
}
function verdictBudget(total) {
  const d = BUDGET_MAX - total;
  if (d >= 150) return `✅ Il reste environ ${euros(d)} de marge.`;
  if (d >= 0) return `⚠️ Ça passe tout juste (${euros(d)} de marge).`;
  return `❌ Dépasse le budget de ${euros(-d)}.`;
}

function barre(actif) {
  const liens = [
    ["index.html", "Les voyages", "accueil"],
    ["comparatif.html", "Comparer", "comparatif"],
  ];
  return `<div class="barre"><div class="page">
    <a class="logo" href="index.html">🚐 Été 2027</a>
    ${liens.map(([h, t, id]) => `<a href="${h}" class="${id === actif ? "actif" : ""}">${t}</a>`).join("")}
  </div></div>`;
}

function pied() {
  return `<div class="pied">Du ${"dimanche 8"} au dimanche 29 août 2027, 21 nuits, au départ de Nantes. Distances et durées calculées avec OSRM (sans pauses ni bouchons), cartes © OpenStreetMap. Photos sous licence libre ou Creative Commons, de Wikimedia Commons et Flickr, prises près de chaque étape (auteur et licence affichés en cliquant sur une photo).
  Prix trouvés en ligne fin 2026 : ceux marqués <span class="estime">estimé</span> sont à confirmer. Données générées le ${esc(V.genere)}.</div>`;
}

// Votes : partagés en ligne (fichier JSON sur jsonbin.io) si configuré, sinon gardés dans ce navigateur
const VOTES_EN_LIGNE = { bin: "6b369a3620bef432c7511a47", cle: "$2a$10$e/3wNcfJTl2CldCDLKISJuQlYrAaHS501l/j0EsGaqjAJKfc6IFiq" }; // identifiant du bin et clé d'accès jsonbin.io (lecture + écriture)
const EN_LIGNE = !!(VOTES_EN_LIGNE.bin && VOTES_EN_LIGNE.cle);
const URL_BIN = `https://api.jsonbin.io/v3/b/${VOTES_EN_LIGNE.bin}`;

function lireVotes() {
  try { return JSON.parse(localStorage.getItem("vacances2027-votes") || "{}"); } catch { return {}; }
}
function ecrireVotes(v) { localStorage.setItem("vacances2027-votes", JSON.stringify(v)); }

async function telechargerVotes() {
  const r = await fetch(URL_BIN + "/latest", { headers: { "X-Access-Key": VOTES_EN_LIGNE.cle, "X-Bin-Meta": "false" }, cache: "no-store" });
  if (!r.ok) throw new Error("jsonbin " + r.status);
  return (await r.json()) || {};
}
async function chargerVotesEnLigne() {
  if (!EN_LIGNE) return lireVotes();
  const votes = await telechargerVotes();
  if (choixEnAttente) return lireVotes(); // un choix est en cours d'envoi : ne pas l'effacer à l'écran
  ecrireVotes(votes);
  return votes;
}
async function envoyerVotesEnLigne(votes) {
  if (!EN_LIGNE) return;
  const r = await fetch(URL_BIN, { method: "PUT", headers: { "Content-Type": "application/json", "X-Access-Key": VOTES_EN_LIGNE.cle }, body: JSON.stringify({ ...votes, maj: new Date().toISOString() }) }); // jamais vide : jsonbin refuse un bin vide
  if (!r.ok) throw new Error("jsonbin " + r.status);
}
// Les choix sont dans votes[tour] = { idVotant: [idVoyage, …] } ; les votes des tours précédents restent à côté
function choixDe(qui, votes = lireVotes(), tour = TOUR) { return (votes[tour] || {})[qui] || []; }
function fixerChoix(votes, qui, liste) {
  votes[TOUR] = { ...votes[TOUR], [qui]: liste };
  return votes;
}
// Enregistre un choix en repartant de la version en ligne (pour ne pas écraser ceux des autres).
// Les clics rapides passent l'un après l'autre, sinon le second pourrait effacer le premier.
let fileChoix = Promise.resolve(), choixEnAttente = 0;
function enregistrerChoix(qui, liste, avant) {
  choixEnAttente++;
  const p = fileChoix.then(async () => {
    try {
      const votes = fixerChoix(await telechargerVotes(), qui, liste);
      await envoyerVotesEnLigne(votes);
      if (choixEnAttente === 1) ecrireVotes(votes);
    } catch (e) {
      ecrireVotes(fixerChoix(lireVotes(), qui, avant)); // pas enregistré : on revient en arrière
      throw e;
    } finally { choixEnAttente--; }
  });
  fileChoix = p.catch(() => {});
  return p;
}
function voixVoyage(id, votes = lireVotes(), tour = TOUR) {
  return VOTANTS.filter((p) => !p.departage && choixDe(p.id, votes, tour).includes(id)).length;
}
// Places 1 à 3 : d'abord les voix, puis le choix de Marie ; si c'est encore égal, même marche du podium
function podium(votes = lireVotes()) {
  const arbitres = VOTANTS.filter((p) => p.departage);
  const liste = EN_LICE.map((v) => ({
    v, voix: voixVoyage(v.id, votes), bonus: arbitres.filter((p) => choixDe(p.id, votes).includes(v.id)).length,
  })).filter((x) => x.voix > 0);
  const devant = (a, b) => a.voix > b.voix || (a.voix === b.voix && a.bonus > b.bonus);
  return liste.map((x) => ({
    ...x, place: 1 + liste.filter((y) => devant(y, x)).length,
    departage: x.bonus > 0 && liste.some((y) => y.voix === x.voix && y.bonus < x.bonus),
  })).filter((x) => x.place <= 3).sort((a, b) => a.place - b.place);
}

function fondCarte(div, options = {}) {
  const carte = L.map(div, { scrollWheelZoom: false, ...options });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(carte);
  carte.on("click", () => carte.scrollWheelZoom.enable());
  return carte;
}

function tracerVoyage(carte, v, style = {}) {
  const lignes = v.etapes.map((e) => e.geom).concat([v.retour.geom]);
  return L.polyline(lignes, { color: v.couleur, weight: 5, opacity: 0.85, ...style }).addTo(carte);
}

// Visionneuse de photos (plein écran, flèches du clavier)
function galerie(photos, cle) {
  if (!photos || !photos.length) return "";
  return `<div class="galerie">${photos.map((p, i) => `<button data-galerie="${cle}" data-i="${i}" title="${esc(p.nom)}"><img loading="lazy" src="${esc(p.petit)}" alt="${esc(p.nom)}"></button>`).join("")}</div>`;
}
function activerVisionneuse(albums) {
  const v = document.createElement("div");
  v.id = "visionneuse";
  v.innerHTML = `<button class="fermer" title="Fermer (Échap)">✕</button><button class="fleche prec" title="Précédente">‹</button><img alt=""><div class="legende-photo"></div><button class="fleche suiv" title="Suivante">›</button>`;
  document.body.appendChild(v);
  let album = [], i = 0;
  const montrer = () => {
    const p = album[i];
    v.querySelector("img").src = p.grand;
    v.querySelector(".legende-photo").innerHTML = `${esc(p.etape || "")}${p.etape ? " · " : ""}${esc(p.nom)}<br>
      <small>Photo : ${esc(p.auteur)} · ${esc(p.licence)} · <a href="${esc(p.page)}" target="_blank" rel="noopener">${esc(p.source || "Wikimedia Commons")}</a> · ${i + 1}/${album.length}</small>`;
  };
  const fermer = () => v.classList.remove("ouvert");
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-galerie]");
    if (!b) return;
    album = albums[b.dataset.galerie];
    i = +b.dataset.i;
    montrer();
    v.classList.add("ouvert");
  });
  v.querySelector(".prec").onclick = () => { i = (i - 1 + album.length) % album.length; montrer(); };
  v.querySelector(".suiv").onclick = () => { i = (i + 1) % album.length; montrer(); };
  v.querySelector(".fermer").onclick = fermer;
  v.addEventListener("click", (ev) => { if (ev.target === v) fermer(); });
  document.addEventListener("keydown", (ev) => {
    if (!v.classList.contains("ouvert")) return;
    if (ev.key === "Escape") fermer();
    if (ev.key === "ArrowLeft") v.querySelector(".prec").click();
    if (ev.key === "ArrowRight") v.querySelector(".suiv").click();
  });
}
