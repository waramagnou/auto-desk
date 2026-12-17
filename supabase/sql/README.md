# Scripts SQL AutoDesk

Exécuter les scripts depuis **Supabase Dashboard → SQL Editor**, sur le même projet que celui configuré dans `.env.local`.

## `moniteurs-setup.sql`

Ce script prépare les colonnes professionnelles et les autorisations serveur nécessaires au module Moniteurs.

Il suppose que le schéma existant contient déjà :
- `public.moniteurs.id`
- `public.moniteurs.personne_id`
- `public.seances_conduite.moniteur_id`
- La relation `fk_moniteurs_personne` entre `moniteurs.personne_id` et `personnes.id`

Le script effectue une vérification préalable de `id`, `personne_id` et `moniteur_id`. Il s'arrête avec un message explicite si la structure est différente.

Il ajoute :
- `numero_matricule` avec génération automatique `MON-AAAA-000001`
- `date_embauche`
- `specialite`

Il active RLS sur `moniteurs`, retire les privilèges directs de `anon` et `authenticated`, puis accorde les droits nécessaires à `service_role`.

Le script ne crée aucun compte Auth, ne crée aucun moniteur et ne modifie aucune donnée personnelle.
