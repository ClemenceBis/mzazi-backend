// Liste centralisée des champs du tableau de suivi CPN, pour éviter de la dupliquer
// entre les routes médecin et patiente lors de la création/modification d'un paramètre.
const CHAMPS_PARAMETRE = [
  "dateMesure",
  "moisSemainesAccomplis",
  "poids",
  "tensionSystolique",
  "tensionDiastolique",
  "glycemie",
  "hauteurUterine",
  "mouvementsFoetaux",
  "notes",
  "bcf",
  "presentation",
  "pertesSang",
  "pertesEau",
  "pertesPus",
  "oedemes",
  "albuminurie",
  "glycosurie",
  "mictalgie",
  "contractions",
  "bassinPromontoire",
  "decisionCentre",
  "raisonReference",
  "traitementObservation",
];

// Extrait uniquement les champs autorisés du corps de la requête,
// et convertit dateMesure en objet Date si présent.
export function extraireChampsParametre(body) {
  const data = {};
  for (const champ of CHAMPS_PARAMETRE) {
    if (body[champ] !== undefined) {
      data[champ] = champ === "dateMesure" ? new Date(body[champ]) : body[champ];
    }
  }
  return data;
}
