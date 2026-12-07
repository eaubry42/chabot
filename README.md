# StockFlow

Application Expo / React Native de gestion des stocks, commandes, fournisseurs et établissements, avec authentification Supabase.

## Prérequis

- Node.js compatible avec Expo SDK 58
- npm
- Compte Supabase
- Expo Go ou un appareil Android/iOS

## 1. Installer les dépendances

Depuis la racine du projet :

```bash
npm install
```

## 2. Créer le projet Supabase

1. Connectez-vous à [Supabase](https://supabase.com/dashboard).
2. Créez un nouveau projet.
3. Attendez que la base PostgreSQL soit disponible.

## 3. Configurer les variables d’environnement

Copiez le fichier d’exemple :

```bash
cp .env.example .env
```

Puis renseignez le fichier `.env` :

```env
EXPO_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=votre_cle_publique_supabase
```

Les valeurs se trouvent dans **Supabase Dashboard → Project Settings → API** :

- **Project URL** pour `EXPO_PUBLIC_SUPABASE_URL`.
- **Publishable key** ou ancienne **anon key** pour `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

Ne mettez jamais de clé `service_role` dans l’application Expo.

## 4. Initialiser la base de données

Dans Supabase :

1. Ouvrez **SQL Editor**.
2. Cliquez sur **New query**.
3. Copiez le contenu du fichier `supabase/schema.sql`.
4. Exécutez la requête avec **Run**.
5. Dans une nouvelle requête, copiez ensuite le contenu de `supabase/rls.sql`.
6. Exécutez aussi cette migration avec **Run**.

Le script principal crée notamment :

- les catégories, fournisseurs, articles et mouvements de stock ;
- les commandes et lignes de commande ;
- les organisations et profils utilisateurs ;
- les politiques RLS isolant les données par établissement ;
- le trigger de création automatique du profil lors d’une inscription.

L’espace Commandes permet de créer une commande à valider, de la valider avant son envoi au fournisseur, puis de la marquer comme envoyée et réceptionnée. Les commandes reçues ou annulées restent consultables dans l’historique. La réception ajoute automatiquement les quantités commandées au stock et crée les mouvements correspondants.

Après une mise à jour de l’application, exécutez de nouveau `supabase/rls.sql` dans le SQL Editor Supabase pour ajouter les nouveaux statuts et fonctions de commandes. Les commandes existantes associées à un fournisseur seront rattachées à son établissement lors de cette migration.

> Important : `schema.sql` est le script d’initialisation. Pour une base déjà initialisée, ne le réexécutez pas ; appliquez les évolutions avec `rls.sql`, qui recrée ses politiques connues.

## 5. Activer l’inscription par email

Dans Supabase :

1. Ouvrez **Authentication → Providers**.
2. Activez le fournisseur **Email**.
3. Configurez ensuite **Authentication → URL Configuration** si vous souhaitez utiliser les liens de confirmation.

Pour tester rapidement, vous pouvez désactiver temporairement **Confirm email** dans les paramètres du fournisseur Email.

## 6. Démarrer l’application

Redémarrez Expo après toute modification du fichier `.env` :

```bash
npx expo start -c
```

Puis choisissez une plateforme :

```bash
npx expo start --android
npx expo start --ios
npx expo start --web
```

Dans Expo Go, vous pouvez aussi lancer `npx expo start` puis scanner le QR code affiché.

## 7. Vérifier l’installation

Une fois l’application démarrée :

1. Ouvrez l’écran de création de compte.
2. Renseignez le nom complet, l’établissement, l’email et le mot de passe.
3. Confirmez éventuellement l’adresse email selon la configuration Supabase.
4. Connectez-vous.
5. Vérifiez que l’application ouvre le tableau de bord.

## Commandes utiles

### Contrôler les types TypeScript

```bash
npm run typecheck
```

ou :

```bash
npx tsc --noEmit
```

### Vérifier le lint

```bash
npm run lint
```

ou :

```bash
npx expo lint
```

### Diagnostiquer les dépendances Expo

```bash
npx expo-doctor
```

### Corriger les versions de dépendances Expo

```bash
npx expo install --fix
```

### Redémarrer Expo avec le cache vidé

```bash
npx expo start -c
```

## Architecture rapide

```text
app/
  _layout.tsx       Protection globale des routes
  login.tsx         Connexion
  signup.tsx        Inscription
  (tabs)/           Navigation principale
lib/
  auth.tsx          Fournisseur d’authentification React
  supabase.ts       Client Supabase et persistance de session
supabase/
  schema.sql        Schéma PostgreSQL, trigger et RLS
.env                 Configuration locale Supabase
```

## Sécurité

- Ne commitez jamais une clé `service_role`.
- Ne publiez pas vos identifiants Supabase si vous utilisez une clé secrète.
- Gardez RLS activé sur les tables contenant des données utilisateur.
- Ajoutez les tables nouvellement créées aux politiques RLS avant leur utilisation.
- Le fichier `.env` ne doit pas être partagé ou publié.

## Dépannage

### « Supabase is not configured »

Vérifiez que `.env` existe à la racine du projet et que les deux variables commencent bien par `EXPO_PUBLIC_`.

### La session ne persiste pas

Vérifiez que `expo-secure-store` est installé et redémarrez l’application avec :

```bash
npx expo start -c
```

### Erreur sur les politiques RLS

Exécutez le schéma SQL après avoir créé les tables, puis vérifiez que l’utilisateur possède un profil avec un `organization_id` valide.

### Erreur de table ou permission après inscription

Dans Supabase, vérifiez :

- que le trigger `on_auth_user_created` existe ;
- que les tables ont une colonne `organization_id` ;
- que RLS est activé ;
- que les politiques correspondent bien à votre organisation.
