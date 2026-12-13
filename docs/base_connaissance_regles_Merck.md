# Base de connaissances — système expert de suivi de grossesse

## Source principale

- **Merck Manual, Professional Version — « Physiology of Pregnancy »**  
  https://www.merckmanuals.com/professional/gynecology-and-obstetrics/approach-to-the-pregnant-woman-and-prenatal-care/physiology-of-pregnancy  
  Revue complète : juillet 2024, dernière mise à jour : juillet 2024.

## Source de correspondance des symptômes

- **Mémoire TFE_Version7.docx**, sections :
  - « Les signes de danger » ;
  - « Les principales complications obstétricales » ;
  - « Le système respiratoire » ;
  - « Conception et intégration du système expert ».

Les 10 champs ci-dessous sont les seuls utilisés par l’application mobile. Aucun nouveau symptôme n’est introduit.

| Champ application | Libellé application | Signe équivalent dans le mémoire |
|---|---|---|
| `pertesSang` | Pertes de sang | Hémorragies génitales |
| `cephaleesSeveres` | Maux de tête sévères | Céphalées sévères du syndrome pré-éclamptique |
| `troublesVisuels` | Vision floue, points lumineux | Phosphènes, vision floue |
| `oedemesBrutaux` | Gonflement soudain du visage ou des mains | Œdèmes profus d’apparition brutale |
| `pertesEau` | Perte des eaux | Rupture prématurée des membranes |
| `douleursAbdominales` | Douleurs abdominales intenses | Douleurs abdominales intenses |
| `mouvementsFoetauxDiminues` | Diminution des mouvements du bébé | Diminution/disparition des mouvements fœtaux |
| `fievre` | Fièvre élevée | Fièvre élevée, risque infectieux |
| `dyspnee` | Difficultés à respirer | Dyspnée aiguë |
| `contractions` | Contractions | Contractions / menace d’accouchement prématuré |

## Ce que la source Merck apporte

La page Merck décrit les **adaptations physiologiques normales** de la grossesse. Elle ne fournit pas directement de seuils de triage pour ces 10 signes. Elle permet toutefois de distinguer ce qui est attendu de ce qui ne l’est pas :

- Durée : 266 jours à partir de la conception, 280 jours à partir du premier jour des dernières règles ; un accouchement jusqu’à 3 semaines avant ou 2 semaines après la date prévue est considéré comme normal ; avant 37 SA = prématuré, après 42 SA = post-terme.
- Cardiovasculaire : débit cardiaque +30 à 50 % dès 6 semaines, pic entre 16 et 28 semaines ; tachycardie légère attendue ; pression artérielle qui baisse au 2ᵉ trimestre puis peut remonter au 3ᵉ ; sensibilité à la position après 30 semaines.
- Hématologique : volume plasmatique +50 % contre masse globulaire +25 %, d’où une anémie dilutionnelle ; leucocytes 9 000–12 000/µL ; besoins en fer augmentés.
- Urinaire : débit de filtration glomérulaire +30 à 50 %, urée et créatinine plus basses, hydro-urétère possible, position latérale gauche favorable.
- Respiratoire : volume courant et ventilation-minute augmentés, consommation d’oxygène +20 %, dyspnée légère à l’effort courante, congestion nasale possible.
- Endocrine : l’aldosterone et le cortisol contribuent à la rétention d’eau ; les effets thyroid-like peuvent simuler une hyperthyroïdie, mais la vraie hyperthyroïdie est rare (0,08 %).
- Digestif et cutané : constipation, brûlures, melasma, ligne brune et angiomes stellaires sont décrits comme des modifications courantes, non des signes d’alerte.

**Conséquence pour le système expert :** les règles ci-dessous ne transforment pas ces adaptations normales en alertes. Elles s’appuient sur le mémoire pour les signes de danger et sur Merck pour préciser le contexte physiologique et éviter les faux positifs.

## Format de conversion

Chaque règle doit devenir un objet de la forme :

```txt
{
  "id": "<identifiant>",
  "niveau": "ROUGE ou ORANGE",
  "conditions": [{ "champ": "<champ>", "egaleA": true }],
  "explication": "<texte affiché à la patiente et au médecin>"
}
```

