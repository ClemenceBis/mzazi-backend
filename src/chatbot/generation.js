import {
  INTENTIONS,
  REPONSE_PAR_DEFAUT,
  contientExpression,
  normaliserPourRecherche,
} from "./motsCles.js";
import { contientMotsClesSymptome } from "./recherche.js";

// Référence conservée dans la trace serveur, jamais affichée à la patiente.
const SOURCE_BASE =
  "OMS, Recommandations concernant les soins prénatals, 2016 ; PNNS, Guide nutrition pendant et après la grossesse, 2007 ; HAS ; Assurance maladie (ameli.fr).";

// Phrase de redirection vers le système expert. Elle est isolée dans un
// paragraphe dédié et affichée en gras par l'application mobile.
const CONSEIL_REDIRECTION =
  "Signalez ces signes dans l'onglet « Symptômes » et contactez rapidement un professionnel de santé.";

// Mots trop généraux : ils ne doivent pas faire croire qu'une phrase est pertinente.
const MOTS_VIDES = new Set([
  "a", "ai", "as", "au", "aux", "avec", "avoir", "bien", "ce", "cet", "cette", "ces",
  "comme", "comment", "dans", "de", "des", "du", "elle", "en", "est", "et", "etre",
  "faire", "fait", "il", "ils", "je", "j", "la", "le", "les", "leur", "lui", "ma",
  "mais", "me", "mes", "moi", "mon", "moins", "ne", "nos", "notre", "nous", "on",
  "ou", "par", "pas", "peut", "plus", "pour", "pourquoi", "qu", "que", "quel",
  "quelle", "quels", "quelles", "qui", "quoi", "sa", "se", "ses", "si", "son",
  "sont", "sur", "ta", "te", "tes", "toi", "ton", "tous", "tout", "toute",
  "toutes", "tres", "tu", "un", "une", "vos", "votre", "vous", "y", "grossesse",
  "enceinte", "pendant", "apres", "avant", "debut", "semaine", "semaines", "mois",
  "jour", "jours", "etre", "avoir", "chez", "sans", "entre", "quand", "combien",
  "accoucher", "accouchement", "eviter", "savoir", "conseil", "conseils", "aider",
  "possible", "normal", "dangereux", "dangereuse", "peux", "veux", "voudrais",
  "prendre", "donner", "dire", "parler", "demander", "besoin", "probleme",
]);

function motsSignificatifs(texte) {
  return normaliserPourRecherche(texte)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((mot) => mot.length > 2 && !MOTS_VIDES.has(mot));
}

// Compare les débuts de mots pour rapprocher « alimentation » et « aliments »,
// « douleur » et « douloureux », sans dictionnaire externe.
function racine(mot) {
  return mot.length >= 5 ? mot.slice(0, 5) : mot;
}

function trouverIntention(question) {
  const texte = normaliserPourRecherche(question);
  const ordonnees = [
    ...INTENTIONS.filter((intention) => intention.prioritaire),
    ...INTENTIONS,
  ];
  for (const intention of ordonnees) {
    if (intention.motsCles.some((mot) => contientExpression(texte, mot))) {
      return intention;
    }
  }
  return null;
}

