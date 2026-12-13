// Mots-clés et intentions conversationnelles du chatbot.
// Les intentions fournissent des réponses courtes, validées et directement
// exploitables pour les questions fréquentes. Les documents vectorisés restent
// utilisés pour toutes les questions qui ne correspondent à aucune intention.

export function normaliserPourRecherche(texte) {
  return String(texte ?? "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Vérifie qu'une expression apparaît comme mot ou groupe de mots complet.
// Évite les faux positifs du type « fer » dans « ferme » ou « terme ».
export function contientExpression(texteNormalise, expression) {
  const cle = normaliserPourRecherche(expression);
  if (!cle) return false;
  const motif = cle
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+");
  return new RegExp(`(^|[^a-z0-9])${motif}([^a-z0-9]|$)`).test(texteNormalise);
}

// Signes nécessitant une orientation rapide vers l'onglet « Symptômes ».
// Les petits maux courants (dos, nausées, constipation...) ne déclenchent pas
// cette alerte afin de ne pas banaliser les véritables signes de danger.
export const SYMPTOME_MOTS_CLES = [
  "saignement", "saignements", "saigne", "perte de sang", "pertes de sang",
  "perte de liquide", "perte des eaux", "pertes des eaux", "perdu les eaux", "perds les eaux", "rupture des membranes",
  "ventre dur", "ventre est dur",
  "mal de tete violent", "maux de tete violents", "cephalee brutale", "cephalees brutales",
  "vision floue", "troubles visuels", "voile devant les yeux", "mouches volantes",
  "oedeme", "œdeme", "gonflement du visage", "gonflement des mains",
  "douleur abdominale intense", "douleur au ventre intense", "douleurs abdominales intenses",
  "bebe ne bouge pas", "bebe bouge moins", "diminution des mouvements", "mouvements foetaux diminues",
  "fievre", "fievre elevee", "difficulte a respirer", "essoufflement", "detresse respiratoire",
  "contraction", "contractions", "convulsion", "convulsions",
  "vomissements incoercibles", "brulures urinaires", "brulure urinaire",
];

export const INTENTIONS = [
  // --- Signes d'alerte : prioritaires ---
  {
    id: "saignement_nez",
    prioritaire: true,
    motsCles: ["saignement de nez", "saignements de nez", "nez qui saigne", "saigne du nez", "epistaxis"],
    reponse: "Les saignements de nez sont fréquents pendant la grossesse en raison de la congestion des muqueuses : penchez la tête en avant, mouchez-vous doucement et comprimez la narine pendant quelques minutes. Consultez si le saignement est abondant, répété ou difficile à arrêter.",
  },
  {
    id: "pertes_sang",
    prioritaire: true,
    motsCles: ["saignement", "saignements", "saigne", "perte de sang", "pertes de sang", "sang dans les urines"],
    reponse: "Des saignements pendant la grossesse ne doivent pas être banalisés et nécessitent un avis médical rapide, surtout s'ils sont abondants ou accompagnés de douleurs.",
  },
  {
    id: "perte_eaux",
    prioritaire: true,
    motsCles: ["perte des eaux", "pertes des eaux", "perdu les eaux", "perds les eaux", "perdre les eaux", "perte de liquide", "pertes liquides", "liquide clair", "perte de liquide amniotique", "rupture des membranes", "eau qui coule", "liquide qui coule"],
    reponse: "Une perte de liquide clair et abondant peut correspondre à une rupture des membranes : rendez-vous rapidement à la maternité pour une évaluation.",
  },
  {
    id: "contractions_prematurees",
    prioritaire: true,
    motsCles: ["contraction", "contractions", "ventre dur", "ventre est dur", "utérus contracte", "uterus contracte"],
    reponse: "Des contractions irrégulières et indolores peuvent être des contractions de Braxton Hicks, mais des contractions régulières et douloureuses avant le terme nécessitent une consultation rapide.",
  },
  {
    id: "mouvements_bebe",
    prioritaire: true,
    motsCles: ["bébé ne bouge pas", "bébé bouge moins", "bébé bouge peu", "moins de mouvements", "diminution des mouvements", "mouvements fœtaux", "mouvements du bébé"],
    reponse: "Si votre bébé bouge moins ou ne bouge plus comme d'habitude, contactez rapidement la maternité pour vérifier son bien-être.",
  },
  {
    id: "fievre",
    prioritaire: true,
    motsCles: ["fièvre", "fievre", "température élevée", "température"],
    reponse: "Une fièvre élevée pendant la grossesse doit être évaluée par un professionnel de santé, car elle peut révéler une infection nécessitant un traitement.",
  },
  {
    id: "maux_tete_vision",
    prioritaire: true,
    motsCles: ["mal de tête violent", "maux de tête violents", "céphalée brutale", "céphalées brutales", "vision floue", "troubles visuels", "voile devant les yeux", "mouches volantes", "gonflement du visage", "visage qui gonfle", "gonflement des mains", "mains qui gonflent", "œdème", "oedeme"],
    reponse: "Un mal de tête violent, des troubles de la vision ou un gonflement brutal du visage et des mains peuvent être des signes de pré-éclampsie et nécessitent une consultation urgente.",
  },
  {
    id: "douleur_abdominale",
    prioritaire: true,
    motsCles: ["douleur abdominale intense", "douleurs abdominales intenses", "douleur au ventre intense", "mal au ventre intense", "douleur abdominale"],
    reponse: "Une douleur abdominale intense ou inhabituelle pendant la grossesse doit faire consulter rapidement pour écarter une complication.",
  },
  {
    id: "difficulte_respirer",
    prioritaire: true,
    motsCles: ["difficulté à respirer", "difficulte a respirer", "essoufflement", "je respire mal", "détresse respiratoire"],
    reponse: "Une difficulté à respirer ou un essoufflement important pendant la grossesse nécessite une évaluation médicale rapide.",
  },
  {
    id: "signes_alerte",
    prioritaire: true,
    motsCles: ["signes d'alerte", "signe d'alerte", "signes de danger", "quand consulter", "consultation urgente", "urgence", "urgences"],
    reponse: "Les signes d'alerte sont notamment les saignements, la perte de liquide, les contractions avant le terme, une douleur abdominale intense, une fièvre élevée, des maux de tête violents, des troubles visuels, un gonflement brutal du visage et des mains ou une diminution des mouvements du bébé. En présence de l'un de ces signes, contactez rapidement la maternité ou votre professionnel de santé.",
  },

  // --- Alimentation et nutrition ---
  {
    id: "listeriose",
    motsCles: ["listériose", "listeriose", "listeria"],
    reponse: "Pour prévenir la listériose, évitez le lait cru et les fromages au lait cru, la charcuterie crue, les poissons fumés, les coquillages crus et les graines germées. Réchauffez bien les restes et respectez la chaîne du froid.",
  },
  {
    id: "toxoplasmose",
    motsCles: ["toxoplasmose", "toxoplasma"],
    reponse: "Pour prévenir la toxoplasmose, consommez la viande bien cuite, lavez soigneusement les fruits et légumes et portez des gants pour jardiner ou changer la litière du chat.",
  },
  {
    id: "aliments_eviter",
    motsCles: ["aliments à éviter", "aliments a eviter", "aliments éviter", "aliments eviter", "aliments déconseillés", "aliments deconseilles", "aliments interdits", "ne pas manger", "éviter de manger", "eviter de manger", "que éviter", "que eviter", "quoi éviter", "quoi eviter", "lait cru", "fromage au lait cru", "viande crue", "poisson cru", "charcuterie", "jambon", "rillettes", "pâté", "pate", "foie", "soja"],
    reponse: "Évitez l'alcool, le lait cru et les fromages au lait cru, la viande crue ou peu cuite, la charcuterie crue, le poisson fumé, les coquillages crus et le foie. Limitez le café à environ deux tasses par jour et les produits à base de soja à un par jour.",
  },
  {
    id: "folates",
    motsCles: ["acide folique", "folates", "vitamine b9", "b9"],
    reponse: "Les folates (vitamine B9) sont essentiels au développement du système nerveux du bébé : une supplémentation de 400 microgrammes par jour est recommandée dès le projet de grossesse et pendant les premières semaines. On en trouve aussi dans les légumes verts, les légumineuses et les agrumes.",
  },
  {
    id: "fer_effets_secondaires",
    motsCles: ["fer mal au ventre", "fer et mal au ventre", "supplément de fer", "supplement de fer", "comprimé de fer", "comprime de fer", "effets secondaires du fer", "fer constipation", "je prends du fer", "prendre du fer"],
    reponse: "Les suppléments de fer peuvent provoquer des douleurs abdominales, des nausées ou de la constipation : il est conseillé de les prendre avec un peu de nourriture et de boire suffisamment. Si les douleurs sont importantes, parlez-en à votre professionnel de santé avant d'arrêter le traitement.",
  },
  {
    id: "fer_anemie",
    motsCles: ["fer", "anémie", "anemie", "manque de fer", "globules rouges", "hémoglobine", "hemoglobine"],
    reponse: "Pour prévenir l'anémie, consommez des aliments riches en fer (viande bien cuite, poisson, légumineuses) avec une source de vitamine C, et limitez le thé et le café qui diminuent son absorption. Une supplémentation en fer peut être prescrite si une carence est détectée.",
  },
  {
    id: "fromage",
    motsCles: ["fromage", "fromages", "camembert", "brie", "roquefort", "chèvre", "chevre"],
    reponse: "Les fromages pasteurisés à pâte dure sont autorisés pendant la grossesse, mais les fromages au lait cru et les fromages à pâte molle au lait cru sont déconseillés en raison du risque de listériose. Vérifiez que le fromage est bien pasteurisé avant de le consommer.",
  },
  {
    id: "calcium",
    motsCles: ["calcium", "produits laitiers", "yaourt", "yaourts"],
    reponse: "Trois produits laitiers par jour, ou des eaux minérales riches en calcium, permettent de couvrir les besoins en calcium pendant la grossesse. En cas d'apport insuffisant, une supplémentation peut être recommandée pour réduire le risque de pré-éclampsie.",
  },
  {
    id: "vitamine_d",
    motsCles: ["vitamine d", "soleil", "ostéoporose", "os du bébé"],
    reponse: "La vitamine D est nécessaire à la minéralisation des os du bébé : une supplémentation est généralement prescrite pendant la grossesse, car l'alimentation et l'exposition au soleil ne suffisent pas toujours.",
  },
  {
    id: "prise_poids",
    motsCles: ["prise de poids", "prendre du poids", "grossir", "combien de kilos", "poids pendant la grossesse", "régime", "regime"],
    reponse: "La prise de poids normale dépend de votre poids avant la grossesse : environ 11 à 16 kg pour une femme de poids normal, et moins en cas de surpoids. Il ne faut pas suivre de régime amaigrissant pendant la grossesse ; parlez-en à votre professionnel de santé.",
  },
  {
    id: "pica",
    motsCles: ["envie de manger de la terre", "manger de la terre", "envie de terre", "envie de craie", "manger de la craie", "envie de glace", "pica", "géophagie", "geophagie"],
    reponse: "L'envie persistante de manger de la terre, de la craie ou de la glace peut être liée à une carence en fer. Parlez-en à votre professionnel de santé, qui pourra proposer un bilan et une supplémentation adaptée.",
  },
  {
    id: "alimentation",
    motsCles: ["alimentation", "manger", "nourriture", "que manger", "quoi manger", "menu", "repas", "équilibré", "equilibre", "nutrition"],
    reponse: "Pendant la grossesse, privilégiez une alimentation variée et équilibrée : fruits et légumes à chaque repas, féculents complets, trois produits laitiers par jour et des protéines une à deux fois par jour. Une supplémentation en acide folique, en fer et en vitamine D peut être prescrite selon votre situation.",
  },

  // --- Petits maux ---
  {
    id: "nausees",
    motsCles: ["nausée", "nausées", "nausee", "nausees", "vomissement", "vomissements", "envie de vomir", "mal au cœur", "mal au coeur"],
    reponse: "Les nausées et vomissements du premier trimestre sont fréquents et s'atténuent souvent vers le quatrième mois : fractionnez les repas, évitez les aliments gras ou épicés et hydratez-vous régulièrement. Consultez si vous ne pouvez plus boire ou si vous perdez du poids.",
  },
  {
    id: "reflux",
    motsCles: ["reflux", "remontées acides", "remontees acides", "brûlures d'estomac", "brulures d'estomac", "acidité", "acidite"],
    reponse: "Pour limiter les remontées acides, faites des repas plus petits, évitez les aliments gras, acides ou pimentés et ne vous allongez pas dans les deux à trois heures qui suivent un repas. En cas de douleur persistante, demandez conseil avant de prendre un médicament.",
  },
  {
    id: "constipation",
    motsCles: ["constipation", "constipée", "constipee", "transit", "aller à la selle", "selles"],
    reponse: "La constipation est soulagée par une alimentation riche en fibres, au moins 1,5 litre d'eau par jour et une activité physique adaptée. Ne prenez pas de laxatif sans avis médical.",
  },
  {
    id: "hemorroides",
    motsCles: ["hémorroïdes", "hemorroides", "hémorroïde", "hemorroide"],
    reponse: "Les hémorroïdes sont fréquentes en fin de grossesse : évitez les efforts de poussée, mangez des fibres et buvez suffisamment. Consultez si la douleur ou les saignements persistent.",
  },
  {
    id: "douleurs_dos",
    motsCles: ["mal au dos", "douleur au dos", "douleurs dorsales", "lombalgie", "mal de dos", "dos douloureux"],
    reponse: "Les douleurs du dos sont fréquentes pendant la grossesse : adoptez une bonne posture, pliez les genoux pour ramasser un objet et pratiquez une activité douce comme la marche ou la natation. Une douleur intense, une fièvre ou des troubles urinaires associés nécessitent une consultation.",
  },
  {
    id: "douleurs_bassin",
    motsCles: ["douleur au bassin", "douleurs du bassin", "symphyse pubienne", "douleur pubienne", "mal au bassin", "douleur ligamentaire", "douleurs ligamentaires"],
    reponse: "Les douleurs du bassin ou de la symphyse pubienne peuvent être soulagées par des exercices adaptés, une ceinture de grossesse et l'avis d'un kinésithérapeute. Consultez si la marche devient très douloureuse.",
  },
  {
    id: "jambes_gonflement",
    motsCles: ["jambes lourdes", "jambes gonflées", "jambes gonflees", "jambes enflées", "jambes enfflees", "jambes enflees", "chevilles gonflées", "chevilles gonflees", "chevilles enflées", "chevilles enflees", "œdème des jambes", "oedeme des jambes", "gonflement des jambes"],
    reponse: "Les jambes lourdes et les chevilles gonflées sont fréquentes en fin de journée : surélevez les jambes, évitez de rester debout trop longtemps et marchez régulièrement. Un gonflement brutal du visage et des mains impose une consultation urgente.",
  },
  {
    id: "crampes",
    motsCles: ["crampe", "crampes", "crampe nocturne", "crampes nocturnes"],
    reponse: "Les crampes nocturnes peuvent être soulagées par des étirements doux du mollet et une hydratation suffisante. Si elles sont très fréquentes, parlez-en à votre professionnel de santé.",
  },
  {
    id: "fatigue",
    motsCles: ["fatigue", "fatiguée", "fatiguee", "épuisée", "epuisee", "manque d'énergie", "manque d'energie"],
    reponse: "La fatigue est fréquente au premier et au troisième trimestre : reposez-vous, faites des siestes courtes et demandez un bilan si elle est intense ou persistante. Une anémie ou un trouble thyroïdien peuvent être en cause.",
  },
  {
    id: "sommeil",
    motsCles: ["insomnie", "insomnies", "dormir", "sommeil", "je ne dors pas", "réveil nocturne", "reveil nocturne"],
    reponse: "Pour mieux dormir, instaurez une routine régulière, évitez les écrans le soir et dormez sur le côté avec un coussin entre les jambes. Les somnifères ne doivent pas être pris sans avis médical.",
  },
  {
    id: "infection_urinaire",
    motsCles: ["infection urinaire", "infections urinaires", "cystite", "brûlures urinaires", "brulures urinaires", "brûlure urinaire", "brulure urinaire", "urines troubles", "pipi qui brûle", "pipi qui brule"],
    reponse: "Une infection urinaire pendant la grossesse doit être traitée rapidement, même sans douleur, car elle peut favoriser une infection rénale ou un accouchement prématuré. Faites vérifier vos urines par un professionnel de santé.",
  },
  {
    id: "urines",
    motsCles: ["envie d'uriner", "envies d'uriner", "uriner souvent", "urines"],
    reponse: "Les envies fréquentes d'uriner sont normales pendant la grossesse, car l'utérus appuie sur la vessie. Consultez en cas de brûlures, de fièvre ou d'urines troubles.",
  },
  {
    id: "palpitations",
    motsCles: ["palpitation", "palpitations", "cœur qui bat vite", "coeur qui bat vite", "rythme cardiaque"],
    reponse: "Les palpitations sont fréquentes pendant la grossesse en raison de l'augmentation du volume sanguin. Consultez rapidement si elles s'accompagnent d'une douleur thoracique, d'un essoufflement, d'un malaise ou si elles sont très fréquentes.",
  },
  {
    id: "pertes_vaginales",
    motsCles: ["pertes blanches", "pertes vaginales", "pertes marron", "pertes brunes", "leucorrhées", "leucorrhees", "démangeaisons vaginales", "demangeaisons vaginales", "mycose", "démangeaison vulvaire", "demangeaison vulvaire"],
    reponse: "Des pertes blanches sans odeur sont normales pendant la grossesse ; des pertes colorées, malodorantes ou accompagnées de démangeaisons doivent faire consulter.",
  },
  {
    id: "demangeaisons",
    motsCles: ["démangeaison", "démangeaisons", "demangeaison", "demangeaisons", "grattement", "ça gratte", "ca gratte", "prurit"],
    reponse: "Des démangeaisons localisées peuvent être liées à une mycose, à une irritation ou à une sécheresse de la peau. Des démangeaisons généralisées, surtout aux mains et aux pieds, doivent faire consulter rapidement car elles peuvent révéler une cholestase gravidique.",
  },
  {
    id: "maux_tete",
    motsCles: ["mal de tête", "mal de tete", "mal à la tête", "mal a la tete", "maux de tête", "maux de tete", "céphalée", "cephalee", "migraine"],
    reponse: "Les maux de tête légers peuvent être liés à la fatigue ou à la déshydratation : reposez-vous, hydratez-vous et demandez conseil avant de prendre un médicament. Un mal de tête violent ou inhabituel nécessite une consultation urgente.",
  },
  {
    id: "douleurs_seins",
    motsCles: ["mal aux seins", "douleur aux seins", "douleurs aux seins", "seins douloureux", "tension dans les seins", "seins tendus", "mal au sein", "douleur au sein", "douleur au sein gauche", "douleur au sein droit"],
    reponse: "Les tensions et douleurs des seins sont fréquentes au début de la grossesse en raison des changements hormonaux. Un soutien-gorge adapté et des compresses froides peuvent soulager ; une douleur localisée avec rougeur ou fièvre nécessite une consultation.",
  },
  {
    id: "vertiges",
    motsCles: ["vertige", "vertiges", "tête qui tourne", "tete qui tourne", "malaise", "étourdissement", "etourdissement"],
    reponse: "Les vertiges peuvent être liés à une baisse de tension, à l'anémie, à la déshydratation ou à la compression des vaisseaux en position allongée. Allongez-vous sur le côté, hydratez-vous et consultez si les vertiges sont répétés ou accompagnés de malaise.",
  },
  {
    id: "rhume",
    motsCles: ["rhume", "nez bouché", "nez bouche", "toux", "angine", "mal de gorge"],
    reponse: "Un rhume ou une toux légère peuvent être soulagés par le repos, une hydratation suffisante et du paracétamol si nécessaire. Consultez en cas de fièvre élevée, de difficulté à respirer ou si les symptômes persistent.",
  },
  {
    id: "chute_cheveux_post_partum",
    motsCles: ["chute de cheveux", "perte de cheveux", "cheveux qui tombent", "alopécie", "alopecie"],
    reponse: "Une chute de cheveux temporaire est fréquente dans les mois qui suivent l'accouchement en raison des changements hormonaux. Elle régresse généralement spontanément ; consultez si elle persiste ou si elle s'accompagne d'une grande fatigue.",
  },
  {
    id: "teinture_cheveux",
    motsCles: ["teindre", "teinture", "coloration", "colorer les cheveux", "mèches", "meches"],
    reponse: "Les colorations et teintures sont généralement déconseillées au premier trimestre ; il est préférable de privilégier des produits sans ammoniaque, des mèches ou d'attendre le deuxième trimestre. Demandez conseil à votre professionnel de santé ou à votre coiffeur.",
  },
  {
    id: "vergetures",
    motsCles: ["vergeture", "vergetures", "peau qui craque"],
    reponse: "Les vergetures sont favorisées par la prise de poids rapide et les changements hormonaux ; une hydratation régulière de la peau et une prise de poids progressive peuvent limiter leur apparition. Elles s'atténuent souvent après l'accouchement.",
  },
  {
    id: "peau_cheveux",
    motsCles: ["masque de grossesse", "taches brunes", "acné", "acne", "chute de cheveux", "cheveux", "peau"],
    reponse: "Les taches brunes du visage, appelées masque de grossesse, sont favorisées par le soleil : protégez-vous avec un écran solaire élevé et évitez l'exposition directe. Les changements de la peau et des cheveux sont généralement temporaires.",
  },

  // --- Hygiène de vie et prévention ---
  {
    id: "medicaments",
    motsCles: ["médicament", "medicament", "médicaments", "medicaments", "paracétamol", "paracetamol", "ibuprofène", "ibuprofene", "aspirine", "automédication", "automedication", "pharmacie"],
    reponse: "Ne prenez aucun médicament sans avis médical pendant la grossesse, y compris les produits en vente libre ou à base de plantes. Le paracétamol est généralement l'antalgique de référence, mais demandez toujours conseil.",
  },
  {
    id: "alcool",
    motsCles: ["alcool", "boire de l'alcool", "verre de vin", "verre d'alcool", "vin", "bière", "biere", "apéritif", "aperitif", "alcoolisé", "alcoolise"],
    reponse: "L'alcool est formellement déconseillé pendant la grossesse, car il n'existe pas de dose sans risque pour le bébé. Si vous avez consommé de l'alcool ou si vous avez du mal à arrêter, parlez-en sans jugement à votre professionnel de santé, qui peut vous accompagner.",
  },
  {
    id: "tabac",
    motsCles: ["tabac", "fumer", "fume", "fumes", "cigarette", "tabagisme", "arrêter de fumer", "arreter de fumer"],
    reponse: "Le tabac augmente les risques de complications pendant la grossesse et pour le bébé. L'arrêt est bénéfique à tout moment : votre professionnel de santé peut vous proposer un accompagnement et des substituts nicotiniques adaptés.",
  },
  {
    id: "cafeine",
    motsCles: ["café", "cafe", "caféine", "cafeine", "thé", "the", "cola", "boisson énergisante", "boisson energisante"],
    reponse: "La caféine doit être limitée à environ 200 milligrammes par jour, soit deux tasses de café, en comptant aussi le thé, les colas et les boissons énergisantes.",
  },
  {
    id: "sexualite",
    motsCles: ["rapport sexuel", "rapports sexuels", "relation sexuelle", "relations sexuelles", "sexualité", "sexualite", "faire l'amour"],
    reponse: "Les rapports sexuels sont possibles pendant une grossesse normale, sauf contre-indication médicale comme un placenta praevia ou une rupture des membranes. Consultez en cas de saignement, de douleur ou de contractions après un rapport.",
  },
  {
    id: "voyage",
    motsCles: ["voyage", "voyager", "avion", "prendre l'avion", "vacances", "déplacement", "deplacement"],
    reponse: "Le deuxième trimestre est généralement la période la plus favorable pour voyager : bougez régulièrement les jambes, hydratez-vous et évitez les destinations à risque infectieux. Les compagnies aériennes peuvent demander un certificat médical après 36 semaines.",
  },
  {
    id: "travail",
    motsCles: ["travail", "travailler", "poste de travail", "médecin du travail", "medecin du travail", "arrêt de travail", "arret de travail"],
    reponse: "Le travail peut être poursuivi si votre santé le permet, mais évitez le port de charges lourdes, les stations debout prolongées et l'exposition à des produits toxiques. Le médecin du travail peut proposer un aménagement.",
  },
  {
    id: "activite_physique",
    motsCles: ["sport", "activité physique", "activite physique", "exercice", "marcher", "marche", "natation", "yoga", "gym"],
    reponse: "Une activité physique modérée est recommandée en l'absence de contre-indication, à raison d'environ 30 minutes de marche ou d'activité douce par jour. Évitez les sports de contact et les activités à risque de chute, et arrêtez en cas de saignement, de contractions ou de vertiges.",
  },
  {
    id: "vaccination",
    motsCles: ["vaccin", "vaccins", "vaccination", "vaccinations", "vat", "tétanos", "tetanos", "grippe", "coqueluche", "paludisme", "moustiquaire"],
    reponse: "La vaccination antitétanique, la vaccination contre la grippe et la vaccination contre la coqueluche sont proposées pendant la grossesse selon le calendrier et le contexte local. Les vaccins vivants sont contre-indiqués ; votre professionnel de santé vous indiquera les vaccinations adaptées.",
  },
  {
    id: "sante_mentale",
    motsCles: ["anxiété", "anxiete", "anxieux", "anxieuse", "stress", "stressé", "stressée", "stressee", "dépression", "depression", "déprime", "deprime", "peur", "angoisse", "angoissé", "angoissée", "angoissee", "santé mentale", "sante mentale"],
    reponse: "La grossesse peut s'accompagner de stress, d'anxiété ou de troubles de l'humeur, et il ne faut pas hésiter à en parler. Un accompagnement psychologique ou une prise en charge adaptée est possible pendant la grossesse.",
  },
  {
    id: "contraception_post_partum",
    motsCles: ["contraception", "contraceptif", "stérilet", "sterilet", "pilule", "implant", "après l'accouchement", "apres l'accouchement"],
    reponse: "Après l'accouchement, la fertilité peut revenir rapidement, même pendant l'allaitement : discutez d'une contraception avec votre professionnel de santé avant la sortie de la maternité.",
  },
  {
    id: "baby_blues",
    motsCles: ["baby blues", "dépression post-partum", "depression post-partum", "dépression du post-partum", "tristesse après l'accouchement", "tristesse apres l'accouchement"],
    reponse: "Le baby blues est fréquent dans les jours qui suivent l'accouchement et disparaît généralement en quelques jours. Une tristesse durable, une anxiété intense ou des difficultés à s'occuper du bébé peuvent évoquer une dépression post-partum et nécessitent de l'aide.",
  },

  // --- Suivi, examens et grossesse ---
  {
    id: "test_grossesse",
    motsCles: ["test de grossesse", "test urinaire", "suis-je enceinte", "suis je enceinte", "comment savoir si je suis enceinte", "retard de règles", "retard de regles", "hcg"],
    reponse: "Un test de grossesse urinaire peut être réalisé dès le premier jour de retard de règles, avec les urines du matin. Une prise de sang dosant l'hormone hCG permet de confirmer la grossesse et de la dater plus précisément.",
  },
  {
    id: "echographie_dates",
    motsCles: ["échographie", "echographie", "échographies", "echographies", "clarté nucale", "clarte nucale"],
    reponse: "Les trois échographies de la grossesse sont réalisées entre 11 et 13 semaines d'aménorrhée et 6 jours, entre 20 et 22 SA, puis entre 30 et 32 SA. Elles vérifient la datation, la morphologie, la croissance et la position du bébé.",
  },
  {
    id: "sexe_bebe",
    motsCles: ["sexe du bébé", "sexe du bebe", "sexe de mon bébé", "sexe de mon bebe", "garçon ou fille", "fille ou garçon", "savoir le sexe"],
    reponse: "Le sexe du bébé peut généralement être déterminé lors de l'échographie du deuxième trimestre, autour de 20 à 22 semaines d'aménorrhée, si la position du bébé le permet. Certains parents préfèrent ne pas le connaître avant la naissance.",
  },
  {
    id: "hoquet_bebe",
    motsCles: ["hoquet", "bébé a le hoquet", "bebe a le hoquet", "hoquet du bébé", "hoquet du bebe"],
    reponse: "Le hoquet du bébé est un phénomène normal et fréquent in utero ; il correspond à des mouvements rythmiques du diaphragme et ne présente pas de danger. Vous pouvez le ressentir comme de petites secousses régulières.",
  },
  {
    id: "nombre_consultations",
    motsCles: ["combien de consultations", "nombre de consultations", "cpn", "consultations prénatales", "consultation prénatale", "rendez-vous prénatal", "rendez-vous prenatal", "suivi de la grossesse"],
    reponse: "L'OMS recommande au moins huit contacts prénatals : le premier avant 12 semaines d'aménorrhée (SA), puis vers 20, 26, 30, 34, 36, 38 et 40 SA.",
  },
  {
    id: "examens",
    motsCles: ["échographie", "echographie", "échographies", "echographies", "analyse", "analyses", "examen", "examens", "prise de sang", "analyse d'urine", "protéinurie", "proteinurie", "bilan sanguin", "calendrier des examens"],
    reponse: "Le suivi prénatal comprend des examens cliniques (pression artérielle, poids, hauteur utérine, bruits du cœur fœtal) et des examens sanguins et urinaires, ainsi que des échographies. Les résultats sont consignés dans votre dossier et commentés par votre professionnel de santé.",
  },
  {
    id: "presentation_siege",
    motsCles: ["siège", "siege", "bébé en siège", "bebe en siege", "présentation du bébé", "presentation du bebe", "bébé par le siège"],
    reponse: "La position du bébé est vérifiée en fin de grossesse : s'il est en siège, une version par manœuvres externes ou une césarienne peuvent être discutées avec l'équipe médicale. Parlez-en lors de votre consultation du troisième trimestre.",
  },
  {
    id: "grossesse_gemellaire",
    motsCles: ["jumeaux", "jumeau", "gémellaire", "gemellaire", "grossesse multiple"],
    reponse: "Une grossesse gémellaire nécessite un suivi plus rapproché et une surveillance particulière de la croissance des bébés. Les consultations et les échographies sont généralement plus fréquentes ; votre professionnel de santé adapte le calendrier.",
  },
  {
    id: "cesarienne",
    motsCles: ["césarienne", "cesarienne", "accouchement par césarienne", "accouchement par cesarienne"],
    reponse: "La césarienne peut être programmée pour certaines indications (présentation du bébé, placenta, antécédent de césarienne, complication maternelle ou fœtale) ou réalisée en urgence. La décision est prise avec l'équipe médicale en fonction de votre situation.",
  },
  {
    id: "dpa_terme",
    motsCles: ["date prévue", "date prevue", "dpa", "terme", "accouchement", "combien de semaines", "semaines d'aménorrhée", "semaines d'amennorrhee", "grossesse dure", "durée de la grossesse", "duree de la grossesse"],
    reponse: "Une grossesse dure en moyenne 40 semaines d'aménorrhée (SA), soit environ 9 mois. L'accouchement est considéré à terme entre 37 et 42 SA ; votre date prévue d'accouchement figure dans votre carnet de suivi.",
  },
  {
    id: "diabete_gestationnel",
    motsCles: ["diabète", "diabete", "diabète gestationnel", "diabete gestationnel", "glycémie", "glycemie", "sucre dans le sang", "test de charge"],
    reponse: "Un diabète préexistant ou gestationnel doit être équilibré avant et pendant la grossesse pour limiter les complications. Le diabète gestationnel est dépisté entre 24 et 28 semaines d'aménorrhée et se prend en charge par l'alimentation, l'activité physique et parfois l'insuline.",
  },
  {
    id: "hypertension_preeclampsie",
    motsCles: ["hypertension", "tension élevée", "tension elevee", "pré-éclampsie", "pre-eclampsie", "preeclampsie", "protéinurie"],
    reponse: "Une pression artérielle élevée pendant la grossesse doit être surveillée de près, car elle peut annoncer une pré-éclampsie. Consultez rapidement en cas de maux de tête violents, de troubles visuels ou de gonflement brutal.",
  },
  {
    id: "rhesus",
    motsCles: ["rhésus", "rhesus", "groupe sanguin", "rhésus négatif", "rhesus negatif"],
    reponse: "Le groupe sanguin et le facteur rhésus sont vérifiés au début de la grossesse ; en cas de rhésus négatif, une prévention est proposée pour éviter une immunisation.",
  },
  {
    id: "trisomie",
    motsCles: ["trisomie", "trisomie 21", "dépistage prénatal", "depistage prenatal", "clarté nucale", "clarte nucale"],
    reponse: "Le dépistage de la trisomie 21 est proposé à toutes les femmes enceintes au premier trimestre, par une prise de sang et une mesure échographique. Il n'est pas obligatoire et nécessite une information et un consentement.",
  },
  {
    id: "lactation",
    motsCles: ["pas de lait", "n'ai pas de lait", "manque de lait", "montée de lait", "montee de lait", "production de lait", "bébé ne prend pas assez de poids", "bebe ne prend pas assez de poids"],
    reponse: "La montée de lait survient généralement deux à cinq jours après l'accouchement, et des tétées fréquentes stimulent la production. Si vous pensez manquer de lait ou si votre bébé ne prend pas assez de poids, demandez rapidement l'aide d'une sage-femme ou d'une consultante en lactation.",
  },
  {
    id: "allaitement",
    motsCles: ["allaitement", "allaiter", "nourrir au sein", "lait maternel", "post-partum", "post partum", "après l'accouchement", "apres l'accouchement"],
    reponse: "L'allaitement maternel exclusif est recommandé pendant les six premiers mois, avec une mise au sein dans la première heure après la naissance. L'allaitement se fait à la demande, et un accompagnement par une sage-femme ou une consultante en lactation peut aider en cas de difficulté.",
  },
];

export const REPONSE_PAR_DEFAUT =
  "Je ne trouve pas de réponse fiable à cette question dans ma base documentaire. Je vous invite à la poser à votre professionnel de santé lors de votre prochaine consultation. Si vous ressentez un symptôme inquiétant, utilisez l'onglet « Symptômes » de l'application.";
