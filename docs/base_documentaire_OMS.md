# Base documentaire du chatbot — recommandations OMS sur les soins prénatals

## 1. Source et périmètre

**Document de référence :** `C:\Users\Clémence\Documents\MESCOURS\Memoire\Ressources\OMS Recommandations.pdf`

- Organisation mondiale de la Santé, *Recommandations de l'OMS concernant les soins prénatals pour que la grossesse soit une expérience positive* [WHO recommendations on antenatal care for a positive pregnancy experience], Genève, OMS, 2017.
- ISBN 978-92-4-254991-1 — licence **CC BY-NC-SA 3.0 IGO**.
- 180 pages. Citation et clause de non-responsabilité de traduction reproduites dans la publication d'origine.

### Sections retenues

Seules les sections directement utiles aux réponses du chatbot ont été conservées :

| Pages PDF | Section | Contenu retenu |
|---|---|---|
| 11–12 | Résumé d'orientation — introduction et méthodes | Définition des soins prénatals, expérience positive, méthode GRADE/CERQual/DECIDE |
| 13–18 | Tableau 1 — liste récapitulative | Les **49 recommandations** classées A (nutrition), B (évaluation mère/fœtus), C (prévention), D (signes cliniques courants), E (système de santé) |
| 132–134 | Chapitre 4 — modèle OMS 2016 | Les **8 contacts** (12, 20, 26, 30, 34, 36, 38, 40 SA), la communication à chaque contact, l'échographie précoce avant 24 SA |

Les références bibliographiques, annexes, remerciements, tableaux GRADE et détails de mise en œuvre propres aux décideurs ont été écartés : ils n'apportent pas d'élément de réponse pour une patiente.

**Corpus retenu : 3 documents, 50 169 caractères.**

---

## 2. Nettoyage

Appliqué avant découpage (`src/chatbot/corpus/oms_recommandations.json`) :

