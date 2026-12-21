# AutoDesk

AutoDesk est une application web de gestion administrative et de suivi pédagogique destinée aux auto-écoles.

## Stack technique

- Next.js 16 avec App Router
- React 19
- JavaScript et JSX (pas TypeScript)
- Tailwind CSS v4
- Supabase PostgreSQL
- Supabase Auth
- Supabase Storage
- Lucide React
- Police Inter Variable (hébergée localement via Fontsource)

## Pré-requis

- Node.js 24 recommandé pour l'environnement actuel du projet
- npm
- Un projet Supabase
- Git

## Installation

```bash
npm install
```

Copier `.env.example` vers `.env.local`, puis compléter les valeurs depuis le tableau de bord Supabase :

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
APP_URL=http://localhost:3000
```

**Ne jamais publier `.env.local`.** La variable `SUPABASE_SECRET_KEY` est réservée au serveur. Elle ne doit jamais être préfixée par `NEXT_PUBLIC_` ni importée dans un composant client.

Démarrer le serveur :

```bash
npm run dev
```

Application locale : http://localhost:3000

## Commandes utiles

```bash
npm run dev       # Développement
npm run lint      # ESLint
npm run build     # Build de production
npm run start     # Serveur de production
```

## Organisation

```text
app/                 Routes Next.js (pages, layouts, route handlers)
components/          Composants partagés de présentation
features/            Fonctionnalités métier et actions serveur par domaine
lib/                 Clients techniques et utilitaires transversaux
public/              Images et ressources statiques
supabase/sql/        Scripts SQL à exécuter dans Supabase SQL Editor
```

Les opérations métier sont regroupées par domaine dans `features/`. Les composants partagés ne doivent pas contenir de logique d'accès aux données.

## Rôles

- `gerant` : administration de l'auto-école, gestion des candidats, moniteurs, véhicules, séances et paiements.
- `moniteur` : accès à son espace et à son planning.
- `candidat` : accès à son espace personnel et à ses examens.

Les comptes sont créés par le Administrateur et activés par invitation e-mail via `/auth/confirm`, puis définition d'un mot de passe sur `/definir-mot-de-passe`. La session est conservée et `/auth/apres-activation` dirige automatiquement l'utilisateur vers le tableau de bord correspondant à son rôle. Il n'existe pas d'inscription publique libre.

## Sécurité

- Les pages et actions sensibles vérifient le rôle côté serveur.
- Le client Supabase navigateur utilise la clé publishable.
- Le client Supabase administratif utilise `SUPABASE_SECRET_KEY` et doit rester côté serveur.
- Les politiques RLS demeurent actives selon les règles définies dans Supabase.
- La suppression définitive d'un candidat peut supprimer aussi son historique. Elle doit obligatoirement passer par la fonction SQL transactionnelle `public.supprimer_candidat_avec_historique` après confirmation explicite.
- Un véhicule associé à une séance ne peut pas être supprimé ; il doit être marqué « Hors service ».
- Ne jamais ajouter une clé, un mot de passe ou un jeton dans Git.

## Décisions métier importantes

- Le Administrateur programme les séances de conduite.
- Les paiements sont enregistrés par le Administrateur ; aucun paiement direct en ligne n'est prévu.
- Le Administrateur gère le parc automobile ; les états d'un véhicule sont `disponible`, `en_maintenance` et `hors_service`.
- Un véhicule utilisé dans une séance ne peut pas être supprimé ; il doit être passé hors service pour préserver l'historique.
- Le Moniteur ne gère pas la banque de questions.
- Seul le Administrateur gère la banque de questions ; aucune catégorie de question n’est utilisée.
- Le module pédagogique utilise des examens blancs chronométrés, sans afficher les corrections détaillées au candidat.

## Supabase

Les scripts SQL complémentaires se trouvent dans `supabase/sql/`. Lire les commentaires de chaque script et vérifier l'environnement avant exécution.

Pour le module Moniteurs, exécuter `supabase/sql/moniteurs-setup.sql` dans le SQL Editor du projet Supabase utilisé par `.env.local`.

Pour le module Véhicules et la suppression complète des candidats, exécuter `supabase/sql/phase3-vehicules-et-suppression-candidats.sql`. Lire attentivement les commentaires : la fonction de suppression efface explicitement les séances, paiements et tentatives d'examens du candidat sélectionné.

Pour les modules Séances de conduite et Paiements, exécuter ensuite `supabase/sql/phase4-seances-paiements.sql`. Ce script complète les colonnes de suivi, active les droits du serveur, vérifie les trois contraintes anti-chevauchement et ajoute le contrôle PostgreSQL du solde de formation. Il ne supprime aucune donnée existante.

## Contributions et modifications

Avant toute modification importante :

1. Vérifier la branche Git et l'état du dépôt.
2. Lire `AGENTS.md`.
3. Examiner les imports et les usages d'un fichier avant de le déplacer ou de le supprimer.
4. Faire une modification ciblée.
5. Lancer `npm run lint` et `npm run build`.
6. Tester la fonctionnalité avec les rôles concernés.



## Phase 6 — Banque de questions sans catégories et examens par code

La banque de questions ne comporte plus de catégories. Le Administrateur enregistre directement l'énoncé, les propositions, une ou plusieurs bonnes réponses et, si nécessaire, une illustration. Les espaces Candidat et Moniteur sont des espaces autonomes, chacun avec son propre tableau de bord et ses routes protégées par authentification.

Le Administrateur planifie un examen blanc pour un ou plusieurs candidats en formation dont le compte est actif. AutoDesk génère un code commun de huit caractères, valable pendant la période choisie. Chaque candidat inscrit saisit le même code dans son espace, mais reçoit sa propre tentative, son chronomètre et son résultat. La notation est stricte et réalisée côté serveur ; le navigateur ne reçoit jamais les bonnes réponses.

### Migration Phase 6

Après les scripts des phases précédentes et après avoir vérifié que les tables QCM/examens et le bucket `illustrations-questions` existent, exécuter `supabase/sql/phase6-sans-categories-examens-par-code.sql` dans Supabase SQL Editor. **Ne pas relancer l'ancienne migration Phase 5.** La migration Phase 6 supprime l'ancienne table des catégories et les colonnes de rattachement, mais conserve les questions, propositions, corrections, illustrations et tentatives. Elle ajoute les programmes d'examens, les codes d'accès et la vue du tableau de bord.

### Aperçu des espaces

- Démonstration candidat : `http://localhost:3000/demo/candidat`
- Démonstration moniteur : `http://localhost:3000/demo/moniteur`

