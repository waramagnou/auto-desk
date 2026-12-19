# AutoDesk — Instructions de développement

## 1. Objectif du projet

AutoDesk est une application web intégrée de gestion administrative et de suivi pédagogique destinée aux auto-écoles.

Toujours répondre et documenter en français.

## 2. Stack non négociable

- Next.js 16 avec App Router et `proxy.js`.
- JavaScript et JSX exclusivement. Ne pas introduire TypeScript.
- React 19.
- Tailwind CSS v4.
- Supabase PostgreSQL et Supabase Auth.
- `@supabase/ssr` pour les clients navigateur et serveur.
- `@supabase/supabase-js` pour le client administratif serveur.
- Lucide React pour les icônes.
- Inter Variable via `@fontsource-variable/inter`.

Ne pas remplacer la stack ou effectuer de mise à niveau majeure sans autorisation.

Pour toute API Next.js 16 incertaine, consulter la documentation livrée avec la version installée dans `node_modules/next/dist/docs/` avant de coder.

## 3. Architecture

- `app/` : routes, pages, layouts et Route Handlers Next.js.
- `components/ui/` : éléments d'interface génériques.
- `components/forms/` : champs et composants de formulaire génériques.
- `components/layout/` : navigation, header et shell des espaces.
- `features/<domaine>/` : logique métier, actions serveur, composants et règles spécifiques au domaine.
- `features/auth/` : contrôles d'accès serveur partagés.
- `lib/supabase/` : clients Supabase navigateur, serveur, proxy et administratif.
- `lib/utils/` : formatage et validation réutilisables.
- `public/` : ressources statiques.
- `supabase/sql/` : scripts SQL destinés à être examinés puis exécutés manuellement dans Supabase.

Avant de déplacer un fichier, rechercher tous ses imports et usages. Préserver les routes publiques et les contrats des actions existantes.

## 4. Règles métier établies

### Rôles

- `gerant`
- `moniteur`
- `candidat`

Le Gérant crée les comptes et envoie les invitations. Il n'existe pas d'inscription publique libre.

### Candidats

- Le Gérant crée, consulte, modifie et gère les dossiers.
- Le numéro de dossier est généré automatiquement par PostgreSQL.
- Les statuts sont `en_attente`, `actif`, `suspendu`, `formation_terminee`, `abandonne`.
- Le coût total de formation est distinct des paiements enregistrés.
- Total payé = somme des paiements ; solde = coût total moins total payé.
- Le Gérant peut demander la suppression définitive d'un candidat avec tout son historique (séances, paiements, tentatives d'examen, questions et réponses associées).
- Cette suppression passe exclusivement par la fonction SQL `public.supprimer_candidat_avec_historique`, appelée côté serveur après vérification du rôle Gérant. Ne pas remplacer cette procédure par plusieurs suppressions REST non transactionnelles.
- Les FK `ON DELETE RESTRICT` restent en place comme garde-fou général ; la fonction supprime explicitement les dépendances dans une transaction PostgreSQL.
- Si la même fiche personnelle est également liée à un moniteur, la suppression du candidat est refusée afin de ne pas supprimer la personne partagée.

### Véhicules

- La table `vehicules` utilise les colonnes `id`, `immatriculation`, `marque`, `modele`, `annee`, `statut`.
- Les statuts sont `disponible`, `en_maintenance`, `hors_service`.
- L'immatriculation est normalisée en majuscules sans espaces et doit être unique.
- Le Gérant peut créer, consulter, modifier et supprimer les véhicules.
- Un véhicule associé à une séance ne peut pas être supprimé ; son statut peut être passé à `hors_service` pour conserver l'historique.
- Seul le client administratif serveur accède à la table `vehicules` ; ne pas accorder d'accès direct à `anon` ou `authenticated`.

### Moniteurs

- Le Gérant crée, consulte, modifie et gère les dossiers des moniteurs.
- Le compte est créé par invitation e-mail.
- Le matricule est généré automatiquement par PostgreSQL.
- Un moniteur ayant des séances enregistrées ne peut pas être supprimé définitivement.
- Le Moniteur consulte son planning et son espace personnel.
- Le Moniteur ne crée, ne modifie et ne consulte pas la banque de questions.

### Séances et paiements

- Seul le Gérant programme, modifie et annule les séances de conduite.
- Les candidats ne demandent pas de séance depuis l'application.
- Les séances utilisent les statuts `planifiee`, `en_cours`, `terminee`, `annulee` et `absence`.
- Une séance effectuée doit enregistrer une durée réelle positive ; les séances annulées ou marquées en absence restent dans l'historique.
- Les contraintes PostgreSQL `ex_seances_candidat_chevauchement`, `ex_seances_moniteur_chevauchement` et `ex_seances_vehicule_chevauchement` protègent les ressources contre les chevauchements.
- Les paiements sont enregistrés par le Gérant ; aucun paiement direct en ligne n'est prévu.
- Le total versé est la somme des paiements ; le solde est calculé à partir du coût total de formation moins les versements.
- PostgreSQL refuse un nouveau paiement qui dépasse le solde et refuse aussi de diminuer le coût de formation sous le total déjà payé.
- Les séances et paiements sont consultés et modifiés exclusivement par les actions serveur utilisant le client administratif ; les accès SQL directs des rôles `anon` et `authenticated` restent révoqués.

