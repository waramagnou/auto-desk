# Scripts SQL AutoDesk

Exécuter les scripts depuis **Supabase Dashboard → SQL Editor**, sur le même projet que celui configuré dans `.env.local`.

## `moniteurs-setup.sql`

Prépare les colonnes professionnelles, la génération des matricules et les autorisations serveur nécessaires au module Moniteurs. Il ne crée aucun utilisateur.

## `phase3-vehicules-et-suppression-candidats.sql`

Prépare le module Véhicules et la suppression complète des candidats :

- vérifie les colonnes existantes de `public.vehicules` et les valeurs du type `public.statut_vehicule` ;
- détecte les immatriculations en doublon avant de créer un index unique normalisé (majuscules, espaces supprimés) ;
- active RLS sur `vehicules`, retire l'accès direct à `anon` et `authenticated`, et accorde les privilèges nécessaires à `service_role` ;
- crée `public.supprimer_candidat_avec_historique(uuid)`, une fonction `SECURITY DEFINER` transactionnelle exécutable uniquement par `service_role`.

La fonction de suppression supprime explicitement les séances, paiements et tentatives d'examens d'un candidat, puis son dossier, son profil et sa fiche personnelle. Les questions/réponses attachées aux tentatives sont supprimées par les contraintes `ON DELETE CASCADE` déjà présentes. Les contraintes `ON DELETE RESTRICT` directes restent en place : elles protègent contre les suppressions SQL ordinaires et les suppressions non prévues.

La fonction refuse la suppression lorsque la même fiche personnelle est aussi rattachée à un dossier moniteur.

Après cette transaction PostgreSQL, le serveur supprime séparément le compte dans Supabase Auth. Si cette deuxième étape échoue, le dossier métier est supprimé et le profil ayant été retiré, mais l'utilisateur Auth doit encore être supprimé manuellement dans **Authentication → Users**.

**Attention :** la suppression du candidat avec son historique est irréversible. Effectuer les premiers tests sur des données fictives.


## `phase4-seances-paiements.sql`

Prépare les modules de planification des séances et de gestion des paiements :

- complète `seances_conduite` avec les observations, le créateur et les horodatages ;
- complète `paiements` avec la référence, les observations, l'enregistreur et l'horodatage ;
- vérifie que les trois contraintes PostgreSQL anti-chevauchement des candidats, moniteurs et véhicules existent toujours ;
- active RLS et réserve les opérations aux actions serveur utilisant `service_role` ;
- empêche un paiement de dépasser le solde restant, y compris en cas de deux enregistrements simultanés ;
- empêche la réduction du coût de formation en dessous du total déjà payé.

Ce script est additif et ne supprime aucune séance ni aucun paiement. Il doit être exécuté après les scripts initiaux de création de la base et après la phase 3.
