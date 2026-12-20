# Scripts SQL AutoDesk

Exécuter les scripts depuis **Supabase Dashboard → SQL Editor**, sur le même projet que celui configuré dans `.env.local`.

## Phases précédentes

- `moniteurs-setup.sql` : prépare les informations professionnelles et les permissions du module Moniteurs.
- `phase3-vehicules-et-suppression-candidats.sql` : prépare le parc de véhicules et la suppression contrôlée des dossiers candidats.
- `phase4-seances-paiements.sql` : complète le suivi des séances et paiements, les règles anti-chevauchement et les contrôles de solde.

## `phase6-sans-categories-examens-par-code.sql`

**Utiliser ce script pour remplacer l'ancienne migration Phase 5 qui échouait sur une apostrophe dans le texte « règles d'arrêt ». Ne plus exécuter l'ancien script Phase 5.**

Cette migration :

- retire la notion de catégorie dans la banque de questions et supprime la table `categories_questions` ;
- conserve les énoncés, propositions, bonnes réponses et illustrations des questions ;
- configure les examens blancs (nombre de questions, durée et seuil de réussite) ;
- crée les examens planifiés par candidat avec un code d'accès unique de huit caractères et une fenêtre de validité ;
- relie chaque tentative à son programme, en autorisant une seule tentative par code et un seul examen actif par candidat ;
- protège la publication des questions incomplètes ;
- sécurise l'enregistrement des sélections et la vérification du chronomètre côté PostgreSQL ;
- réserve la gestion des questions, des bonnes réponses et des illustrations au Gérant ;
- accorde au client administratif du serveur (`service_role`) les droits nécessaires sur les tentatives d'examen, les questions affectées et les réponses enregistrées ;
- crée la vue `vue_tableau_de_bord_gerant` pour les indicateurs d'effectif, de véhicules, de séances et de situation financière.

Prérequis : les tables `profils`, `candidats`, `moniteurs`, `vehicules`, `seances_conduite`, `paiements`, `questions`, `options_reponse`, `reponses_correctes_questions`, `tentatives_examens_blancs`, `questions_tentatives_examens_blancs`, `reponses_examens_blancs` et le bucket public `illustrations-questions` doivent déjà exister.

Le script supprime les associations et la table des catégories conformément à la nouvelle décision fonctionnelle. Il **ne supprime pas les questions, propositions, bonnes réponses, illustrations, tentatives d'examen, paiements, séances, candidats ou moniteurs**. Si des catégories étaient déjà enregistrées, leurs noms et affectations seront supprimés.

Valeurs de départ modifiables par le Gérant : 20 questions, 30 minutes et seuil de 80 %. Elles ne constituent pas un barème officiel.


## `phase7-invitations-examens-collectifs.sql`

À exécuter après la Phase 6 et le correctif SQL 42501. Cette migration :

- ajoute `examens_blancs_participants` pour inscrire plusieurs candidats à un même programme ;
- transforme les programmes Phase 6 existants en participants individuels, sans supprimer leurs historiques ;
- fige le même ensemble de questions pour tous les participants d’un nouvel examen collectif (avec ordre d’affichage éventuellement mélangé) ;
- autorise un code d'accès commun à plusieurs candidats ;
- remplace l'unicité d'une tentative par programme par une unicité programme + candidat ;
- complète les droits `service_role` nécessaires au serveur Next.js.

Chaque participant conserve sa propre tentative, son chronomètre, ses réponses et son résultat.

## `phase8-questions-plannings-cours-theoriques.sql`

À exécuter **une seule fois** après les phases 4, 6, 7 et le correctif de permissions `service_role` déjà appliqués. Cette migration doit être exécutée sur le même projet Supabase que celui configuré dans `.env.local` et Vercel.

Elle :

- retire les anciens déclencheurs QCM dont le code référence encore `options_reponse.est_correcte`, colonne supprimée lors de la séparation des bonnes réponses ;
- ajoute un état actif/inactif sur les propositions et les bonnes réponses pour permettre l'édition sans supprimer les identifiants utilisés dans l'historique ;
- crée une fonction transactionnelle de création/modification/publication directe des questions ;
- publie automatiquement les anciennes questions restées inactives lorsqu'elles ont au moins deux propositions actives et une bonne réponse active ;
- fige l'énoncé, l'illustration, les propositions et le barème au moment de la planification d'un examen et les recopie dans chaque tentative ;
- conserve le fonctionnement des examens déjà créés, le résultat immédiat après soumission et l'historique individuel des candidats ;
- crée les tables `cours_theoriques` et `cours_theoriques_participants` pour planifier un cours collectif avec un moniteur et plusieurs candidats ;
- donne au serveur Next.js (`service_role`) les droits nécessaires sur ces nouvelles tables.

La migration est additive pour les données pédagogiques et de planning : elle ne supprime aucune question, réponse, tentative, séance de conduite, paiement, candidat ou moniteur. Elle ajoute des colonnes et des tables, remplace les déclencheurs QCM incompatibles et conserve les historiques.

Après l'exécution, les colonnes de vérification de la dernière requête doivent toutes afficher `TRUE`. Le nombre de questions publiées et inactives est également affiché.

