# AutoDesk — Phase 2 : réorganisation et module Moniteurs

Cette archive contient une copie du projet réorganisée. Elle ne contient pas `.env.local`, `.git`, `node_modules` ni `.next`.

## 1. Appliquer les fichiers

Avant l'extraction, depuis le dossier du projet local :

```powershell
git status
git switch -c phase-2-refactor-moniteurs
```

Si cette branche existe déjà, utiliser `git switch phase-2-refactor-moniteurs`.

1. Faire une sauvegarde locale du projet actuel.
2. Extraire cette archive dans un dossier temporaire.
3. Ouvrir le dossier `auto-desk` contenu dans l'archive.
4. Copier son contenu dans le dossier local `auto-desk` (fusionner les dossiers et remplacer les fichiers portant le même nom).
5. Ne pas remplacer, créer ni supprimer manuellement `.env.local`.
6. Ne pas remplacer le dossier `.git` du projet local.
7. Vérifier que les valeurs Supabase locales sont toujours présentes.

Les changements principaux :
- Actions Candidats séparées en `actions/create.js`, `actions/update.js` et `actions/delete.js`.
- Contrôle de rôle partagé dans `features/auth/server.js`.
- Utilitaires partagés dans `lib/utils/`.
- Composants `PageHeading`, `StatusBadge` et `FormField`.
- Nettoyage de l'ancien composant de désactivation des candidats et du fichier racine `admin.js`.
- Module Gérant > Moniteurs : liste, recherche, création/invitation, consultation, modification et suppression protégée.
- Espace Moniteur protégé et page de planning initiale.
- Sidebar partagée entre les espaces Gérant et Moniteur.
- Logo renommé et converti en vrai WebP.
- Police Inter locale via Fontsource.
- Documentation projet et `.env.example`.

## 2. Préparer Supabase pour le module Moniteurs

Dans le tableau de bord du bon projet Supabase :
1. Ouvrir SQL Editor.
2. Créer une nouvelle requête.
3. Copier et exécuter le contenu de `supabase/sql/moniteurs-setup.sql`.
4. Vérifier que la dernière requête retourne `true` pour les six contrôles de privilèges.

Le script :
- exige que `moniteurs.id`, `moniteurs.personne_id` et `seances_conduite.moniteur_id` existent déjà ;
- ajoute `numero_matricule`, `date_embauche` et `specialite` si absents ;
- attribue les matricules existants manquants ;
- configure une génération automatique de matricule `MON-AAAA-000001` ;
- active RLS sur `moniteurs` et réserve son accès au rôle serveur `service_role` ;
- accorde les privilèges serveur nécessaires sur `moniteurs`, `personnes`, `profils` et la lecture des séances.

Le script ne crée aucun utilisateur et ne modifie aucun dossier personnel existant.

## 3. Installer et lancer

À la racine du projet :

```powershell
npm install
npm run dev
```

Tester :
- `http://localhost:3000/gerant/moniteurs`
- `http://localhost:3000/gerant/moniteurs/nouveau`

Exécuter également :

```powershell
npm run lint
npm run build
```

## 4. Configuration e-mail

La création d'un moniteur utilise `inviteUserByEmail()` et redirige vers `/definir-mot-de-passe`.

Avec le service SMTP par défaut de Supabase, les restrictions d'envoi d'e-mails peuvent empêcher l'invitation à une adresse externe. Pour des inscriptions réelles à grande échelle, configurer un fournisseur SMTP personnalisé dans Supabase.

## 5. Tests fonctionnels recommandés

Utiliser une adresse e-mail de test autorisée par Supabase :
1. Créer un moniteur.
2. Vérifier les lignes créées dans `personnes`, `moniteurs` et `profils`.
3. Vérifier le matricule généré.
4. Consulter et modifier le dossier.
5. Vérifier que le compte Moniteur se connecte et arrive sur `/moniteur`.
6. Créer une séance de test attribuée au moniteur.
7. Vérifier que le planning du moniteur l'affiche.
8. Vérifier que la suppression est refusée lorsqu'une séance existe.
9. Pour un moniteur sans séance, tester la suppression définitive.

La suppression Auth et les suppressions PostgreSQL ne sont pas une transaction distribuée unique. En cas d'échec inattendu pendant une suppression, consulter le journal serveur et contrôler les lignes `profils`, `moniteurs`, `personnes` et `auth.users`.

## 6. Contrôles réalisés sur cette archive

- Vérification des imports locaux : aucune cible locale manquante détectée.
- Analyse syntaxique Node sur les fichiers `.js` et `.mjs` : réussie.
- Analyse syntaxique JSX avec le compilateur TypeScript installé dans l'environnement de préparation : réussie.
- `npm run lint` et `npm run build` n'ont pas pu être exécutés dans l'environnement de préparation car l'installation des dépendances a expiré. Ils doivent être exécutés sur la machine de développement après extraction.
