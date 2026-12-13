import { createRequire } from "module";
import { chargerReglesActives } from "./documentsStore.js";

const require = createRequire(import.meta.url);
const REGLES_STATIQUES = require("./baseConnaissance.json");

const PRIORITE = { ROUGE: 3, ORANGE: 2, VERT: 1, NON_EVALUE: 0 };

// Conseil d'orientation affiche a la patiente apres l'evaluation.
// Il ne depend pas de l'existence d'un medecin lie : les signes ROUGE imposent
// une prise en charge hospitaliere immediate, meme sans medecin referent.
export const CONSEILS_ORIENTATION = {
  ROUGE:
    "Rendez-vous immédiatement aux urgences obstétricales de l'hôpital le plus proche, ou appelez les secours. N'attendez pas.",
  ORANGE:
    "Contactez votre médecin ou la maternité dans la journée. En cas d'aggravation ou de doute, rendez-vous à l'hôpital.",
  VERT:
    "Aucun signe de danger immédiat n'a été détecté. Surveillez l'évolution et parlez-en à votre médecin lors de la prochaine consultation.",
  NON_EVALUE:
    "En cas de doute ou de signe inhabituel, rendez-vous à l'hôpital le plus proche.",
};

// Regles actives = base statique (Merck) + documents ajoutes par l'admin.
// Les regles admin avec le meme id remplacent la regle statique correspondante,
// ce qui permet de corriger ou affiner une regle existante.
let reglesActives = [...REGLES_STATIQUES];
let dernierChargement = null;

function fusionnerRegles(reglesAdmin) {
  const parId = new Map(REGLES_STATIQUES.map((regle) => [regle.id, regle]));
  for (const regle of reglesAdmin) {
    if (regle?.id) parId.set(regle.id, regle);
  }
  return [...parId.values()];
}

export async function rechargerReglesExpert(prismaOptionnel) {
  try {
    const reglesAdmin = await chargerReglesActives(prismaOptionnel);
    reglesActives = fusionnerRegles(reglesAdmin);
    dernierChargement = new Date();
  } catch (err) {
    // Au demarrage, si la base n'est pas encore migree, on conserve les regles statiques.
    console.warn(`[expert] Chargement des règles admin impossible, repli sur la base statique : ${err.message}`);
    reglesActives = [...REGLES_STATIQUES];
  }
  return reglesActives;
}

// Donnees de reference du systeme expert, telles qu'utilisees par le moteur.
export function lireReglesExpert() {
  const repartition = reglesActives.reduce(
    (acc, regle) => ({ ...acc, [regle.niveau]: (acc[regle.niveau] ?? 0) + 1 }),
    {},
  );

  return {
    source: "docs/base_connaissance_regles_Merck.md",
    format: "JSON",
    nombreRegles: reglesActives.length,
    repartition,
    dernierChargement,
    regles: reglesActives,
  };
}

function regleDeclenchee(regle, symptomes) {
  return regle.conditions.every((condition) => {
    const valeur = Boolean(symptomes[condition.champ]);
    return condition.negation ? valeur !== condition.egaleA : valeur === condition.egaleA;
  });
}

// Chaînage avant : on applique toutes les règles dont les prémisses sont vraies,
// puis on conserve le niveau le plus élevé et les explications correspondantes.
export function evaluerSymptomes(symptomes = {}) {
  const declenchees = reglesActives.filter((regle) => regleDeclenchee(regle, symptomes));
  const niveau = declenchees.reduce(
    (max, regle) => (PRIORITE[regle.niveau] > PRIORITE[max] ? regle.niveau : max),
    "VERT",
  );

  // Le niveau ROUGE est prioritaire : les explications ORANGE ne sont pas affichées
  // lorsqu'un signe grave a déjà été détecté.
  const explications = declenchees
    .filter((regle) => regle.niveau === niveau || PRIORITE[regle.niveau] > PRIORITE[niveau])
    .map((regle) => ({
      id: regle.id,
      niveau: regle.niveau,
      texte: regle.explication,
    }));

  const detail =
    explications.length > 0
      ? explications.map((explication) => explication.texte).join(" ; ")
      : "Aucun signe de danger signalé.";

  const conseil = CONSEILS_ORIENTATION[niveau] ?? CONSEILS_ORIENTATION.NON_EVALUE;

  return { niveau, detail, conseil, explications };
}
