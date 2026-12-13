# API Suivi Grossesse

API Express + Prisma (PostgreSQL) pour le système de suivi prénatal.

## Démarrage

```bash
npm install
npx prisma migrate deploy
npx prisma generate
npm start
```

Créer un administrateur :

```bash
npx tsx src/scripts/create-admin.js email@exemple.com MotDePasse123
```

## Chatbot RAG

Le corpus OMS (`src/chatbot/corpus/oms_recommandations.json`) est découpé en segments de 400 à 600 caractères avec 80 caractères de chevauchement, puis vectorisé et stocké dans la table `DocumentChatbot` (champ `chunks`). L'index de recherche est construit depuis la base, sans fichier de connaissances côté mobile. La synthèse complète est dans `docs/base_documentaire_OMS.md`.

Peupler ou rafraîchir la base documentaire :

```bash
npm run vectoriser:documents
```

Pour utiliser exactement le modèle `all-MiniLM-L6-v2` prévu par le mémoire, installer la dépendance optionnelle :

```bash
npm install
```

Le modèle est alors chargé depuis `@huggingface/transformers` (premier lancement : téléchargement du modèle). Sans ce paquet, l'API utilise une vectorisation lexicale déterministe de repli afin de rester opérationnelle hors ligne.

La variable `CHATBOT_EMBEDDING_MODEL` permet de remplacer le modèle utilisé. L'administrateur peut également ajouter, modifier, activer, supprimer ou re-vectoriser les documents depuis `/admin/documents` dans la plateforme web (API `/api/admin/documents`).

## Principales fonctionnalités

- Authentification par rôle (patiente, médecin, administrateur) et validation des comptes médecins.
- Dossier prénatal : antécédents, paramètres de consultation, mesures préventives, résultats de laboratoire et d'échographie, accouchement et suivi à la maternité.
- Système expert à chaînage avant (`VERT` / `ORANGE` / `ROUGE`) avec explications et conseil d’orientation (hôpital), y compris sans médecin lié.
- Alertes visibles uniquement par la patiente et le médecin lié.
- Chatbot extractif avec références documentaires et redirection vers le formulaire de symptômes.
- Recommandations OMS (8 contacts prénatals), rendez-vous et référentiels administrables.
- Journal d'activité des actions sensibles.

## Déploiement gratuit

Le projet est prêt pour un déploiement sur **Render + Neon** : le fichier
`render.yaml` décrit le service, et `npm run start:prod` applique les migrations
Prisma avant de démarrer l'API. La procédure complète (base, variables
d'environnement, création de l'administrateur et du chatbot) est décrite dans
le guide `DEPLOIEMENT.md` fourni à la racine du dépôt.