Toutes les conditions utilisent `egaleA: true`. Aucune règle n’utilise `negation`. Le moteur applique le chaînage avant et retient le niveau le plus élevé. Si aucune règle n’est déclenchée, le niveau par défaut est **VERT** avec le texte : « Aucun signe de danger signalé. »

## Conseil d’orientation

En plus du niveau et des explications, le moteur renvoie un **conseil d’orientation** affiché à la patiente. Ce conseil ne dépend pas de l’existence d’un médecin lié : il garantit une conduite à tenir même lorsque le compte n’est rattaché à aucun praticien.

| Niveau | Conseil renvoyé |
|---|---|
| ROUGE | Rendez-vous immédiatement aux urgences obstétricales de l’hôpital le plus proche, ou appelez les secours. N’attendez pas. |
| ORANGE | Contactez votre médecin ou la maternité dans la journée. En cas d’aggravation ou de doute, rendez-vous à l’hôpital. |
| VERT | Aucun signe de danger immédiat n’a été détecté. Surveillez l’évolution et parlez-en à votre médecin lors de la prochaine consultation. |
| NON_EVALUE | En cas de doute ou de signe inhabituel, rendez-vous à l’hôpital le plus proche. |

La liaison médecin–patiente ne conditionne que la **notification** du médecin. La réponse de l’API expose donc `conseilAlerte` (conduite à tenir) et `medecinLie` (true/false) : l’application mobile adapte le message final sans jamais annoncer une transmission qui n’a pas eu lieu.

---

# Les 20 règles

## 1. `hemorragie_isolee`

- **Niveau :** ROUGE
- **SI :** `pertesSang = true`
- **ALORS :** « Saignement génital signalé. Chez une femme enceinte, ce signe n’est pas une adaptation physiologique attendue et doit être évalué rapidement. »
- **Justification :** Merck décrit les modifications normales du débit utéro-placentaire, mais aucun saignement génital physiologique ; le mémoire classe les hémorragies génitales parmi les signes de danger (fausse couche, grossesse extra-utérine, placenta prævia, hématome rétro-placentaire).

## 2. `rupture_membranes`

- **Niveau :** ROUGE
- **SI :** `pertesEau = true`
- **ALORS :** « Perte des eaux signalée. Une rupture des membranes doit être évaluée en urgence, en particulier avant le terme. »
- **Justification :** Merck précise qu’un accouchement avant 37 SA est prématuré ; le mémoire classe la rupture prématurée des membranes comme un indicateur majeur.

## 3. `douleurs_abdominales_intenses`

- **Niveau :** ROUGE
- **SI :** `douleursAbdominales = true`
- **ALORS :** « Douleurs abdominales intenses signalées. Ce signe peut traduire une complication placentaire ou une menace d’accouchement prématuré. »
- **Justification :** Merck décrit des troubles digestifs bénins (constipation, brûlures) mais pas des douleurs intenses ; le mémoire classe ces douleurs comme un signe d’alerte majeur.

## 4. `diminution_mouvements_foetaux`

- **Niveau :** ROUGE
- **SI :** `mouvementsFoetauxDiminues = true`
- **ALORS :** « Diminution des mouvements du bébé signalée. Ce changement peut traduire une souffrance fœtale et nécessite un avis médical rapide. »
- **Justification :** Merck indique que le flux utéro-placentaire doit atteindre environ 1 L/min à terme ; le mémoire associe la diminution des mouvements à une hypoxie ou une souffrance fœtale.

## 5. `fievre_elevee`

- **Niveau :** ROUGE
- **SI :** `fievre = true`
- **ALORS :** « Fièvre élevée signalée. Chez la femme enceinte, elle peut révéler une infection urinaire, une chorioamniotite ou un syndrome infectieux plus grave. »
- **Justification :** Merck note une leucocytose modérée habituelle (9 000–12 000/µL) et une leucocytose marquée pendant le travail, mais pas de fièvre physiologique ; le mémoire classe la fièvre élevée comme signe infectieux critique.

## 6. `dyspnee_aigue`

