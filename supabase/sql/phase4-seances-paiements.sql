-- AutoDesk — Phase 4 : modules Séances de conduite et Paiements
-- À exécuter dans Supabase > SQL Editor, sur le projet configuré dans .env.local.
-- Migration additive : aucune séance ni aucun paiement existant n'est supprimé.
-- Les tables seances_conduite et paiements doivent déjà exister.

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Vérifier que le schéma installé correspond aux modules attendus
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_manquantes TEXT[];
BEGIN
  IF to_regclass('public.seances_conduite') IS NULL THEN
    RAISE EXCEPTION 'La table public.seances_conduite est introuvable. Exécute d''abord le script de création initial des tables.';
  END IF;
  IF to_regclass('public.paiements') IS NULL THEN
    RAISE EXCEPTION 'La table public.paiements est introuvable. Exécute d''abord le script de création initial des tables.';
  END IF;
  IF to_regclass('public.candidats') IS NULL OR to_regclass('public.moniteurs') IS NULL
     OR to_regclass('public.vehicules') IS NULL OR to_regclass('public.profils') IS NULL THEN
    RAISE EXCEPTION 'Une table de référence nécessaire (candidats, moniteurs, vehicules ou profils) est introuvable.';
  END IF;

  SELECT ARRAY(
    SELECT attendu
    FROM unnest(ARRAY[
      'id', 'candidat_id', 'moniteur_id', 'vehicule_id',
      'date_heure_debut', 'duree_prevue_minutes', 'duree_reelle_minutes', 'statut'
    ]) AS attendu
    WHERE NOT EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema = 'public' AND c.table_name = 'seances_conduite'
        AND c.column_name = attendu
    )
  ) INTO v_manquantes;
  IF COALESCE(array_length(v_manquantes, 1), 0) > 0 THEN
    RAISE EXCEPTION 'Colonnes manquantes dans seances_conduite : %', array_to_string(v_manquantes, ', ');
  END IF;

  SELECT ARRAY(
    SELECT attendu
    FROM unnest(ARRAY['id', 'candidat_id', 'montant', 'date_paiement']) AS attendu
    WHERE NOT EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema = 'public' AND c.table_name = 'paiements'
        AND c.column_name = attendu
    )
  ) INTO v_manquantes;
  IF COALESCE(array_length(v_manquantes, 1), 0) > 0 THEN
    RAISE EXCEPTION 'Colonnes manquantes dans paiements : %', array_to_string(v_manquantes, ', ');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'statut_seance' AND t.typtype = 'e'
  ) THEN
    RAISE EXCEPTION 'Le type ENUM public.statut_seance est introuvable.';
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 2. Compléter les colonnes de suivi des séances
-- -----------------------------------------------------------------------------
ALTER TABLE public.seances_conduite
  ADD COLUMN IF NOT EXISTS observations TEXT,
  ADD COLUMN IF NOT EXISTS cree_par UUID,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.seances_conduite'::regclass
      AND conname = 'fk_seances_cree_par'
  ) THEN
    ALTER TABLE public.seances_conduite
      ADD CONSTRAINT fk_seances_cree_par
      FOREIGN KEY (cree_par) REFERENCES public.profils(id) ON DELETE SET NULL;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 3. Compléter les colonnes d'historique des paiements
-- -----------------------------------------------------------------------------
ALTER TABLE public.paiements
  ADD COLUMN IF NOT EXISTS reference_paiement VARCHAR(100),
  ADD COLUMN IF NOT EXISTS observations TEXT,
  ADD COLUMN IF NOT EXISTS enregistre_par UUID,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.paiements'::regclass
      AND conname = 'fk_paiements_enregistre_par'
  ) THEN
    ALTER TABLE public.paiements
      ADD CONSTRAINT fk_paiements_enregistre_par
      FOREIGN KEY (enregistre_par) REFERENCES public.profils(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.paiements'::regclass
      AND conname = 'chk_paiements_montant_positif_phase4'
  ) THEN
    ALTER TABLE public.paiements
      ADD CONSTRAINT chk_paiements_montant_positif_phase4 CHECK (montant > 0);
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 4. Vérifier les trois contraintes anti-chevauchement déjà créées
-- -----------------------------------------------------------------------------
-- Elles ont été installées lors de la création initiale de seances_conduite.
-- Nous refusons de continuer si elles manquent, plutôt que de laisser croire
-- que le planning est protégé alors qu'il ne le serait pas.
DO $$
DECLARE
  v_manquantes TEXT[];
BEGIN
  SELECT ARRAY(
    SELECT attendu
    FROM unnest(ARRAY[
      'ex_seances_candidat_chevauchement',
      'ex_seances_moniteur_chevauchement',
      'ex_seances_vehicule_chevauchement'
    ]) AS attendu
    WHERE NOT EXISTS (
      SELECT 1 FROM pg_constraint c
      WHERE c.conrelid = 'public.seances_conduite'::regclass
        AND c.conname = attendu AND c.contype = 'x'
    )
  ) INTO v_manquantes;

  IF COALESCE(array_length(v_manquantes, 1), 0) > 0 THEN
    RAISE EXCEPTION 'Contraintes d''exclusion manquantes : %. Le module de planification ne doit pas être activé avant leur restauration.', array_to_string(v_manquantes, ', ');
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 5. Empêcher les paiements de dépasser le coût total de formation
-- -----------------------------------------------------------------------------
-- Le verrouillage de la ligne du candidat sérialise deux paiements simultanés
-- pour ce même candidat. Le contrôle existe donc aussi au niveau PostgreSQL,
-- et ne dépend pas uniquement de la validation du formulaire Next.js.
CREATE OR REPLACE FUNCTION public.verifier_plafond_paiements_auto_desk()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cout_total NUMERIC(12,2);
  v_total_deja_paye NUMERIC(12,2);
