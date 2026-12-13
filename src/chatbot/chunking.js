// Découpe les documents sources en segments propres de 400 à 600 caractères
// avec un chevauchement de 80 caractères entre deux segments consécutifs.
// Les coupures respectent les frontières de phrase/mot pour éviter les fragments.

const TAILLE_MIN = 400;
const TAILLE_CIBLE = 500;
const TAILLE_MAX = 600;
const CHEVAUCHEMENT = 80;
const PAS = TAILLE_MAX - CHEVAUCHEMENT;

function normaliser(texte) {
  return String(texte ?? "").replace(/\s+/g, " ").trim();
}

function estSeparateurPhrase(caractere, suivant) {
  return /[.!?]/.test(caractere) && (!suivant || /\s/.test(suivant));
}

// Recule jusqu'à une frontière de phrase ou, à défaut, de mot.
function trouverFinPropre(texte, debut, fin) {
  if (fin >= texte.length) return texte.length;

  const min = debut + TAILLE_MIN;
  const limite = Math.min(fin, texte.length);

  for (let i = limite - 1; i >= min; i -= 1) {
    if (estSeparateurPhrase(texte[i], texte[i + 1])) {
      return i + 1;
    }
  }

  for (let i = limite - 1; i >= min; i -= 1) {
    if (/\s/.test(texte[i])) {
      return i;
    }
  }

  return limite;
}

// Avance jusqu'au début d'une phrase ou d'un mot pour éviter de commencer
// au milieu d'un fragment lors du chevauchement.
function trouverDebutPropre(texte, debut, finMax) {
  if (debut <= 0) return 0;

  const limite = Math.min(debut + 120, finMax, texte.length - 1);
  for (let i = debut; i < limite; i += 1) {
    if (estSeparateurPhrase(texte[i], texte[i + 1])) {
      let j = i + 1;
      while (j < texte.length && /\s/.test(texte[j])) j += 1;
      if (j < finMax) return j;
    }
  }

  for (let i = debut; i < limite; i += 1) {
    if (/\s/.test(texte[i])) {
      let j = i + 1;
      while (j < texte.length && /\s/.test(texte[j])) j += 1;
      if (j < finMax) return j;
    }
  }

  return debut;
}

function nettoyerBords(texte) {
  let resultat = String(texte ?? "").trim();

  // Supprime un éventuel début de phrase tronqué (ex: "suite du mot. ...")
  // uniquement si le fragment commence clairement au milieu d'une phrase.
  if (/^[a-zà-ÿ]/.test(resultat) && !/^(de|du|des|la|le|les|l'|un|une|au|aux|en|pour|si|lors|après|avant|chez|dans|pendant|entre|sans)\b/i.test(resultat)) {
    const premierPoint = resultat.search(/[.!?]\s+[A-ZÀ-Ÿ]/);
    if (premierPoint >= 0 && premierPoint < 80) {
      resultat = resultat.slice(premierPoint + 2).trim();
    }
  }

  // Supprime une fin incomplète si elle ne se termine pas par ponctuation forte.
  if (resultat && !/[.!?…]$/.test(resultat)) {
    const dernierPoint = Math.max(
      resultat.lastIndexOf(". "),
      resultat.lastIndexOf("! "),
      resultat.lastIndexOf("? "),
      resultat.lastIndexOf("."),
      resultat.lastIndexOf("!"),
      resultat.lastIndexOf("?"),
    );
    if (dernierPoint >= TAILLE_MIN * 0.5) {
      resultat = resultat.slice(0, dernierPoint + 1).trim();
    }
  }

  return resultat.replace(/\s+/g, " ").trim();
}

/**
 * @returns {Array<{ index: number, texte: string }>} segments propres.
 */
export function extraireChunks(texte) {
  const contenu = normaliser(texte);
  if (!contenu) return [];

  if (contenu.length <= TAILLE_MAX) {
    const propre = nettoyerBords(contenu) || contenu;
    return [{ index: 0, texte: propre }];
  }

  const segments = [];
  let debut = 0;
  let gardeFou = 0;

  while (debut < contenu.length && gardeFou < 5000) {
    gardeFou += 1;
    const finBrute = Math.min(debut + TAILLE_MAX, contenu.length);
    let fin = trouverFinPropre(contenu, debut, finBrute);

    if (fin <= debut) fin = finBrute;

    let morceau = contenu.slice(debut, fin).trim();
    morceau = nettoyerBords(morceau);

    if (morceau.length >= TAILLE_MIN || segments.length === 0 || fin >= contenu.length) {
      if (morceau) segments.push(morceau);
    }

    if (fin >= contenu.length) break;

    const prochainDebut = Math.max(fin - CHEVAUCHEMENT, debut + 1);
    debut = trouverDebutPropre(contenu, prochainDebut, Math.min(prochainDebut + TAILLE_MAX, contenu.length));
    if (debut <= prochainDebut - 1) debut = prochainDebut;
  }

  const dedup = [];
  const vus = new Set();
  for (const morceau of segments) {
    const cle = morceau.toLowerCase();
    if (vus.has(cle)) continue;
    vus.add(cle);
    dedup.push(morceau);
  }

  return dedup.map((morceau, index) => ({ index, texte: morceau }));
}

export const PARAMETRES_CHUNKING = {
  tailleMin: TAILLE_MIN,
  tailleCible: TAILLE_CIBLE,
  tailleMax: TAILLE_MAX,
  chevauchement: CHEVAUCHEMENT,
  pas: PAS,
};
