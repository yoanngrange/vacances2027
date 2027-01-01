document.getElementById("barre").innerHTML = barre("comparatif");
document.getElementById("pied").innerHTML = pied();

const VS = V.voyages;

// Chaque ligne : libellé, fonction d'affichage, et éventuellement une valeur à comparer (sens : "min" ou "max" = meilleur)
const LIGNES = [
  { section: "La route" },
  { nom: "Pays", html: (v) => v.pays.join(", ") },
  { nom: "Kilomètres au total", html: (v) => km(v.stats.km), val: (v) => v.stats.km, sens: "min" },
  { nom: "Heures de route", html: (v) => `${v.stats.heures} h`, val: (v) => v.stats.heures, sens: "min" },
  { nom: "Premier jour", html: (v) => km(v.stats.km_max_premier), val: (v) => v.stats.km_max_premier, sens: "min" },
  { nom: "Jours de grand trajet (+ de 500 km)", html: (v) => {
      const n = [...v.etapes.map((e) => e.km), v.retour.km].filter((k) => k > 500).length;
      return `${n} jour${n > 1 ? "s" : ""}`;
    }, val: (v) => [...v.etapes.map((e) => e.km), v.retour.km].filter((k) => k > 500).length, sens: "min" },
  { nom: "Étapes de plus de 150 km (hors grands trajets)", html: (v) => v.stats.depassements.length
      ? `<ul>${v.stats.depassements.map((d) => `<li>${esc(d.etape)} : ${km(d.km)}</li>`).join("")}</ul>` : "Aucune 👍",
    val: (v) => v.stats.depassements.reduce((s, d) => s + d.km - 150, 0), sens: "min" },
  { section: "Les campings" },
  { nom: "Nombre d'étapes", html: (v) => v.stats.nb_etapes },
  { nom: "Altitude moyenne", html: (v) => `${v.stats.alt_moy.toLocaleString("fr-FR")} m`, val: (v) => v.stats.alt_moy, sens: "max" },
  { nom: "Le plus haut", html: (v) => `${v.stats.alt_max.toLocaleString("fr-FR")} m`, val: (v) => v.stats.alt_max, sens: "max" },
  { nom: "Chaleur", html: (v) => `<span class="thermo">${thermo(v.chaleur)}</span><br>${chaleurMot(v.chaleur)}`, val: (v) => v.chaleur, sens: "min" },
  { nom: "Prix moyen d'une nuit", html: (v) => euros(v.stats.nuit_moy), val: (v) => v.stats.nuit_moy, sens: "min" },
  { nom: "Prix estimés (à confirmer)", html: (v) => `${v.stats.nb_estimes} sur ${v.stats.nb_etapes}`, val: (v) => v.stats.nb_estimes / v.stats.nb_etapes, sens: "min" },
  { section: "L'argent" },
  { nom: "Campings", html: (v) => euros(v.stats.campings), val: (v) => v.stats.campings, sens: "min" },
  { nom: "Carburant", html: (v) => euros(v.budget.find((b) => b.poste === "Carburant").montant), val: (v) => v.budget.find((b) => b.poste === "Carburant").montant, sens: "min" },
  { nom: "Péages, vignettes, traversée", html: (v) => euros(v.budget.filter((b) => /Péages|Traversée/.test(b.poste)).reduce((s, b) => s + b.montant, 0)),
    val: (v) => v.budget.filter((b) => /Péages|Traversée/.test(b.poste)).reduce((s, b) => s + b.montant, 0), sens: "min" },
  { nom: "Budget total", html: (v) => `<span class="score">${euros(v.total)}</span><br>${verdictBudget(v.total)}`, val: (v) => v.total, sens: "min" },
  { section: "Pratique" },
  { nom: "Papiers", html: (v) => esc(v.infos.papiers) },
  { nom: "Langue", html: (v) => esc(v.mots.langue) },
  { section: "Pour choisir" },
  { nom: "👍 Génial", html: (v) => `<ul>${v.plus.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` },
  { nom: "👎 Moins bien", html: (v) => `<ul>${v.moins.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` },
  { section: "Les votes" },
  { nom: "Vos cœurs", html: (v) => `<div class="votes" data-id="${v.id}">${VOTANTS.map((p) => `
      <div class="vote" data-qui="${p.id}"><span class="qui">${p.nom}</span>${[1, 2, 3, 4, 5].map((n) => `<button data-n="${n}" title="${n} cœur${n > 1 ? "s" : ""}">❤️</button>`).join("")}</div>`).join("")}</div>` },
  { nom: "Total des cœurs", html: (v) => `<span class="score" data-score="${v.id}">0</span>`, id: "scores" },
  { nom: "Moyenne", html: (v) => `<span class="score" data-moyenne="${v.id}">–</span>` },
  { nom: "Médiane", html: (v) => `<span class="score" data-mediane="${v.id}">–</span>` },
];

