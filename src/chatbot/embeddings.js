// Vectorisation des segments de la base documentaire.
// Le modèle all-MiniLM-L6-v2 est privilégié ; un vecteur lexical déterministe
// assure le repli hors ligne afin que le chatbot reste opérationnel.

const MODELES = [
  process.env.CHATBOT_EMBEDDING_MODEL,
  "Xenova/all-MiniLM-L6-v2",
  "onnx-community/all-MiniLM-L6-v2-ONNX",
].filter(Boolean);

const DIMENSION_FALLBACK = 128;

let extracteur = null;
let nomModeleActif = null;
let tentativeEffectuee = false;

export function normaliserTexte(texte) {
  return String(texte ?? "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// Sur un hebergement gratuit (512 Mo de RAM), le mode lexical evite de
// telecharger et charger le modele neuronal. Il doit etre identique au moment
// de la vectorisation des documents et a l'execution de l'API.
const MODE_LEXICAL_FORCE = (process.env.CHATBOT_EMBEDDING_MODE || "").toLowerCase() === "lexical";

async function obtenirExtracteur() {
  if (MODE_LEXICAL_FORCE) return null;
  if (extracteur) return extracteur;
  if (tentativeEffectuee) return null;
  tentativeEffectuee = true;

  try {
    const { pipeline } = await import("@huggingface/transformers");
    for (const nom of MODELES) {
      try {
        extracteur = await pipeline("feature-extraction", nom, { dtype: "q8" });
        nomModeleActif = nom;
        console.info(`[chatbot] Modèle d'embedding chargé : ${nom}`);
        return extracteur;
      } catch (err) {
        console.warn(`[chatbot] Modèle ${nom} indisponible : ${err.message}`);
      }
    }
  } catch (err) {
    console.warn(`[chatbot] @huggingface/transformers indisponible : ${err.message}`);
  }

  console.warn("[chatbot] Repli sur le vecteur lexical (128 dimensions).");
  return null;
}

function embeddingLexical(texte) {
  const vecteur = new Array(DIMENSION_FALLBACK).fill(0);
  const tokens = normaliserTexte(texte)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  for (const token of tokens) {
    let h = 2166136261;
    for (let i = 0; i < token.length; i += 1) {
      h ^= token.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    vecteur[(h >>> 0) % DIMENSION_FALLBACK] += 1;
  }

  for (let i = 0; i < tokens.length - 1; i += 1) {
    const bigramme = `${tokens[i]}_${tokens[i + 1]}`;
    let h = 5381;
    for (let j = 0; j < bigramme.length; j += 1) {
      h = (Math.imul(h, 33) ^ bigramme.charCodeAt(j)) >>> 0;
    }
    vecteur[h % DIMENSION_FALLBACK] += 0.5;
  }

  const norme = Math.sqrt(vecteur.reduce((somme, valeur) => somme + valeur ** 2, 0)) || 1;
  return vecteur.map((valeur) => valeur / norme);
}

/** Indique le mode de vectorisation réellement utilisé dans ce processus. */
export async function modeleEmbeddingActif() {
  const modele = await obtenirExtracteur();
  return modele
    ? { type: "neural", nom: nomModeleActif, dimensions: null }
    : { type: "lexical", nom: "lexical-fnv1a-128", dimensions: DIMENSION_FALLBACK };
}

export async function getEmbedding(texte) {
  const modele = await obtenirExtracteur();
  if (!modele) return embeddingLexical(texte);

  try {
    const sortie = await modele(texte, { pooling: "mean", normalize: true });
    return Array.from(sortie.tolist()[0]);
  } catch (err) {
    console.warn(`[chatbot] Embedding impossible (${err.message}). Repli lexical.`);
    return embeddingLexical(texte);
  }
}

export function similariteCosinus(a = [], b = []) {
  const taille = Math.min(a.length, b.length);
  let produit = 0;
  let normeA = 0;
  let normeB = 0;

  for (let i = 0; i < taille; i += 1) {
    produit += a[i] * b[i];
    normeA += a[i] ** 2;
    normeB += b[i] ** 2;
  }

  const denominateur = Math.sqrt(normeA) * Math.sqrt(normeB);
  return denominateur ? produit / denominateur : 0;
}
