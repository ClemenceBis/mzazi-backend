import {
  SYMPTOME_MOTS_CLES,
  contientExpression,
  normaliserPourRecherche,
} from "./motsCles.js";
import { getEmbedding, normaliserTexte, similariteCosinus } from "./embeddings.js";
import { getIndex, rechargerIndex } from "./documentsStore.js";

export { getEmbedding, rechargerIndex };
export { PARAMETRES_CHUNKING } from "./documentsStore.js";

export function contientMotsClesSymptome(question) {
  const texte = normaliserPourRecherche(question);
  // Un saignement de nez est bénin et ne doit pas déclencher l'alerte
  // réservée aux saignements gynécologiques.
  if (/saigne\w*\s+(de\s+)?(du\s+)?nez|nez\s+qui\s+saigne/.test(texte)) return false;
  return SYMPTOME_MOTS_CLES.some((mot) => contientExpression(texte, mot));
}

// Sélectionne les segments les plus proches de la question parmi les documents
// actifs stockés en base et déjà vectorisés.
export async function rechercherSegments(question, limite = 5) {
  const vecteurQuestion = await getEmbedding(question);
  const segments = await getIndex();

  return segments
    .map((segment) => ({
      id: segment.id,
      documentId: segment.documentId,
      titre: segment.titre,
      source: segment.source,
      texte: segment.texte,
      score: similariteCosinus(vecteurQuestion, segment.vecteur),
    }))
    .filter((segment) => segment.score > 0.05)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, limite));
}
