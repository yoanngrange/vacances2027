// Fonctions partagées par les trois pages.
const V = window.VACANCES;
const BUDGET_MAX = 2500;
const DRAPEAUX = { FR: "🇫🇷", CH: "🇨🇭", IT: "🇮🇹", ES: "🇪🇸", GB: "🇬🇧", NL: "🇳🇱", BE: "🇧🇪", DE: "🇩🇪", DK: "🇩🇰", SK: "🇸🇰", CZ: "🇨🇿" };
const VOTANTS = [
  { id: "grand", nom: "13 ans" },
  { id: "petit", nom: "9 ans" },
  { id: "parent", nom: "Parent" },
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
  return `<div class="pied">Du ${"dimanche 8"} au dimanche 29 août 2027, 21 nuits, au départ de Nantes. Distances et durées calculées avec OSRM (sans pauses ni bouchons), cartes © OpenStreetMap.
  Prix trouvés en ligne fin 2026 : ceux marqués <span class="estime">estimé</span> sont à confirmer. Données générées le ${esc(V.genere)}.</div>`;
}

// Votes (gardés dans ce navigateur)
function lireVotes() {
  try { return JSON.parse(localStorage.getItem("vacances2027-votes") || "{}"); } catch { return {}; }
}
function ecrireVotes(v) { localStorage.setItem("vacances2027-votes", JSON.stringify(v)); }
function scoreVoyage(id, votes = lireVotes()) {
  return VOTANTS.reduce((s, p) => s + ((votes[id] || {})[p.id] || 0), 0);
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
