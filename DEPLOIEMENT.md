# Déploiement gratuit — Mzazi

Objectif : rendre l'application accessible publiquement, sans carte bancaire,
avec quatre briques gratuites et **trois dépôts GitHub séparés** :

| Dépôt | Service gratuit | Rôle |
|---|---|---|
| `mzazi-backend` | **Render** (Web Service gratuit) + **Neon** | API Express/Prisma et base PostgreSQL |
| `mzazi-web` | **Netlify** | Interface web médecin/admin (React/Vite) |
| `mzazi-mobile` | **Netlify** (PWA) + **EAS Build** (APK) | Application patiente, web installable et Android |

> Le service Render gratuit s'endort après une quinzaine de minutes sans trafic.
> La première requête suivante peut prendre 30 à 60 secondes. C'est normal.

Adresses prévues (à adapter si les noms sont déjà pris) :

- API : `https://mzazi-api.onrender.com/api`
- Web : `https://mzazi-web.netlify.app`
- Mobile PWA : `https://mzazi-mobile.netlify.app`

---

## 1. Créer la base de données sur Neon

1. Créer un compte gratuit sur <https://neon.tech>.
2. Créer un projet PostgreSQL, par exemple `mzazi`, dans la région la plus proche.
3. Copier la **chaîne de connexion** affichée (bouton *Connect*), de la forme :

   ```text
   postgresql://utilisateur:motdepasse@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require
   ```

4. La conserver : elle servira de variable `DATABASE_URL`.

> Utiliser la connexion **directe** (sans `-pooler`) : les migrations Prisma sont
> ainsi exécutées sans limitation de connexion.

---

## 2. Publier les trois projets sur GitHub

Les trois dossiers sont **déjà initialisés en dépôts Git** avec un commit
« version deployable ». Il reste à créer trois dépôts **publics** sur
<https://github.com/new>, **sans** README ni `.gitignore` (pour éviter un
premier commit en conflit) :

- `mzazi-backend`
- `mzazi-web`
- `mzazi-mobile`

Puis pousser chaque projet (remplacer `VOTRE_COMPTE`) :

### 2a. Backend

```powershell
cd C:\dev\suivi-grossesse-backend
git remote add origin https://github.com/VOTRE_COMPTE/mzazi-backend.git
git push -u origin main
```

### 2b. Web

```powershell
cd C:\dev\suivi-grossesse-web
git remote add origin https://github.com/VOTRE_COMPTE/mzazi-web.git
git push -u origin main
```

### 2c. Mobile

```powershell
cd C:\dev\suivi-grossesse-mobile
git remote add origin https://github.com/VOTRE_COMPTE/mzazi-mobile.git
git push -u origin main
```

> Si un remote existe déjà : `git remote set-url origin <url>`.
> Les fichiers `.env`, `node_modules/`, `dist/`, `.expo/` et le client Prisma
> généré sont déjà exclus par les fichiers `.gitignore` de chaque projet.

---

## 3. Déployer l'API sur Render

1. Créer un compte sur <https://render.com> (connexion GitHub possible).
2. **New → Blueprint**, choisir le dépôt `mzazi-backend`.
3. Render détecte `render.yaml` à la racine et propose le service `mzazi-api`.
4. Renseigner `DATABASE_URL` avec la chaîne Neon copiée à l'étape 1.
5. Appliquer. Render exécute automatiquement :

   ```text
   npm ci --include=dev --omit=optional && npx prisma generate
   npx prisma migrate deploy && npm start
   ```

6. Vérifier que `https://mzazi-api.onrender.com/` renvoie bien
   `{"message":"API Suivi Grossesse - opérationnelle"}`.

### Si le Blueprint n'est pas proposé

Créer manuellement un **Web Service** depuis `mzazi-backend` :

| Champ | Valeur |
|---|---|
| Root Directory | *(laisser vide)* |
| Runtime | Node |
| Build Command | `npm ci --include=dev --omit=optional && npx prisma generate` |
| Start Command | `npx prisma migrate deploy && npm start` |
| Plan | Free |

Variables d'environnement :

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | chaîne Neon |
| `JWT_SECRET` | chaîne aléatoire longue (Render peut la générer) |
| `NODE_ENV` | `production` |
| `CHATBOT_EMBEDDING_MODE` | `lexical` |
| `SMTP_HOST` | serveur SMTP (ex. `smtp-relay.brevo.com`) |
| `SMTP_PORT` | `587` (ou `465` si `SMTP_SECURE=true`) |
| `SMTP_SECURE` | `false` pour 587, `true` pour 465 |
| `SMTP_USER` | identifiant SMTP |
| `SMTP_PASS` | mot de passe/clé SMTP |
| `SMTP_FROM` | expéditeur affiché (ex. `Mzazi <no-reply@...>`) |

Sans ces variables SMTP, les rappels de rendez-vous et les e-mails d'alerte rouge ne sont pas envoyés : le serveur l'enregistre seulement dans ses logs. Après les avoir ajoutées sur Render, redémarrez le service pour qu'elles soient prises en compte.

Pour recevoir une alerte rouge, la patiente doit aussi être liée à un médecin dont le compte contient une adresse e-mail valide.

---

## 4. Créer le compte administrateur

À faire **une seule fois**, après le premier déploiement de l'API.

### Option A — depuis le Shell Render

Dans le tableau de bord Render du service, ouvrir **Shell** puis :

```bash
npx tsx src/scripts/create-admin.js admin@mzazi.app "MotDePasseFort123!"
```