- suppression des en-têtes et pieds de page répétés (« Recommandations de l'OMS… », numéros de page romains ou arabes) ;
- normalisation des espaces insécables, fines, des ligatures `ﬁ`/`ﬂ` et du trait d'union non cassant ;
- suppression des marqueurs de notes de bas de page isolés en début de ligne ;
- fusion des lignes et des blancs redondants, conservation des accents, de la ponctuation et des codes de recommandation (`A.1.1`, `B.2.4`, `E.7`, …) ;
- ajout du numéro de page source dans le champ `source` de chaque document pour traçabilité.

Aucune reformulation du contenu médical : les segments sont des extraits littéraux de la publication.

---

## 3. Découpage en segments

Paramètres (`src/chatbot/chunking.js`) :

| Paramètre | Valeur |
|---|---|
| Taille minimale | 400 caractères |
| Taille cible | 500 caractères |
| Taille maximale | 600 caractères |
| Chevauchement | 80 caractères |
| Pas entre deux segments | 520 caractères |

L'algorithme découpe sur une frontière de phrase lorsque c'est possible, sans jamais dépasser 600 caractères ni créer de trou entre deux segments. Le dernier segment est recalé sur la fin du texte pour garantir une taille minimale de 400 caractères.

**Résultat mesuré en base après vectorisation :** 94 segments (17 + 54 + 23), longueurs comprises entre 520 et 600 caractères, **aucun segment hors limites**.

Chaque segment est stocké avec :

```json
{
  "index": 0,
  "texte": "...",
  "longueur": 578,
  "modele": "Xenova/all-MiniLM-L6-v2",
  "dimensions": 384,
  "vecteur": [0.012, -0.031, "..."]
}
```

---

## 4. Vectorisation

- **Modèle :** `all-MiniLM-L6-v2` (`Xenova/all-MiniLM-L6-v2`), exécuté localement sur la machine de développement via `@huggingface/transformers` (quantification `q8`, `pooling: "mean"`, vecteurs normalisés, **384 dimensions**).
- La variable d'environnement `CHATBOT_EMBEDDING_MODEL` permet de remplacer le modèle. Une seconde source (`onnx-community/all-MiniLM-L6-v2-ONNX`) est essayée automatiquement.
- **Repli hors ligne :** si le modèle ne peut pas être chargé, un vecteur lexical déterministe à 128 dimensions (hachage FNV-1a + bigrammes DJB2, normalisation L2) prend le relais. Le champ `modele` du segment identifie toujours le mode utilisé, ce qui évite de comparer des vecteurs de modèles différents.
- Le vecteur porte sur `"{titre du document}. {texte du segment}"` afin de conserver le contexte documentaire.

Commande de génération :

```bash
npm install                       # inclut @huggingface/transformers (dépendance optionnelle)
npm run vectoriser:documents
```

Le script `src/scripts/vectoriserDocuments.js` lit le corpus, découpe, vectorise et enregistre les trois documents dans la base. Il est idempotent : relancer la commande met à jour les documents existants et incrémente leur version.

---

## 5. Stockage centralisé

Les vecteurs ne sont plus recalculés à partir d'un fichier JSON local au démarrage : ils sont persistés dans la base de données du système, dans le champ `chunks` (JSONB) du modèle Prisma `DocumentChatbot` :

```prisma
model DocumentChatbot {
  id        String   @id @default(uuid())
  titre     String
  source    String
  contenu   String
  chunks    Json
  version   Int      @default(1)
  actif     Boolean  @default(true)
  updatedAt DateTime @updatedAt
  createdAt DateTime @default(now())
}
```

Aucune migration supplémentaire n'était nécessaire : le champ `chunks` existait déjà mais n'était jamais utilisé par l'application.

`src/chatbot/documentsStore.js` centralise :

- la lecture des documents **actifs** et la construction paresseuse de l'index en mémoire ;
- la réutilisation des vecteurs stockés lorsque le modèle correspond au mode courant, sinon leur recalcul à la volée ;
- l'invalidation de l'index à chaque création, modification, activation ou suppression ;
- les opérations CRUD et de re-vectorisation appelées par l'API admin.

`src/chatbot/recherche.js` ne lit plus `documents.json` : `rechercherSegments()` interroge l'index construit depuis la base, calcule la similarité cosinus, filtre les scores ≤ 0,02 et retourne au plus 3 segments. `generation.js` reste extractif, mais le contenu renvoyé à la patiente ne contient aucune référence documentaire : les sources sont transmises séparément au serveur pour être enregistrées avec le message.

**Conséquence :** l'application mobile n'a aucun fichier de connaissances à embarquer. Une mise à jour des connaissances se fait côté serveur et profite immédiatement à tous les clients.

---

## 6. Gestion par l'administrateur

### API (protégée par `authMiddleware` + `requireRole("ADMIN")`)

| Verbe | Route | Effet |
|---|---|---|
| GET | `/api/admin/documents` | Liste les documents (chunks, version, modèles, statut) |
| POST | `/api/admin/documents` | Crée un document, le découpe et le vectorise |
| PUT | `/api/admin/documents/:id` | Modifie le document et le re-vectorise |
| PATCH | `/api/admin/documents/:id/toggle-active` | Active/désactive un document |
| POST | `/api/admin/documents/:id/vectoriser` | Recalcule les vecteurs d'un document |
| POST | `/api/admin/documents/revectoriser` | Re-vectorise toute la base |
| DELETE | `/api/admin/documents/:id` | Supprime un document |

Chaque opération est journalisée dans `JournalActivite`.

### Plateforme web

- Nouvelle route `/admin/documents`, protégée comme les autres pages admin.
- Nouvelle entrée « Base documentaire » dans la navigation latérale et dans les accès rapides du tableau de bord.
- Page `src/pages/AdminDocumentsPage.jsx` : ajout d'un document (titre, source, contenu), édition, activation, re-vectorisation unitaire ou globale, suppression.

---

## 7. Vérification

Contrôles à effectuer après déploiement :

1. `npm run vectoriser:documents` : aucun segment hors de la plage 400–600 caractères, trois documents actifs en base.
2. `GET /api/admin/documents` avec un token ADMIN : présence des trois documents et de leurs vecteurs.
3. `POST /api/patiente/chatbot/message` avec une question sur le nombre de consultations : la réponse ne contient aucune référence documentaire, tandis que le champ `sources` du message enregistré en base conserve la référence OMS.
4. Modifier un document depuis `/admin/documents`, puis reposer la question : la réponse reflète la nouvelle version sans redémarrage du backend.

---

## 8. Limites connues

- La génération reste **extractive** : le chatbot cite des phrases des recommandations, il ne formule pas de nouveau raisonnement clinique.
- Le corpus est limité aux sections patientes du document OMS 2017 ; les mises à jour de l'OMS postérieures doivent être ajoutées via l'interface admin.
- Le passage d'un mode de vectorisation à l'autre (neural ↔ lexical) déclenche un recalcul des vecteurs en mémoire ; les vecteurs stockés conservent leur `modele` d'origine jusqu'à une re-vectorisation explicite.
- Aucun test automatisé n'a encore été ajouté au backend (`npm test` reste le script par défaut).