### Pédagogie

- Seul le Gérant gère la banque de questions ; aucune catégorie de question n’est utilisée.
- Seuls les examens blancs chronométrés sont prévus.
- Une question peut avoir plusieurs bonnes réponses.
- Notation exacte : l'ensemble choisi doit correspondre exactement aux réponses correctes.
- Le candidat ne voit ni le nombre de bonnes réponses ni les corrections détaillées après examen.
- Le Gérant planifie un examen blanc pour un ou plusieurs candidats en formation dont le compte est actif et communique un code d'accès commun et temporaire. Chaque participant possède une tentative, un chronomètre et un résultat distincts.
- Les routes réelles `/candidat` et `/moniteur` restent protégées par l'authentification et le rôle ; les routes `/demo/candidat` et `/demo/moniteur` sont des aperçus statiques sans données réelles.

## 5. Supabase et sécurité

- `lib/supabase/client.js` : uniquement clé publishable, jamais la clé secrète.
- `lib/supabase/server.js` : client lié aux cookies de session.
- `lib/supabase/admin.js` : client avec `SUPABASE_SECRET_KEY`, uniquement côté serveur et protégé par `server-only`.
- `features/auth/server.js` : vérifie `getClaims()`, le profil et le rôle avant de retourner le client administratif.
- Chaque Server Action vérifie les permissions elle-même. Ne jamais compter uniquement sur le masquage d'un bouton ou la protection d'une page.
- Ne pas accorder de droits SQL à `anon` ou `authenticated` sans nécessité explicitement vérifiée.
- Ne jamais afficher, journaliser, transmettre ou inclure dans Git les valeurs de `.env.local`.
- Ne jamais désactiver RLS pour simplifier une fonctionnalité.
- Toute suppression doit respecter les FK. La suppression d'un candidat avec historique utilise exclusivement la fonction SQL transactionnelle prévue à cet effet et supprime intentionnellement ses données dépendantes après confirmation explicite côté interface.
- Ne pas exécuter de migration, de requête destructive ou de changement de policy sans autorisation explicite du propriétaire du projet.

## 6. Style et interface

Palette :
- Bleu nuit : `#101B35`
- Bleu royal : `#1D4ED8`
- Turquoise : `#0F766E`
- Fond : `#F6F8FC`
- Surfaces : `#FFFFFF`
- Typographie : Inter Variable

Privilégier les composants partagés, les espacements cohérents, les formulaires accessibles, les états de chargement et les messages d'erreur utiles. L'interface doit rester responsive.

Ne pas afficher de badges « À venir » ou « Module à développer ». Ne pas présenter de fausses données.

## 7. Conventions de code

- Utiliser des noms de fichiers cohérents et des fonctions en français pour les opérations métier déjà établies.
- Les actions serveur sont regroupées par domaine dans `features/<domaine>/actions/`.
- Les fichiers `actions/*.js` commencent par `"use server"` et n'exportent que des fonctions serveur asynchrones.
- Les composants client portent `"use client"` seulement lorsqu'ils utilisent un état, un effet ou une API navigateur.
- Extraire les formats et validations partagés dans `lib/utils/`.
- Éviter les gros fichiers d'actions qui mélangent plusieurs opérations.
- Vérifier les dates ISO, UUID, e-mails et montants côté serveur.
- Ne pas intercepter les redirections Next.js dans un `try/catch` trop large.

## 8. Processus obligatoire

Avant une intervention :
1. Lire ce fichier.
2. Examiner les fichiers réellement présents dans le dépôt.
3. Rechercher les usages avant de renommer ou supprimer.
4. Décrire brièvement le plan et les risques.

Après intervention :
1. Vérifier les imports.
2. Lancer `npm run lint`.
3. Lancer `npm run build`.
4. Signaler explicitement tout contrôle non exécuté.
5. Fournir un résumé des fichiers modifiés et des étapes manuelles Supabase.

Ne jamais prétendre qu'un test a réussi s'il n'a pas été exécuté.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->


## Phase 7 — invitations et examens collectifs

- Après validation de l'invitation, le candidat ou moniteur définit son mot de passe sans être déconnecté ; `/auth/apres-activation` vérifie son profil en base et l'envoie vers le bon espace.
- Les nouveaux examens blancs utilisent `examens_blancs_participants`. Les programmes Phase 6 (individuels) restent pris en charge.
- L'unicité des tentatives doit être respectée par couple `(programme_id, candidat_id)`, pas par programme seul.
- Chaque espace de travail utilise le `DashboardShell` commun et son menu latéral rétractable.
