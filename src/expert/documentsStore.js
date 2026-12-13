// Stockage des documents de regles du systeme expert.
// Chaque document contient des regles au format JSON (SI/ALORS) validees,
// qui sont fusionnees avec la base statique au chargement du moteur.

import { prisma } from "../db.js";

const NIVEAUX = new Set(["ROUGE", "ORANGE", "VERT", "NON_EVALUE"]);
const CHAMPS_SYMPTOME = new Set([
  "pertesSang",
  "cephaleesSeveres",
  "troublesVisuels",
  "oedemesBrutaux",
  "pertesEau",
  "douleursAbdominales",
  "mouvementsFoetauxDiminues",
  "fievre",
  "dyspnee",
  "contractions",
]);

function erreurValidation(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function normaliserCondition(condition, indexRegle, indexCondition) {
  if (!condition || typeof condition !== "object" || Array.isArray(condition)) {
    throw erreurValidation(
      `Règle ${indexRegle + 1}, condition ${indexCondition + 1} : objet attendu avec "champ" et "egaleA".`,
    );
  }
  const champ = String(condition.champ ?? "").trim();
  if (!CHAMPS_SYMPTOME.has(champ)) {
    throw erreurValidation(
      `Règle ${indexRegle + 1}, condition ${indexCondition + 1} : champ inconnu "${champ}". Champs autorisés : ${[...CHAMPS_SYMPTOME].join(", ")}.`,
    );
  }
  if (typeof condition.egaleA !== "boolean") {
    throw erreurValidation(
      `Règle ${indexRegle + 1}, condition ${indexCondition + 1} : "egaleA" doit être un booléen (true ou false).`,
    );
  }
  const normalisee = { champ, egaleA: condition.egaleA };
  if (condition.negation !== undefined) {
    if (typeof condition.negation !== "boolean") {
      throw erreurValidation(
        `Règle ${indexRegle + 1}, condition ${indexCondition + 1} : "negation" doit être un booléen.`,
      );
    }
    normalisee.negation = condition.negation;
  }
  return normalisee;
}

export function validerReglesExpert(contenu) {
  let valeur = contenu;
  if (typeof valeur === "string") {
    try {
      valeur = JSON.parse(valeur);
    } catch {
      throw erreurValidation("Le contenu doit être un JSON valide (tableau de règles).");
    }
  }

  if (!Array.isArray(valeur)) {
    throw erreurValidation("Le contenu doit être un tableau JSON de règles.");
  }
  if (valeur.length === 0) {
    throw erreurValidation("Le document doit contenir au moins une règle.");
  }

  const ids = new Set();
  return valeur.map((regle, i) => {
    if (!regle || typeof regle !== "object" || Array.isArray(regle)) {
      throw erreurValidation(`Règle ${i + 1} : un objet est attendu.`);
    }

    const id = String(regle.id ?? "").trim();
    if (!id) throw erreurValidation(`Règle ${i + 1} : "id" requis.`);
    if (ids.has(id)) throw erreurValidation(`Règle ${i + 1} : l'identifiant "${id}" est dupliqué dans ce document.`);
    ids.add(id);

    const niveau = String(regle.niveau ?? "").trim().toUpperCase();
    if (!NIVEAUX.has(niveau)) {
      throw erreurValidation(
        `Règle ${i + 1} ("${id}") : niveau invalide "${regle.niveau}". Valeurs autorisées : ${[...NIVEAUX].join(", ")}.`,
      );
    }

    const explication = String(regle.explication ?? "").trim();
    if (!explication) throw erreurValidation(`Règle ${i + 1} ("${id}") : "explication" requise.`);

    if (!Array.isArray(regle.conditions) || regle.conditions.length === 0) {
      throw erreurValidation(`Règle ${i + 1} ("${id}") : "conditions" doit être un tableau non vide.`);
    }
    const conditions = regle.conditions.map((c, j) => normaliserCondition(c, i, j));

    return { id, niveau, conditions, explication };
  });
}

function synthese(document) {
  const regles = Array.isArray(document.regles) ? document.regles : [];
  const repartition = regles.reduce(
    (acc, regle) => ({ ...acc, [regle.niveau]: (acc[regle.niveau] ?? 0) + 1 }),
    {},
  );
  return {
    id: document.id,
    titre: document.titre,
    source: document.source,
    actif: document.actif,
    version: document.version,
    nombreRegles: regles.length,
    repartition,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };
}

export async function listerDocumentsExpert() {
  const documents = await prisma.documentExpert.findMany({ orderBy: { titre: "asc" } });
  return documents.map(synthese);
}

export async function lireDocumentExpert(id) {
  const document = await prisma.documentExpert.findUnique({ where: { id } });
  if (!document) return null;
  return { ...synthese(document), contenu: document.contenu, regles: document.regles };
}

export async function enregistrerDocumentExpert({ id, titre, source, contenu, actif }) {
  const titrePropre = String(titre ?? "").trim();
  const sourcePropre = String(source ?? "").trim();
  const contenuPropre = String(contenu ?? "").trim();
  const existant = id ? await prisma.documentExpert.findUnique({ where: { id } }) : null;
  const contenuFinal = contenuPropre || existant?.contenu || "";

  if (!titrePropre) throw erreurValidation("Le titre est requis.");
  if (!contenuFinal) throw erreurValidation("Le contenu JSON des règles est requis.");

  const regles = validerReglesExpert(contenuFinal);

  const donnees = {
    titre: titrePropre,
    source: sourcePropre || "Document administrateur",
    contenu: typeof contenuFinal === "string" ? contenuFinal : JSON.stringify(contenuFinal, null, 2),
    regles,
    actif: actif === undefined ? (existant?.actif ?? true) : Boolean(actif),
    version: { increment: 1 },
  };

  const document = existant
    ? await prisma.documentExpert.update({ where: { id }, data: donnees })
    : await prisma.documentExpert.create({ data: { ...donnees, version: 1 } });

  return synthese(document);
}

export async function basculerDocumentExpert(id) {
  const document = await prisma.documentExpert.findUnique({ where: { id } });
  if (!document) return null;
  const misAJour = await prisma.documentExpert.update({
    where: { id },
    data: { actif: !document.actif },
  });
  return synthese(misAJour);
}

export async function supprimerDocumentExpert(id) {
  await prisma.documentExpert.delete({ where: { id } });
}

// Utilise par le moteur d'inference au demarrage / rechargement.
export async function chargerReglesActives() {
  const documents = await prisma.documentExpert.findMany({
    where: { actif: true },
    orderBy: { createdAt: "asc" },
  });
  const regles = [];
  for (const document of documents) {
    if (Array.isArray(document.regles)) regles.push(...document.regles);
  }
  return regles;
}