function nettoyerPhrase(texte) {
  let phrase = String(texte ?? "")
    .replace(/[•·]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!phrase) return "";

  // Retire les artefacts de liste, de titre ou de tableau.
  phrase = phrase.replace(/^[-–—*:\s]+/, "").trim();
  if (/##|\bpage\s+\d+|\bGUIDE_|https?:\/\/|www\./i.test(phrase)) return "";

  // Une phrase exploitable doit commencer proprement.
  if (!/^[A-ZÀ-Ÿ0-9«"“'(]/.test(phrase)) return "";
  if (!/[.!?…](?:["»”')\]]*)$/.test(phrase)) return "";
  if (phrase.length < 30 || phrase.length > 320) return "";

  const mots = phrase.split(/\s+/);
  if (mots.length < 6) return "";
  const motsCourts = mots.filter((mot) => mot.replace(/[^A-Za-zÀ-ÿ0-9]/g, "").length <= 1);
  if (motsCourts.length / mots.length > 0.2) return "";

  const dernierMot = mots[mots.length - 1].replace(/[^A-Za-zÀ-ÿ-]/g, "");
  if (dernierMot.length <= 1) return "";

  return phrase;
}

function extrairePhrases(texte) {
  return String(texte ?? "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-ZÀ-Ÿ0-9«])/)
    .map(nettoyerPhrase)
    .filter(Boolean);
}

function scorePhrase(phrase, racinesQuestion, racinesFortes, racinesTitre) {
  const racinesPhrase = new Set(motsSignificatifs(phrase).map(racine));
  let score = 0;
  let correspondanceForte = false;

  for (const mot of racinesQuestion) {
    if (!racinesPhrase.has(mot)) continue;
    if (racinesFortes.has(mot)) {
      score += 2;
      correspondanceForte = true;
    } else {
      score += 1;
    }
  }

  // Un simple mot court (« lait », « dos ») ne suffit pas pour décider
  // qu'une phrase répond à la question : il faut au moins un mot porteur.
  if (!correspondanceForte) return 0;

  // La phrase appartient au bon thème : léger bonus.
  for (const mot of racinesTitre) {
    if (racinesPhrase.has(mot)) {
      score += 1;
      break;
    }
  }

  return score;
}

function choisirPhrases(segments, question, maxPhrases = 2) {
  const motsQuestion = motsSignificatifs(question);
  const racinesQuestion = new Set(motsQuestion.map(racine));
  const racinesFortes = new Set(
    motsQuestion.filter((mot) => mot.length >= 5).map(racine),
  );
  if (racinesQuestion.size === 0) return [];

  const candidates = [];
  const vues = new Set();

  segments.forEach((segment, segmentIndex) => {
    const racinesTitre = new Set(motsSignificatifs(segment.titre || "").map(racine));
    for (const phrase of extrairePhrases(segment.texte)) {
      const cle = normaliserPourRecherche(phrase);
      if (vues.has(cle)) continue;
      vues.add(cle);
      const score = scorePhrase(phrase, racinesQuestion, racinesFortes, racinesTitre);
      if (score > 0) candidates.push({ phrase, score, segmentIndex });
    }
  });

  // Aucune phrase ne partage réellement de mot avec la question :
  // mieux vaut une réponse de secours qu'une phrase hors sujet.
  if (candidates.length === 0) return [];

  const triees = candidates.sort(
    (a, b) => b.score - a.score || a.segmentIndex - b.segmentIndex,
  );

  const choisies = [];
  for (const candidate of triees) {
    if (choisies.length >= maxPhrases) break;
    const tropProche = choisies.some((c) => {
      const a = normaliserPourRecherche(c.phrase);
      const b = normaliserPourRecherche(candidate.phrase);
      return a.includes(b.slice(0, 40)) || b.includes(a.slice(0, 40));
    });
    if (tropProche) continue;
    choisies.push(candidate);
  }

  return choisies.map((c) => c.phrase);
}

// Génération extractive : aucune invention. Les questions fréquentes utilisent
// une réponse courte validée ; les autres sont construites uniquement à partir
// des phrases de la base documentaire. Les références restent côté serveur.
export function genererReponseRag(question, segments) {
  const intention = trouverIntention(question);
  const redirection = contientMotsClesSymptome(question) ? "symptomes" : null;
  const sourcesSegments = [
    ...new Set((segments || []).map((segment) => segment.source).filter(Boolean)),
  ];

  let contenu = "";
  if (intention) {
    contenu = intention.reponse;
  } else {
    const maxPhrases = redirection ? 1 : 2;
    contenu = choisirPhrases(segments || [], question, maxPhrases).join(" ").trim();
  }

  if (!contenu) contenu = REPONSE_PAR_DEFAUT;

  if (redirection) {
    // Phrase de redirection vers le système expert (onglet « Symptômes »).
    // Elle est toujours ajoutée dans son propre paragraphe : le mobile la
    // détecte et l'affiche en gras à la fin de la réponse.
    contenu = `${contenu}\n\n${CONSEIL_REDIRECTION}`.trim();
  }

  return {
    contenu,
    sources: intention
      ? [intention.source ?? SOURCE_BASE]
      : sourcesSegments.length > 0
        ? sourcesSegments
        : [],
    redirection,
    intentionId: intention?.id ?? null,
  };
}