- **Niveau :** ROUGE
- **SI :** `dyspnee = true`
- **ALORS :** « Difficulté à respirer signalée. Une dyspnée aiguë est un signe critique qui nécessite une évaluation médicale rapide. »
- **Justification :** Merck décrit une dyspnée légère à l’effort comme courante et une consommation d’oxygène +20 % ; le mémoire classe la dyspnée aiguë comme un signe d’alerte critique. Le champ binaire de l’application ne permet pas de distinguer l’effort d’une dyspnée aiguë, donc tout signalement est traité comme prioritaire.

## 7. `cephalees_severes_isolees`

- **Niveau :** ORANGE
- **SI :** `cephaleesSeveres = true`
- **ALORS :** « Céphalées sévères signalées isolément. À surveiller : elles peuvent précéder un syndrome pré-éclamptique. »
- **Justification :** Merck décrit des effets thyroid-like (palpitations, sueurs, instabilité émotionnelle) mais pas des céphalées sévères physiologiques ; le mémoire les rattache au syndrome pré-éclamptique.

## 8. `troubles_visuels_isoles`

- **Niveau :** ORANGE
- **SI :** `troublesVisuels = true`
- **ALORS :** « Troubles de la vision signalés isolément (vision floue, points lumineux). À surveiller : ils peuvent accompagner un syndrome pré-éclamptique. »
- **Justification :** Aucune modification visuelle n’est décrite comme normale dans la source Merck ; le mémoire cite explicitement phosphènes et vision floue dans le syndrome pré-éclamptique.

## 9. `oedemes_brutaux_isoles`

- **Niveau :** ORANGE
- **SI :** `oedemesBrutaux = true`
- **ALORS :** « Gonflement soudain du visage ou des mains signalé. À surveiller : une apparition brutale n’est pas un œdème physiologique habituel. »
- **Justification :** Merck explique que l’aldosterone et le cortisol contribuent aux œdèmes de la grossesse, mais le mémoire précise que les œdèmes du syndrome pré-éclamptique sont **profus et d’apparition brutale**.

## 10. `contractions_isolees`

- **Niveau :** ORANGE
- **SI :** `contractions = true`
- **ALORS :** « Contractions signalées. Si elles surviennent avant 37 semaines, elles peuvent évoquer une menace d’accouchement prématuré. »
- **Justification :** Merck définit le caractère prématuré avant 37 SA et la normalité d’un accouchement jusqu’à 3 semaines avant la date prévue ; le mémoire retient la menace d’accouchement prématuré comme complication.

## 11. `preeclampsie_cephalees_vision`

- **Niveau :** ROUGE
- **SI :** `cephaleesSeveres = true` **ET** `troublesVisuels = true`
- **ALORS :** « Céphalées sévères associées à des troubles visuels : tableau évocateur d’un syndrome pré-éclamptique. »
- **Justification :** Merck décrit la baisse tensionnelle du 2ᵉ trimestre puis le retour de la pression artérielle au 3ᵉ ; le mémoire associe céphalées et troubles visuels à la pré-éclampsie.

## 12. `preeclampsie_oedemes_cephalees`

- **Niveau :** ROUGE
- **SI :** `oedemesBrutaux = true` **ET** `cephaleesSeveres = true`
- **ALORS :** « Œdèmes brutaux associés à des céphalées sévères : tableau évocateur d’un syndrome pré-éclamptique. »
- **Justification :** Merck relie les hormones surrénaliennes à la rétention d’eau ; le mémoire associe œdèmes brutaux et céphalées au syndrome pré-éclamptique.

## 13. `preeclampsie_oedemes_vision`

- **Niveau :** ROUGE
- **SI :** `oedemesBrutaux = true` **ET** `troublesVisuels = true`
- **ALORS :** « Œdèmes brutaux associés à des troubles visuels : tableau évocateur d’un syndrome pré-éclamptique. »
- **Justification :** Même croisement que la règle 12, avec atteinte visuelle ; le mémoire décrit la triade céphalées, troubles visuels et œdèmes comme le syndrome pré-éclamptique.

## 14. `hemorragie_avec_douleurs`