### Option B — depuis la machine locale

```powershell
cd C:\dev\suivi-grossesse-backend
$env:DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require"
npx prisma generate
npx prisma migrate deploy
npx tsx src/scripts/create-admin.js admin@mzazi.app "MotDePasseFort123!"
```

> Remplacer l'e-mail et le mot de passe. Ce compte sert à valider les médecins
> et à gérer les référentiels sur l'interface web.

### Peupler le chatbot (facultatif mais recommandé)

Toujours avec la même `DATABASE_URL`, et **le même mode de vectorisation que
l'API** :

```powershell
cd C:\dev\suivi-grossesse-backend
$env:DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require"
$env:CHATBOT_EMBEDDING_MODE="lexical"
npm run vectoriser:documents
```

---

## 5. Déployer l'interface web sur Netlify

1. Créer un compte sur <https://netlify.com> (connexion GitHub possible).
2. **Add new site → Import an existing project → GitHub**, choisir `mzazi-web`.
3. Conserver les valeurs proposées par `netlify.toml` :

   | Champ | Valeur |
   |---|---|
   | Base directory | *(laisser vide)* |
   | Build command | `npm ci && npm run build` |
   | Publish directory | `dist` |

4. Ajouter la variable d'environnement :

   ```text
   VITE_API_URL = https://mzazi-api.onrender.com/api
   ```

5. Déployer. `netlify.toml` gère déjà le build et la redirection des routes
   React vers `index.html`.

L'interface web permet aux **médecins** de s'inscrire (validation par
l'administrateur) et à l'**administrateur** de se connecter.

---

## 6. Déployer l'application mobile

### 6a. Version web PWA sur Netlify

1. **Add new site → Import an existing project**, choisir `mzazi-mobile`.
2. Conserver les valeurs proposées par `netlify.toml` :

   | Champ | Valeur |
   |---|---|
   | Base directory | *(laisser vide)* |
   | Build command | `npm ci && npx expo export --platform web` |
   | Publish directory | `dist` |

3. Variable d'environnement :

   ```text
   EXPO_PUBLIC_API_URL = https://mzazi-api.onrender.com/api
   ```

4. Déployer, puis partager l'adresse `https://mzazi-mobile.netlify.app`.
   Depuis le navigateur du téléphone, « Ajouter à l'écran d'accueil » installe
   l'application comme une application native légère.

### 6b. APK Android avec EAS Build

Prérequis : un compte gratuit sur <https://expo.dev>.

```powershell
cd C:\dev\suivi-grossesse-mobile
npm install -g eas-cli
eas login
eas init
eas build -p android --profile preview
```

- `eas init` ajoute automatiquement l'identifiant du projet dans `app.json`.
- Le profil `preview` produit un **APK installable** (distribution interne).
- À la fin, EAS affiche un lien et un QR code à partager.

> iOS : la compilation native nécessite un compte Apple Developer payant.
> Pour iPhone, utiliser la version PWA de l'étape 6a.

---

## 7. Vérification de bout en bout

1. **Patiente** : ouvrir la PWA mobile, créer un compte, démarrer une grossesse,
   déclarer des symptômes. Vérifier le niveau d'alerte et le conseil
   (« Que faire ? »).
2. **Médecin** : ouvrir le site web, créer un compte médecin (statut en attente).
3. **Administrateur** : se connecter avec le compte créé à l'étape 4, valider le
   médecin dans *Médecins*.
4. **Médecin** : se connecter, générer un code d'invitation, consulter l'alerte
   de la patiente après liaison.
5. **Chatbot** : poser une question dans la PWA mobile ; vérifier les sources.
6. **APK** : installer l'APK sur un Android et refaire une inscription patiente.

---

## 8. Mises à jour et coûts

- Chaque `git push` sur `main` redéploie automatiquement le service concerné.
- Coût actuel : **0 €**, dans les limites des offres gratuites.
- Limites à connaître :
  - Render gratuit : mise en veille après inactivité, 512 Mo de RAM.
  - Neon gratuit : quota de stockage et d'heures de calcul ; la base se met en
    veille mais se réveille automatiquement.
  - Netlify gratuit : quota mensuel de bande passante et de minutes de build.
  - EAS gratuit : nombre de builds mensuel limité et file d'attente.

## 9. Dépannage rapide

| Symptôme | Cause probable | Correction |
|---|---|---|
| L'API répond 500 au démarrage | `DATABASE_URL` absente ou invalide | Vérifier la variable Render et le `?sslmode=require` |
| Les écrans restent vides | Mauvaise `VITE_API_URL` / `EXPO_PUBLIC_API_URL` | Mettre l'URL complète terminée par `/api`, puis redéployer |
| Erreur CORS | Origine bloquée | L'API utilise `cors()` ouvert ; redéployer après modification |
| Connexion impossible après inscription médecin | Compte non validé | Se connecter en admin et valider le médecin |
| Chatbot sans sources | Base documentaire vide | Exécuter `npm run vectoriser:documents` |
| Migrations Prisma échouent | Connexion Neon pooler | Utiliser la connexion directe, sans `-pooler` |
| `npm ci` échoue : `Missing: @emnapi/… from lock file` | Dépendances optionnelles de Rolldown, lockfile généré sous Windows | `npm install`, puis commit du `package-lock.json` (les paquets `@emnapi/*` sont déjà épinglés) |
| `eas init` ne trouve pas le projet | Dépôt mobile non poussé / compte Expo | Se connecter avec `eas login`, puis relancer `eas init` |
