// Convertit les champs date d'un objet : chaîne vide/null/undefined -> null,
// sinon -> objet Date. Évite l'erreur Prisma "premature end of input" quand
// un champ date optionnel est laissé vide dans un formulaire.
export function nettoyerChampsDate(objet, champs) {
  const resultat = { ...objet };
  for (const cle of champs) {
    if (cle in resultat) {
      resultat[cle] = resultat[cle] ? new Date(resultat[cle]) : null;
    }
  }
  return resultat;
}