- **Niveau :** ROUGE
- **SI :** `pertesSang = true` **ET** `douleursAbdominales = true`
- **ALORS :** « Saignement associé à des douleurs abdominales intenses : risque d’hématome rétro-placentaire ou de complication placentaire. »
- **Justification :** Merck souligne l’importance de la circulation utéro-placentaire ; le mémoire rapproche hémorragies et anomalies d’insertion ou de décollement placentaire.

## 15. `hemorragie_avec_contractions`

- **Niveau :** ROUGE
- **SI :** `pertesSang = true` **ET** `contractions = true`
- **ALORS :** « Saignement associé à des contractions : risque d’hémorragie obstétricale ou de travail prématuré. À évaluer en urgence. »
- **Justification :** Merck définit le seuil de prématurité à 37 SA ; le mémoire classe l’association saignement/contractions parmi les situations à risque maternofœtal.

## 16. `rupture_membranes_avec_contractions`

- **Niveau :** ROUGE
- **SI :** `pertesEau = true` **ET** `contractions = true`
- **ALORS :** « Perte des eaux associée à des contractions : tableau de rupture des membranes avec mise en travail potentielle. »
- **Justification :** Merck précise les limites de terme ; le mémoire associe rupture prématurée des membranes et menace d’accouchement prématuré.

## 17. `rupture_membranes_avec_douleurs`

- **Niveau :** ROUGE
- **SI :** `pertesEau = true` **ET** `douleursAbdominales = true`
- **ALORS :** « Perte des eaux associée à des douleurs abdominales intenses : risque de complication placentaire ou de travail prématuré. »
- **Justification :** Le mémoire regroupe rupture des membranes et douleurs intenses comme indicateurs majeurs ; Merck rappelle que l’accouchement avant 37 SA est prématuré.

## 18. `souffrance_foetale_avec_douleurs`

- **Niveau :** ROUGE
- **SI :** `mouvementsFoetauxDiminues = true` **ET** `douleursAbdominales = true`
- **ALORS :** « Diminution des mouvements du bébé associée à des douleurs abdominales intenses : suspicion de souffrance fœtale ou d’anomalie placentaire. »
- **Justification :** Merck indique l’augmentation du débit utéro-placentaire jusqu’à environ 1 L/min à terme ; le mémoire associe ces deux signes à une hypoxie fœtale et à une complication placentaire.

## 19. `infection_avec_contractions`

- **Niveau :** ROUGE
- **SI :** `fievre = true` **ET** `contractions = true`
- **ALORS :** « Fièvre associée à des contractions : risque de chorioamniotite ou de déclenchement d’un travail prématuré. »
- **Justification :** Merck décrit la stase et la dilatation urétérale qui prédisposent aux infections urinaires ; le mémoire relie les syndromes infectieux au travail prématuré et à la chorioamniotite.

## 20. `infection_respiratoire`

- **Niveau :** ROUGE
- **SI :** `fievre = true` **ET** `dyspnee = true`
- **ALORS :** « Fièvre associée à une difficulté à respirer : risque d’infection grave ou de détresse respiratoire. »
- **Justification :** Merck rapporte une consommation d’oxygène +20 % et une dyspnée légère courante à l’effort ; le mémoire classe l’association fièvre et dyspnée aiguë parmi les signes infectieux et respiratoires critiques.

---

## Notes d’intégration

- Les règles 1 à 6 et 11 à 20 sont **ROUGE** ; les règles 7 à 10 sont **ORANGE**.
- Le niveau final est donc ROUGE dès qu’une règle ROUGE est déclenchée, même si une règle ORANGE l’est aussi.
- Les explications sont courtes, bienveillantes et non diagnostiques : elles indiquent un niveau de risque préliminaire et orientent vers une consultation.
- Aucune règle n’utilise les antécédents, la tension, la glycémie ou les résultats d’examens : conformément au mémoire, ces données relèvent du suivi clinique du professionnel de santé et ne sont pas des entrées du moteur d’inférence.
- Si tu veux garder exactement la structure de l’ancien `baseConnaissance.json`, il suffit de convertir chaque bloc ci-dessus en objet avec les quatre clés `id`, `niveau`, `conditions`, `explication`.
