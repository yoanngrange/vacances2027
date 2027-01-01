document.getElementById("barre").innerHTML = barre("comparatif");
document.getElementById("pied").innerHTML = pied();

const VS = EN_LICE;
const MEDAILLES = { 1: "🥇", 2: "🥈", 3: "🥉" };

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
  { section: `Le 2e tour : ${NB_CHOIX} voyages maximum chacun` },
  { nom: "Voix au 1er tour", html: (v) => `<span data-avant="${v.id}"></span>` },
  ...VOTANTS.map((p) => ({
    nom: `${p.nom} <span class="compte" data-compte="${p.id}"></span>${p.departage ? "<small>départage les égalités</small>" : ""}`,
    html: (v) => `<button class="choix" data-qui="${p.id}" data-id="${v.id}" aria-label="${p.nom} choisit ${esc(v.nom)}">❤️</button>`,
  })),
  { nom: "Voix", html: (v) => `<span class="score" data-voix="${v.id}">0</span>` },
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
  VOTANTS.forEach((p) => {
    const choix = choixDe(p.id, votes), plein = choix.length >= NB_CHOIX;
    document.querySelector(`[data-compte="${p.id}"]`).textContent = `${choix.length}/${NB_CHOIX}`;
    document.querySelectorAll(`.choix[data-qui="${p.id}"]`).forEach((b) => {
      const on = choix.includes(b.dataset.id);
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on);
      b.disabled = plein && !on;
      b.title = on ? "Cliquer pour retirer" : plein ? `Déjà ${NB_CHOIX} voyages : en retirer un d'abord` : "Cliquer pour choisir";
    });
  });
  const gagnants = podium(votes);
  VS.forEach((v) => {
    document.querySelector(`[data-avant="${v.id}"]`).textContent = voixVoyage(v.id, votes, TOUR_PRECEDENT);
    const el = document.querySelector(`[data-voix="${v.id}"]`);
    const g = gagnants.find((x) => x.v.id === v.id);
    el.textContent = voixVoyage(v.id, votes) + (g ? " " + MEDAILLES[g.place] : "");
    el.parentElement.className = g && g.place === 1 ? "meilleur" : "";
  });
  // Une marche par voyage, même hauteur et même médaille en cas d'égalité ; le premier est au milieu.
  const rang = [gagnants[1], gagnants[0], gagnants[2]];
  // Résultat définitif quand les trois ont voté et qu'un seul voyage est en tête
  const absents = VOTANTS.filter((p) => !choixDe(p.id, votes).length);
  const tousVotes = absents.every((p) => p.departage);
  const premiers = gagnants.filter((x) => x.place === 1);
  const final = tousVotes && premiers.length === 1;
  const info = final ? "" : absents.length && tousVotes ? "Égalité : c'est à Marie de départager !"
    : tousVotes ? "Toujours à égalité : Marie peut changer ses choix pour départager." : `Pas encore voté : ${absents.map((p) => p.nom).join(", ")}.`;
  document.getElementById("podium").innerHTML = `<h2>${final ? `On part ici : ${esc(premiers[0].v.nom)} ! 🏆` : "Le résultat provisoire"}</h2>
    ${gagnants.length ? `<div class="marches">${rang.map((x) => !x ? "<div></div>" : `<div class="marche m${x.place}">
      <a href="voyage.html?id=${x.v.id}" style="background:${x.v.couleur}">
        <span class="gros">${x.v.emoji}</span><b>${esc(x.v.nom)}</b><span>${x.voix} voix${x.departage ? " · départagé par Marie" : ""}</span></a>
      <div class="socle">${MEDAILLES[x.place]}</div></div>`).join("")}</div>` : "<p>Il apparaîtra dès le premier vote.</p>"}
    ${info ? `<p class="manque">${info}</p>` : ""}`;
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
  const b = ev.target.closest(".choix");
  if (!b || b.disabled) return;
  const { qui, id } = b.dataset;
  const avant = choixDe(qui);
  const liste = avant.includes(id) ? avant.filter((x) => x !== id) : [...avant, id]; // recliquer enlève le choix
  if (liste.length > NB_CHOIX) return;
  ecrireVotes(fixerChoix(lireVotes(), qui, liste)); majVotes(); // affichage immédiat
  if (!EN_LIGNE) return;
  try { await enregistrerChoix(qui, liste, avant); erreurVotes(""); }
  catch { erreurVotes("Choix non enregistré en ligne (pas de connexion ?). Réessaie."); }
  majVotes();
});