Ces deux routes de démonstration sont publiques et n'affichent que des données fictives. Les routes métier `/candidat` et `/moniteur` restent protégées : un utilisateur doit accepter son invitation et se connecter avec son compte. Le candidat et le moniteur peuvent ensuite modifier leur mot de passe depuis leur espace personnel.

Les paramètres initiaux des examens (20 questions, 30 minutes, 80 %) sont des valeurs provisoires configurables par le Administrateur et ne constituent pas un barème officiel.

**Téléversement des illustrations :** la limite des Server Actions est configurée à 6 Mo afin de prendre en charge les images JPEG, PNG et WebP jusqu'à 5 Mo.


## Phase 7 — Invitations corrigées et examens collectifs

Le modèle Supabase « Invite user » doit transmettre `{{ .TokenHash }}` à `/auth/confirm` (voir `supabase/email-templates/invite-user.html`) : `{{ .ConfirmationURL }}` renvoie les jetons dans un fragment URL invisible au serveur. La route `/auth/confirm` accepte le jeton `token_hash` et les retours PKCE par `code`, établit la session serveur, puis la page de définition du mot de passe la conserve. La route `/auth/apres-activation` vérifie le rôle enregistré dans `profils` et redirige vers le bon espace. Les champs de mot de passe permettent l'affichage et le masquage du texte.

Les tableaux de bord Candidat et Moniteur ont été harmonisés avec le tableau de bord Administrateur. Le menu latéral est rétractable sur ordinateur et reste utilisable en panneau mobile.

Pour les examens collectifs, exécuter `supabase/sql/phase7-invitations-examens-collectifs.sql` après la Phase 6 et le correctif SQL 42501. Les anciens programmes individuels sont conservés ; les nouveaux programmes associent plusieurs candidats à un code commun, figent le même ensemble de questions pour tous et créent une tentative distincte par candidat.


## Installation de la version actuelle