function dessiner() {
  const tete = `<thead><tr><th class="critere" style="background:var(--encre)"></th>${VS.map((v) => `
    <th style="background:${v.couleur}"><a href="voyage.html?id=${v.id}"><span class="gros">${v.emoji}</span>${esc(v.nom)}</a></th>`).join("")}</tr></thead>`;
  const corps = LIGNES.map((l) => {
    if (l.section) return `<tr class="section"><th colspan="${VS.length + 1}">${l.section}</th></tr>`;
    let meilleur, pire;
    if (l.val) {
      const vals = VS.map(l.val);
      const lo = Math.min(...vals), hi = Math.max(...vals);
      if (lo !== hi) {
        meilleur = l.sens === "min" ? lo : hi;
        pire = l.sens === "min" ? hi : lo;
      }
    }
    return `<tr><th class="critere">${l.nom}</th>${VS.map((v) => {
      const x = l.val ? l.val(v) : null;
      const cls = x === meilleur && meilleur !== undefined ? "meilleur" : x === pire && pire !== undefined ? "pire" : "";
      return `<td class="${cls}">${l.html(v)}</td>`;
    }).join("")}</tr>`;
  }).join("");
  document.getElementById("tableau").innerHTML = tete + `<tbody>${corps}</tbody>`;
}

function majVotes() {
  const votes = lireVotes();
  document.querySelectorAll(".votes").forEach((bloc) => {
    const id = bloc.dataset.id;
    bloc.querySelectorAll(".vote").forEach((ligne) => {
      const n = (votes[id] || {})[ligne.dataset.qui] || 0;
      ligne.querySelectorAll("button").forEach((b) => b.classList.toggle("on", +b.dataset.n <= n));
    });
  });
  const scores = VS.map((v) => scoreVoyage(v.id, votes));
  const max = Math.max(...scores);
  VS.forEach((v, i) => {
    const el = document.querySelector(`[data-score="${v.id}"]`);
    el.textContent = scoreTxt(scores[i]) + (max > 0 && scores[i] === max ? " 🏆" : "");
    el.parentElement.className = max > 0 && scores[i] === max ? "meilleur" : "";
  });
  for (const [attr, calcul] of [["moyenne", moyenneVoyage], ["mediane", medianeVoyage]]) {
    const vals = VS.map((v) => calcul(v.id, votes));
    const haut = Math.max(...vals); // null compte pour 0
    VS.forEach((v, i) => {
      const el = document.querySelector(`[data-${attr}="${v.id}"]`);
      el.textContent = vals[i] === null ? "–" : scoreTxt(vals[i]);
      el.parentElement.className = haut > 0 && vals[i] === haut ? "meilleur" : "";
    });
  }
}

// message affiché sous le tableau uniquement en cas de problème (vide sinon)
function erreurVotes(txt) {
  const el = document.getElementById("etat-votes");
  el.textContent = txt; el.style.color = "var(--rouge, #c92a2a)";
}

dessiner();
majVotes();
if (EN_LIGNE) {
  chargerVotesEnLigne().then(majVotes)
    .catch(() => erreurVotes("Impossible de charger les votes en ligne (votes de ce navigateur affichés)."));
  // rafraîchir quand on revient sur l'onglet
  document.addEventListener("visibilitychange", () => { if (!document.hidden) chargerVotesEnLigne().then(majVotes).catch(() => {}); });
}
document.getElementById("tableau").addEventListener("click", async (ev) => {
  const b = ev.target.closest(".vote button");
  if (!b) return;
  const id = b.closest(".votes").dataset.id;
  const qui = b.closest(".vote").dataset.qui;
  const n = +b.dataset.n;
  const avant = (lireVotes()[id] || {})[qui] || 0;
  const nouveau = avant === n ? 0 : n; // recliquer sur le même cœur l'enlève
  const local = lireVotes(); local[id] = local[id] || {}; local[id][qui] = nouveau;
  ecrireVotes(local); majVotes(); // affichage immédiat
  if (!EN_LIGNE) return;
  try { await changerVote(id, qui, nouveau); majVotes(); erreurVotes(""); }
  catch { erreurVotes("Vote non enregistré en ligne (pas de connexion ?). Réessaie."); }
});
