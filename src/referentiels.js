// Données de référence utilisées par le système et l'interface mobile.
// Les valeurs peuvent être surchargées par l'administrateur via /api/admin/referentiels.

export const CHAMPS_SYMPTOME = [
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
];

export const SYMPTOMES_REFERENTIEL = [
  { cle: "pertesSang", libelle: "Pertes de sang" },
  { cle: "cephaleesSeveres", libelle: "Céphalées sévères" },
  { cle: "troublesVisuels", libelle: "Troubles visuels" },
  { cle: "oedemesBrutaux", libelle: "Œdèmes brutaux du visage ou des mains" },
  { cle: "pertesEau", libelle: "Perte des eaux" },
  { cle: "douleursAbdominales", libelle: "Douleurs abdominales intenses" },
  { cle: "mouvementsFoetauxDiminues", libelle: "Diminution des mouvements du bébé" },
  { cle: "fievre", libelle: "Fièvre élevée" },
  { cle: "dyspnee", libelle: "Difficulté à respirer" },
  { cle: "contractions", libelle: "Contractions avant le terme" },
];

export const CONTACTS_OMS = [
  { numero: 1, periode: "Avant 12 SA", objectifs: ["Confirmer la grossesse", "Estimer l'âge gestationnel et la DPA", "Rechercher les facteurs de risque", "Débuter les supplémentations et conseils préventifs"] },
  { numero: 2, periode: "Vers 20 SA", objectifs: ["Vérifier la croissance et les bruits du cœur fœtal", "Dépister l'anémie et les infections urinaires", "Poursuivre les conseils nutritionnels"] },
  { numero: 3, periode: "Vers 26 SA", objectifs: ["Contrôler la pression artérielle et les œdèmes", "Vérifier la présentation fœtale", "Dépister le diabète gestationnel selon les recommandations locales"] },
  { numero: 4, periode: "Vers 30 SA", objectifs: ["Surveiller la croissance fœtale", "Vérifier la vaccination antitétanique", "Préparer le plan d'accouchement"] },
  { numero: 5, periode: "Vers 34 SA", objectifs: ["Rechercher les signes de pré-éclampsie", "Évaluer la présentation et la mobilité fœtale", "Rappeler les signes d'alerte"] },
  { numero: 6, periode: "Vers 36 SA", objectifs: ["Contrôler la hauteur utérine et la présentation", "Vérifier le groupage sanguin et les résultats d'examens", "Conseiller sur l'allaitement et le post-partum"] },
  { numero: 7, periode: "Vers 38 SA", objectifs: ["Évaluer le terme et la présentation", "Rechercher les signes de rupture des membranes", "Confirmer le lieu d'accouchement"] },
  { numero: 8, periode: "Vers 40 SA", objectifs: ["Surveiller le bien-être fœtal", "Décider de la conduite à tenir si le terme est dépassé", "Rappeler les signes d'alerte immédiats"] },
];

