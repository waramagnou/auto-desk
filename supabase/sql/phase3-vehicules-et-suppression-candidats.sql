-- AutoDesk — Phase 3 : gestion des véhicules et suppression complète des candidats
-- À exécuter dans Supabase > SQL Editor sur le projet configuré dans .env.local.
-- Le script ne crée aucun véhicule et ne supprime aucune donnée existante.

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Vérification du schéma existant des véhicules
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_colonnes_manquantes TEXT[];
  v_statut_type_exists BOOLEAN;
  v_statuts_manquants TEXT[];
BEGIN
  IF to_regclass('public.vehicules') IS NULL THEN
    RAISE EXCEPTION 'La table public.vehicules est introuvable.';
  END IF;

  SELECT ARRAY(
    SELECT attendu
    FROM unnest(ARRAY['id', 'immatriculation', 'marque', 'modele', 'annee', 'statut']) AS attendu
    WHERE NOT EXISTS (
      SELECT 1
      FROM information_schema.columns c
      WHERE c.table_schema = 'public'
        AND c.table_name = 'vehicules'
        AND c.column_name = attendu
    )
  ) INTO v_colonnes_manquantes;

  IF COALESCE(array_length(v_colonnes_manquantes, 1), 0) > 0 THEN
    RAISE EXCEPTION 'Colonnes manquantes dans public.vehicules : %', array_to_string(v_colonnes_manquantes, ', ');
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'statut_vehicule'
      AND t.typtype = 'e'
  ) INTO v_statut_type_exists;

  IF NOT v_statut_type_exists THEN
    RAISE EXCEPTION 'Le type ENUM public.statut_vehicule est introuvable.';
  END IF;

  SELECT ARRAY(
    SELECT attendu
    FROM unnest(ARRAY['disponible', 'en_maintenance', 'hors_service']) AS attendu
    WHERE NOT EXISTS (
      SELECT 1
      FROM pg_enum e
      JOIN pg_type t ON t.oid = e.enumtypid
      JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = 'public'
        AND t.typname = 'statut_vehicule'
        AND e.enumlabel = attendu
    )
  ) INTO v_statuts_manquants;

  IF COALESCE(array_length(v_statuts_manquants, 1), 0) > 0 THEN
    RAISE EXCEPTION 'Valeurs manquantes dans public.statut_vehicule : %', array_to_string(v_statuts_manquants, ', ');
  END IF;

  IF to_regclass('public.seances_conduite') IS NULL OR NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'seances_conduite'
      AND column_name = 'vehicule_id'
  ) THEN
    RAISE EXCEPTION 'La relation attendue public.seances_conduite.vehicule_id est introuvable.';
  END IF;
END $$;

-- Refuser la création de l'index si des immatriculations existantes sont en doublon
-- après normalisation (majuscules, espaces supprimés).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.vehicules
    GROUP BY upper(regexp_replace(btrim(immatriculation), '[[:space:]]+', '', 'g'))
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Des immatriculations sont en doublon après normalisation. Corrige-les avant de relancer ce script.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS vehicules_immatriculation_normalisee_uidx
  ON public.vehicules (
    upper(regexp_replace(btrim(immatriculation), '[[:space:]]+', '', 'g'))
  );

-- Tous les accès de l'application à cette table passent par le client administratif serveur.
ALTER TABLE public.vehicules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.vehicules FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.vehicules TO service_role;
GRANT SELECT ON TABLE public.seances_conduite TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Suppression complète d'un candidat avec ses données historiques
-- -----------------------------------------------------------------------------
-- Nous conservons les FK ON DELETE RESTRICT comme garde-fou global.
-- Cette fonction effectue les suppressions dépendantes explicitement et dans
-- une transaction PostgreSQL unique. Les lignes enfants des tentatives
-- d'examens sont supprimées par les CASCADE déjà présentes dans le schéma.

CREATE OR REPLACE FUNCTION public.supprimer_candidat_avec_historique(
  p_candidat_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_personne_id UUID;
  v_auth_user_id UUID;
  v_numero_dossier TEXT;
BEGIN
  SELECT c.personne_id, c.numero_dossier
    INTO v_personne_id, v_numero_dossier
  FROM public.candidats c
  WHERE c.id = p_candidat_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING MESSAGE = 'CANDIDAT_INTROUVABLE';
  END IF;

  -- Une personne ne doit pas être supprimée si elle porte également un dossier moniteur.
  IF EXISTS (
    SELECT 1
    FROM public.moniteurs m
    WHERE m.personne_id = v_personne_id
  ) THEN
    RAISE EXCEPTION USING MESSAGE = 'PERSONNE_LIEE_MONITEUR';
  END IF;

  SELECT p.id
    INTO v_auth_user_id
  FROM public.profils p
  WHERE p.personne_id = v_personne_id
    AND p.role = 'candidat'::public.role_utilisateur
  LIMIT 1;

  -- Dépendances directes actuellement déclarées en ON DELETE RESTRICT.
  DELETE FROM public.seances_conduite
  WHERE candidat_id = p_candidat_id;

  DELETE FROM public.paiements
  WHERE candidat_id = p_candidat_id;

  -- Les questions et réponses associées sont supprimées par les CASCADE existantes.
  DELETE FROM public.tentatives_examens_blancs
  WHERE candidat_id = p_candidat_id;

  DELETE FROM public.candidats
  WHERE id = p_candidat_id;

  -- Retirer le profil avant la fiche personne (FK profils.personne_id RESTRICT).
  DELETE FROM public.profils
  WHERE personne_id = v_personne_id
    AND role = 'candidat'::public.role_utilisateur;

  DELETE FROM public.personnes
  WHERE id = v_personne_id;

  RETURN jsonb_build_object(
    'candidat_id', p_candidat_id,
    'personne_id', v_personne_id,
    'auth_user_id', v_auth_user_id,
    'numero_dossier', v_numero_dossier
  );
END;
$$;

REVOKE ALL ON FUNCTION public.supprimer_candidat_avec_historique(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.supprimer_candidat_avec_historique(UUID) TO service_role;

COMMIT;

-- Vérifications de fin : chaque valeur doit être TRUE.
SELECT
  has_table_privilege('service_role', 'public.vehicules', 'SELECT') AS lecture_vehicules,
  has_table_privilege('service_role', 'public.vehicules', 'INSERT') AS creation_vehicules,
  has_table_privilege('service_role', 'public.vehicules', 'UPDATE') AS modification_vehicules,
  has_table_privilege('service_role', 'public.vehicules', 'DELETE') AS suppression_vehicules,
  has_function_privilege('service_role', 'public.supprimer_candidat_avec_historique(uuid)', 'EXECUTE') AS suppression_candidat_avec_historique;
