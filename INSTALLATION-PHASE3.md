# AutoDesk — Phase 3 : module Véhicules et suppression complète des candidats

Cette archive reprend la version Phase 2 (module Moniteurs) et ajoute le module Véhicules, ajuste le menu latéral en thème clair et permet au Gérant de supprimer un candidat avec ses données historiques après confirmation explicite.

L'archive ne contient pas `.env.local`, `.git`, `node_modules` ni `.next`.

## 1. Préparer le projet local

À la racine du projet local :

```powershell
git status
git switch -c phase-3-vehicules
```

Si la branche existe déjà, utiliser `git switch phase-3-vehicules`. Faire une sauvegarde locale avant de remplacer les fichiers.

Extraire l'archive dans un dossier temporaire, puis copier le contenu du dossier `auto-desk` dans le dossier local du projet en fusionnant les dossiers et en remplaçant les fichiers existants.

Ne pas remplacer :
- `.env.local` ;
- le dossier `.git` ;
- `node_modules`.

## 2. Exécuter le SQL Supabase

Dans le bon projet Supabase (même Project URL que `.env.local`) :

1. Ouvrir **SQL Editor**.
2. Créer une nouvelle requête.
3. Copier intégralement `supabase/sql/phase3-vehicules-et-suppression-candidats.sql`.
4. Relire les commentaires, puis exécuter.
5. Vérifier que les cinq colonnes de résultat final sont `true`.

Le script :
- vérifie que `vehicules` possède `id`, `immatriculation`, `marque`, `modele`, `annee`, `statut` ;
- vérifie les valeurs de l'ENUM `statut_vehicule` ;
- vérifie qu'il n'existe pas d'immatriculations déjà en doublon après normalisation ;
- crée un index unique insensible à la casse et aux espaces ;
- active RLS et réserve la table `vehicules` au rôle serveur `service_role` ;
- crée la fonction SQL transactionnelle `supprimer_candidat_avec_historique`.

### Suppression complète des candidats

Les relations `ON DELETE RESTRICT` existantes ne sont pas modifiées. La fonction supprime explicitement, dans une seule transaction PostgreSQL :
1. les séances de conduite du candidat ;
2. ses paiements ;
3. ses tentatives d'examens blancs (les questions et réponses dépendantes sont supprimées par les `ON DELETE CASCADE` déjà présents) ;
4. son dossier candidat ;
5. son profil ;
6. sa fiche personnelle.

La fonction refuse la suppression si la même fiche personnelle est également liée à un dossier moniteur.

Après la transaction SQL, le serveur supprime le compte Auth avec l'API d'administration Supabase. Auth et PostgreSQL ne partagent pas une transaction distribuée : si la suppression Auth échoue, le dossier métier est déjà supprimé, le profil n'existe plus (donc le compte ne peut plus accéder aux espaces AutoDesk), et la page affiche un avertissement demandant de nettoyer le compte restant dans **Authentication → Users**.

**Attention :** cette opération est irréversible. Elle supprime l'historique financier et pédagogique du candidat. N'effectuer les essais qu'avec un candidat de test ou après accord explicite de l'auto-école.

## 3. Module Véhicules

Routes :
- `/gerant/vehicules` : liste, recherche, filtres et compteurs par statut ;
- `/gerant/vehicules/nouveau` : création ;
- `/gerant/vehicules/[id]` : fiche individuelle ;
- `/gerant/vehicules/[id]/modifier` : modification.

Champs utilisés, selon le schéma fourni :
- `immatriculation` ;
- `marque` ;
- `modele` ;
- `annee` ;
- `statut` (`disponible`, `en_maintenance`, `hors_service`).

Le numéro d'immatriculation est normalisé en majuscules sans espaces. Un véhicule lié à une séance ne peut pas être supprimé ; son statut peut être passé à « Hors service ».

## 4. Menu latéral

Le menu partagé Gérant/Moniteur est maintenant blanc, avec des textes bleu nuit, un élément actif bleu clair et un texte bleu royal. Le bouton de déconnexion utilise des couleurs adaptées au fond blanc.

## 5. Installer les dépendances et tester

```powershell
npm install
npm run lint
npm run build
npm run dev
```

Tester :
- `/gerant/vehicules` ;
- `/gerant/vehicules/nouveau` ;
- le détail et la modification d'un véhicule ;
- la suppression d'un véhicule sans séance ;
- la suppression refusée d'un véhicule déjà associé à une séance ;
- la suppression d'un candidat de test avec une séance, un paiement et une tentative d'examen de test, puis vérifier que toutes ces données ont été supprimées ;
- la suppression d'un candidat dont la fiche personnelle est aussi liée à un moniteur : la fonction doit refuser l'opération.

Vérifier aussi les espaces Gérant et Moniteur après le changement du menu latéral.

## 6. Fichiers ajoutés ou modifiés

- `features/vehicules/` : actions, constantes, contrôle d'accès et bouton de suppression ;
- `app/gerant/vehicules/` : liste, création, consultation et modification ;
- `components/layout/Sidebar.jsx` et `LogoutButton.jsx` : thème clair ;
- `components/layout/navigation.js` : activation du menu Véhicules ;
- `features/candidats/actions/delete.js` et composants/pages associés : suppression avec historique via RPC SQL ;
- `supabase/sql/phase3-vehicules-et-suppression-candidats.sql` : prérequis SQL ;
- `AGENTS.md`, `README.md` : décisions actualisées.