// Conseils par semaine de grossesse : evolution du bebe, du corps de la maman,
// et recommandations pratiques. Affiches sur le mobile selon la semaine en cours.
export const CONSEILS_GROSSESSE = [
  {
    semaineMin: 4,
    semaineMax: 7,
    titre: "Les premiers signes",
    bebe: "L'embryon s'implante et commence à former ses premiers organes. Il mesure quelques millimètres.",
    maman: "Des nausées, une fatigue inhabituelle ou une sensibilité des seins peuvent apparaître sous l'effet des hormones.",
    conseils: [
      "Commencer ou poursuivre l'acide folique selon la prescription.",
      "Éviter l'alcool, le tabac et les médicaments non prescrits.",
      "Se reposer dès que la fatigue se fait sentir.",
    ],
  },
  {
    semaineMin: 8,
    semaineMax: 11,
    titre: "Les organes se forment",
    bebe: "Les principaux organes se développent. Le cœur bat déjà et les premiers mouvements commencent, sans que vous les sentiez encore.",
    maman: "Les nausées peuvent être présentes. La poitrine peut grossir et les envies d'uriner devenir plus fréquentes.",
    conseils: [
      "Manger en petites quantités fractionnées si les nausées sont présentes.",
      "Bien s'hydrater tout au long de la journée.",
      "Planifier la première consultation prénatale si ce n'est pas déjà fait.",
    ],
  },
  {
    semaineMin: 12,
    semaineMax: 15,
    titre: "Fin du premier trimestre",
    bebe: "Le bébé mesure environ 6 à 10 cm. Son visage se dessine et il bouge davantage.",
    maman: "L'énergie revient souvent. Le ventre peut commencer à s'arrondir légèrement.",
    conseils: [
      "Privilégier une alimentation variée, riche en fer et en calcium.",
      "Continuer une activité physique douce si elle est confortable.",
      "Signaler tout saignement ou douleur inhabituelle à un professionnel de santé.",
    ],
  },
  {
    semaineMin: 16,
    semaineMax: 19,
    titre: "Les premiers mouvements",
    bebe: "Le bébé grandit vite et ses sens se développent. Il peut mesurer autour de 15 cm.",
    maman: "Vous pouvez commencer à sentir les premiers mouvements. Le dos peut devenir plus sensible.",
    conseils: [
      "Adopter une posture confortable et soutenir le dos au repos.",
      "Porter des vêtements amples et confortables.",
      "Noter les questions à poser lors de la prochaine consultation.",
    ],
  },
  {
    semaineMin: 20,
    semaineMax: 23,
    titre: "À mi-parcours",
    bebe: "Le bébé mesure environ 25 cm. Ses mouvements deviennent plus perceptibles et il réagit aux sons.",
    maman: "Le ventre s'arrondit nettement. Des contractions légères et isolées peuvent apparaître.",
    conseils: [
      "Observer les mouvements du bébé et en parler en consultation.",
      "Surveiller l'apparition d'œdèmes brusques ou de maux de tête sévères.",
      "Maintenir une bonne hydratation et des repas équilibrés.",
    ],
  },
  {
    semaineMin: 24,
    semaineMax: 27,
    titre: "Le bébé prend du poids",
    bebe: "Le bébé prend du poids et ses poumons continuent de se développer. Il mesure autour de 35 cm.",
    maman: "Le souffle peut être plus court à l'effort. Des crampes ou des douleurs lombaires peuvent survenir.",
    conseils: [
      "Se reposer en position latérale gauche quand c'est possible.",
      "Lever les jambes pour soulager la sensation de lourdeur.",
      "Consulter en cas de contractions régulières ou de perte de liquide.",
    ],
  },
  {
    semaineMin: 28,
    semaineMax: 31,
    titre: "Début du troisième trimestre",
    bebe: "Le bébé ouvre les yeux et réagit davantage à la lumière et aux sons. Il continue de grossir.",
    maman: "La fatigue peut revenir. Le sommeil peut être plus difficile à trouver.",
    conseils: [
      "Préparer progressivement le plan d'accouchement.",
      "Surveiller la pression artérielle selon les recommandations reçues.",
      "Compter les mouvements du bébé et signaler une diminution importante.",
    ],
  },
  {
    semaineMin: 32,
    semaineMax: 35,
    titre: "Les derniers préparatifs",
    bebe: "Le bébé se positionne souvent tête en bas. Il prend du poids et ses réserves augmentent.",
    maman: "Le ventre est volumineux, les déplacements peuvent être moins aisés. Les envies fréquentes d'uriner reviennent.",
    conseils: [
      "Préparer les affaires nécessaires pour l'accouchement.",
      "Repérer le lieu d'accouchement et le moyen de transport.",
      "Connaître les signes qui imposent de consulter rapidement.",
    ],
  },
  {
    semaineMin: 36,
    semaineMax: 42,
    titre: "Prête pour la rencontre",
    bebe: "Le bébé est proche de la maturité. Ses mouvements peuvent être moins amples mais doivent rester présents.",
    maman: "Le bassin se prépare à l'accouchement. Des contractions de préparation peuvent être ressenties.",
    conseils: [
      "Surveiller les contractions, la perte des eaux ou tout saignement.",
      "Se reposer et garder les contacts utiles à portée de main.",
      "Se rendre au lieu de soins dès l'apparition de signes d'alerte.",
    ],
  },
];

export const REFERENTIELS_INITIAUX = [
  {
    cle: "symptomes",
    libelle: "Liste officielle des symptômes surveillés",
    contenu: SYMPTOMES_REFERENTIEL,
  },
  {
    cle: "conseils_grossesse",
    libelle: "Conseils par semaine de grossesse",
    contenu: CONSEILS_GROSSESSE,
  },
  {
    cle: "documents_chatbot",
    libelle: "Sources documentaires du chatbot",
    contenu: {
      description:
        "Extraits des recommandations de l'OMS sur les soins prénatals (2016). Utilisés par le chatbot pour produire des réponses extractives.",
      reference: "OMS, Recommandations concernant les soins prénatals pour que la grossesse soit une expérience positive, 2016",
    },
  },
];

// Crée les référentiels absents ; appelé au démarrage et avant chaque lecture.
export async function assurerReferentiels(prisma) {
  for (const referentiel of REFERENTIELS_INITIAUX) {
    await prisma.referentiel.upsert({
      where: { cle: referentiel.cle },
      create: { ...referentiel, version: 1, actif: true },
      update: {},
    });
  }
}