BEGIN
  IF NEW.montant IS NULL OR NEW.montant <= 0 THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'MONTANT_PAIEMENT_INVALIDE';
  END IF;

  SELECT COALESCE(c.cout_total_formation, 0)
    INTO v_cout_total
  FROM public.candidats c
  WHERE c.id = NEW.candidat_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = '23503',
      MESSAGE = 'CANDIDAT_PAIEMENT_INTROUVABLE';
  END IF;

  SELECT COALESCE(SUM(p.montant), 0)
    INTO v_total_deja_paye
  FROM public.paiements p
  WHERE p.candidat_id = NEW.candidat_id
    AND p.id IS DISTINCT FROM NEW.id;

  IF v_total_deja_paye + NEW.montant > v_cout_total THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'PAIEMENT_SUPERIEUR_AU_SOLDE';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_verifier_plafond_paiements_auto_desk ON public.paiements;
CREATE TRIGGER trg_verifier_plafond_paiements_auto_desk
  BEFORE INSERT OR UPDATE OF candidat_id, montant
  ON public.paiements
  FOR EACH ROW
  EXECUTE FUNCTION public.verifier_plafond_paiements_auto_desk();

-- Empêcher une modification du coût total qui rendrait les paiements
-- historiques supérieurs au nouveau coût de formation.
CREATE OR REPLACE FUNCTION public.verifier_cout_formation_auto_desk()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_total_paye NUMERIC(12,2);
BEGIN
  IF NEW.cout_total_formation IS NULL OR NEW.cout_total_formation < 0 THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'COUT_FORMATION_INVALIDE';
  END IF;

  SELECT COALESCE(SUM(p.montant), 0)
    INTO v_total_paye
  FROM public.paiements p
  WHERE p.candidat_id = NEW.id;

  IF NEW.cout_total_formation < v_total_paye THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'COUT_INFERIEUR_AUX_PAIEMENTS';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_verifier_cout_formation_auto_desk ON public.candidats;
CREATE TRIGGER trg_verifier_cout_formation_auto_desk
  BEFORE UPDATE OF cout_total_formation
  ON public.candidats
  FOR EACH ROW
  EXECUTE FUNCTION public.verifier_cout_formation_auto_desk();


-- Mettre à jour automatiquement la date de modification des séances.
CREATE OR REPLACE FUNCTION public.mettre_a_jour_date_modification_seance_auto_desk()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_seances_updated_at_auto_desk ON public.seances_conduite;
CREATE TRIGGER trg_seances_updated_at_auto_desk
  BEFORE UPDATE ON public.seances_conduite
  FOR EACH ROW
  EXECUTE FUNCTION public.mettre_a_jour_date_modification_seance_auto_desk();

-- -----------------------------------------------------------------------------
-- 6. Index de consultation du planning et de l'historique financier
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS seances_candidat_date_idx
  ON public.seances_conduite (candidat_id, date_heure_debut DESC);
CREATE INDEX IF NOT EXISTS seances_moniteur_date_idx
  ON public.seances_conduite (moniteur_id, date_heure_debut ASC);
CREATE INDEX IF NOT EXISTS seances_vehicule_date_idx
  ON public.seances_conduite (vehicule_id, date_heure_debut ASC);
CREATE INDEX IF NOT EXISTS paiements_candidat_date_idx
  ON public.paiements (candidat_id, date_paiement DESC);

-- -----------------------------------------------------------------------------
-- 7. Sécurité : les tables restent accessibles uniquement par le serveur
-- -----------------------------------------------------------------------------
ALTER TABLE public.seances_conduite ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.paiements ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.seances_conduite FROM anon, authenticated;
REVOKE ALL ON TABLE public.paiements FROM anon, authenticated;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.seances_conduite TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.paiements TO service_role;

COMMIT;

-- -----------------------------------------------------------------------------
-- 8. Contrôles après migration (chaque colonne doit afficher TRUE)
-- -----------------------------------------------------------------------------
SELECT
  has_table_privilege('service_role', 'public.seances_conduite', 'SELECT') AS lecture_seances,
  has_table_privilege('service_role', 'public.seances_conduite', 'INSERT') AS creation_seances,
  has_table_privilege('service_role', 'public.seances_conduite', 'UPDATE') AS modification_seances,
  has_table_privilege('service_role', 'public.paiements', 'SELECT') AS lecture_paiements,
  has_table_privilege('service_role', 'public.paiements', 'INSERT') AS creation_paiements,
  has_table_privilege('service_role', 'public.paiements', 'UPDATE') AS modification_paiements,
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.paiements'::regclass
      AND tgname = 'trg_verifier_plafond_paiements_auto_desk'
      AND NOT tgisinternal
  ) AS controle_plafond_paiements,
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.candidats'::regclass
      AND tgname = 'trg_verifier_cout_formation_auto_desk'
      AND NOT tgisinternal
  ) AS controle_cout_formation;

-- Vérifier aussi les contraintes d'exclusion : le résultat doit contenir 3 lignes.
SELECT conname AS contrainte_anti_chevauchement
FROM pg_constraint
WHERE conrelid = 'public.seances_conduite'::regclass
  AND contype = 'x'
  AND conname IN (
    'ex_seances_candidat_chevauchement',
    'ex_seances_moniteur_chevauchement',
    'ex_seances_vehicule_chevauchement'
  )
ORDER BY conname;
