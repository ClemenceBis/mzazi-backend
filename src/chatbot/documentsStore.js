// Stockage centralisé de la base documentaire du chatbot.
// Les segments et leurs vecteurs sont persistés dans la table DocumentChatbot
// (champ JSON `chunks`) afin que l'administrateur puisse les gérer depuis la
// plateforme web sans toucher à l'application mobile.

import { prisma } from "../db.js";
import { extraireChunks, PARAMETRES_CHUNKING } from "./chunking.js";
import { getEmbedding, modeleEmbeddingActif } from "./embeddings.js";

let index = null;

function chunksDuDocument(document) {
  const valeur = document.chunks;
  if (Array.isArray(valeur)) return valeur;
  if (valeur && typeof valeur === "object" && Array.isArray(valeur.segments)) return valeur.segments;
  return [];
}

function vecteurUtilisable(chunk, mode) {
  return (
    Array.isArray(chunk?.vecteur) &&
    chunk.vecteur.length > 0 &&
    chunk.modele === mode.nom &&
    (!mode.dimensions || chunk.vecteur.length === mode.dimensions)
  );
}

/** Construit l'index en mémoire à partir des documents actifs de la base. */
export async function construireIndex() {
  const mode = await modeleEmbeddingActif();
  const documents = await prisma.documentChatbot.findMany({
    where: { actif: true },
    orderBy: { titre: "asc" },
  });

  const segments = [];
  for (const document of documents) {
    const chunks = chunksDuDocument(document);
    for (const chunk of chunks) {
      const texte = String(chunk?.texte ?? "");
      if (!texte) continue;
      segments.push({
        id: `${document.id}-${chunk.index ?? segments.length}`,
        documentId: document.id,
        titre: document.titre,
        source: document.source,
        texte,
        vecteur: vecteurUtilisable(chunk, mode)
          ? chunk.vecteur
          : await getEmbedding(`${document.titre}. ${texte}`),
      });
    }
  }

  return segments;
}

export async function getIndex() {
  if (!index) index = await construireIndex();
  return index;
}

/** À appeler après toute modification des documents (admin / script). */
export function invaliderIndex() {
  index = null;
}

export async function rechargerIndex() {
  invaliderIndex();
  return getIndex();
}

function synthese(document) {
  const chunks = chunksDuDocument(document);
  const modeles = [...new Set(chunks.map((chunk) => chunk.modele).filter(Boolean))];
  return {
    id: document.id,
    titre: document.titre,
    source: document.source,
    actif: document.actif,
    version: document.version,
    nombreChunks: chunks.length,
    modeles,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };
}

export async function listerDocuments() {
  const documents = await prisma.documentChatbot.findMany({ orderBy: { titre: "asc" } });
  return documents.map(synthese);
}

/**
 * Découpe, vectorise et enregistre un document.
 * `id` absent => création ; `id` présent => mise à jour et incrément de version.
 */
export async function enregistrerDocument({ id, titre, source, contenu, actif }) {
  const titrePropre = String(titre ?? "").trim();
  const sourcePropre = String(source ?? "").trim();
  const contenuPropre = String(contenu ?? "").trim();
  const existant = id ? await prisma.documentChatbot.findUnique({ where: { id } }) : null;
  const contenuFinal = contenuPropre || existant?.contenu || "";

  if (!titrePropre || !sourcePropre || !contenuFinal) {
    throw new Error("Le titre, la source et le contenu sont requis");
  }

  const mode = await modeleEmbeddingActif();
  const chunksExistants = existant ? chunksDuDocument(existant) : [];
  const nouveauContenu = !existant || Boolean(contenuPropre);
  const titreModifie = Boolean(existant && existant.titre !== titrePropre);

  let chunks = [];
  if (!nouveauContenu && !titreModifie && chunksExistants.length > 0) {
    // Mise à jour uniquement de la source ou du statut : les vecteurs restent valides.
    chunks = chunksExistants;
  } else if (!nouveauContenu && chunksExistants.length > 0) {
    // Le titre change : les vecteurs sont recalculés sur les mêmes segments.
    for (const chunk of chunksExistants) {
      chunks.push({
        ...chunk,
        modele: mode.nom,
        dimensions: mode.dimensions ?? null,
        vecteur: await getEmbedding(`${titrePropre}. ${chunk.texte}`),
      });
    }
  } else {
    for (const chunk of extraireChunks(contenuFinal)) {
      chunks.push({
        index: chunk.index,
        texte: chunk.texte,
        longueur: chunk.texte.length,
        modele: mode.nom,
        dimensions: mode.dimensions ?? null,
        vecteur: await getEmbedding(`${titrePropre}. ${chunk.texte}`),
      });
    }
  }

  if (chunks.length === 0) throw new Error("Le contenu ne produit aucun segment");

  const donnees = {
    titre: titrePropre,
    source: sourcePropre,
    contenu: contenuFinal,
    chunks,
    actif: actif === undefined ? (existant?.actif ?? true) : Boolean(actif),
    version: { increment: 1 },
  };

  const document = existant
    ? await prisma.documentChatbot.update({ where: { id }, data: donnees })
    : await prisma.documentChatbot.create({ data: { ...donnees, version: 1 } });

  invaliderIndex();
  return synthese(document);
}

/** Recalcule les vecteurs d'un document déjà stocké, sans changer son texte. */
export async function vectoriserDocument(id) {
  const document = await prisma.documentChatbot.findUnique({ where: { id } });
  if (!document) return null;

  const mode = await modeleEmbeddingActif();
  const chunks = chunksDuDocument(document).map((chunk) => ({
    ...chunk,
    modele: mode.nom,
    dimensions: mode.dimensions ?? null,
    vecteur: null,
  }));

  for (const chunk of chunks) {
    chunk.vecteur = await getEmbedding(`${document.titre}. ${chunk.texte}`);
  }

  const misAJour = await prisma.documentChatbot.update({
    where: { id },
    data: { chunks, version: { increment: 1 } },
  });

  invaliderIndex();
  return synthese(misAJour);
}

export async function supprimerDocument(id) {
  await prisma.documentChatbot.delete({ where: { id } });
  invaliderIndex();
}

export async function basculerDocument(id) {
  const document = await prisma.documentChatbot.findUnique({ where: { id } });
  if (!document) return null;
  const misAJour = await prisma.documentChatbot.update({
    where: { id },
    data: { actif: !document.actif },
  });
  invaliderIndex();
  return synthese(misAJour);
}

export { PARAMETRES_CHUNKING };