Pour la version actuelle, suivre `INSTALLATION-PHASE11-AutoDesk.md`. Les guides des phases précédentes sont conservés comme historique des migrations et évolutions.

## Phase 8 — Banque publiée directement et cours théoriques

La Phase 8 supprime le flux brouillon/publication : l'enregistrement du formulaire crée ou modifie immédiatement une question publiée. Les questions publiées restent modifiables. Les examens utilisent uniquement les questions publiées et valides ; leur contenu et leur barème sont figés à la planification pour préserver les examens et résultats historiques. Le candidat accède au questionnaire par code, enregistre ses choix, puis voit immédiatement son score et son résultat après la clôture.

La Phase 8 ajoute également la planification de cours théoriques collectifs, l'inscription de plusieurs candidats, leur affichage dans les plannings candidat et moniteur, et la confirmation par le moniteur du statut des séances de conduite et des cours théoriques. Les plannings sont organisés en « À venir » et « Déjà effectuées / historique ».

**Installation obligatoire :** exécuter `supabase/sql/phase8-questions-plannings-cours-theoriques.sql` dans le SQL Editor Supabase avant d'utiliser cette version. Voir `INSTALLATION-PHASE8-AutoDesk.md`.



## Phase 9 — Publication QCM, profils et dossiers candidats

La Phase 9 remplace l'envoi des réponses QCM par des champs de formulaire individuels (texte et état de bonne réponse), afin de fiabiliser leur transmission. Le serveur distingue désormais les erreurs de saisie des erreurs SQL. La publication et l'édition utilisent une fonction PostgreSQL transactionnelle qui enregistre les options et les réponses correctes, puis active la question. Les anciennes options ne sont pas supprimées afin de préserver les références historiques.

Les trois espaces disposent d'un menu de compte en bas du menu latéral. Ce menu ouvre les paramètres du profil ou la déconnexion. Les informations personnelles et le changement de mot de passe sont regroupés dans les paramètres du profil. Les liens de sécurité séparés ont été retirés des menus latéraux.

Le dossier candidat possède maintenant les champs de catégorie de permis (A1, A2, A3, B, C, D, E, F) et de statut des pièces (`complet` ou `incomplet`). Le Administrateur les choisit à l'inscription et peut les modifier par la suite.

**Migration obligatoire :** après la Phase 8, exécuter `supabase/sql/phase9-publication-profils-candidats.sql` dans Supabase SQL Editor. Consulter `INSTALLATION-PHASE9-AutoDesk.md`.

## Phase 10 — Reçus et récupération du mot de passe

La Phase 10 ajoute une page de reçu imprimable pour chaque paiement enregistré ainsi que le parcours Supabase « Mot de passe oublié » pour tous les rôles. Voir `INSTALLATION-PHASE10-AutoDesk.md` pour configurer le modèle d'e-mail Reset Password et les URL de redirection Supabase. Aucune migration SQL ni nouvelle variable d'environnement n'est requise.


## Phase 11 — Espace moniteur enrichi et identité Administrateur

La Phase 11 ajoute le logo AutoDesk au reçu imprimable PDF et normalise le nom du fichier logo en minuscules afin d'éviter les différences de casse entre Windows et Vercel/Linux.

L'espace Moniteur comprend trois pages supplémentaires : « Mes candidats », « Résultats des examens » et « Banque de questions ». Les candidats présentés sont ceux qui sont rattachés au moniteur via une séance de conduite ou une inscription à un cours théorique qu'il anime. Les résultats d'examens sont limités à ces candidats. La banque QCM est en lecture seule et affiche les questions publiées et leurs propositions, sans exposer les bonnes réponses.

Les libellés visibles « Gérant/gérant » sont remplacés par « Administrateur/administrateur ». Les identifiants techniques du rôle Supabase (`gerant`) et les routes historiques (`/gerant`) restent inchangés pour préserver la compatibilité avec les comptes, les politiques et les liens existants.

**Installation :** aucune migration SQL supplémentaire n'est nécessaire après les Phases 6 à 10. Remplacer les fichiers par ceux de l'archive Phase 11, conserver `.env.local`, puis exécuter `npm install` et `npm run dev`. Consulter `INSTALLATION-PHASE11-AutoDesk.md` pour les tests et le déploiement Vercel.
