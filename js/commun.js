// Fonctions partagées par les trois pages.
const V = window.VACANCES;
const BUDGET_MAX = 2500;
const DRAPEAUX = { FR: "🇫🇷", CH: "🇨🇭", IT: "🇮🇹", ES: "🇪🇸", GB: "🇬🇧", NL: "🇳🇱", BE: "🇧🇪", DE: "🇩🇪", DK: "🇩🇰", SK: "🇸🇰", CZ: "🇨🇿" };
const VOTANTS = [
  { id: "grand", nom: "Valentin", coeff: 1 },
  { id: "petit", nom: "Héloïse", coeff: 1 },
  { id: "parent", nom: "Yoann", coeff: 1 },
  { id: "marie", nom: "Marie", coeff: 0.2 },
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

async function chargerVotesEnLigne() {
  if (!EN_LIGNE) return lireVotes();
  const r = await fetch(URL_BIN + "/latest", { headers: { "X-Access-Key": VOTES_EN_LIGNE.cle, "X-Bin-Meta": "false" }, cache: "no-store" });
  if (!r.ok) throw new Error("jsonbin " + r.status);
  const votes = await r.json();
  ecrireVotes(votes || {});
  return votes || {};
}
async function envoyerVotesEnLigne(votes) {
  if (!EN_LIGNE) return;
  const r = await fetch(URL_BIN, { method: "PUT", headers: { "Content-Type": "application/json", "X-Access-Key": VOTES_EN_LIGNE.cle }, body: JSON.stringify({ ...votes, maj: new Date().toISOString() }) }); // jamais vide : jsonbin refuse un bin vide
  if (!r.ok) throw new Error("jsonbin " + r.status);
}
// Change un seul vote en repartant de la dernière version en ligne (pour ne pas écraser les votes des autres)
async function changerVote(id, qui, n) {
  let votes = lireVotes();
  try { votes = await chargerVotesEnLigne(); } catch (e) { console.warn(e); }
  votes[id] = votes[id] || {};
  votes[id][qui] = n;
  ecrireVotes(votes);
  await envoyerVotesEnLigne(votes);
  return votes;
}
function scoreVoyage(id, votes = lireVotes()) {
  const s = VOTANTS.reduce((s, p) => s + ((votes[id] || {})[p.id] || 0) * p.coeff, 0);
  return Math.round(s * 10) / 10; // ex. 12,6 avec le coefficient 0,2
}
// Moyenne et médiane des cœurs : seulement ceux qui ont voté, avec le coefficient de chacun (null si personne)
function votesExprimes(id, votes) {
  return VOTANTS.map((p) => ({ n: (votes[id] || {})[p.id] || 0, c: p.coeff })).filter((x) => x.n > 0);
}
function moyenneVoyage(id, votes = lireVotes()) {
  const x = votesExprimes(id, votes);
  if (!x.length) return null;
  return Math.round(x.reduce((s, v) => s + v.n * v.c, 0) / x.reduce((s, v) => s + v.c, 0) * 10) / 10;
}
function medianeVoyage(id, votes = lireVotes()) {
  const x = votesExprimes(id, votes).sort((a, b) => a.n - b.n);
  if (!x.length) return null;
  const moitie = x.reduce((s, v) => s + v.c, 0) / 2;
  let cumul = 0;
  for (let i = 0; i < x.length; i++) {
    cumul += x[i].c;
    if (Math.abs(cumul - moitie) < 1e-9) return (x[i].n + x[i + 1].n) / 2; // pile au milieu : entre les deux
    if (cumul > moitie) return x[i].n;
  }
}
function scoreTxt(n) { return n.toLocaleString("fr-FR");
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
