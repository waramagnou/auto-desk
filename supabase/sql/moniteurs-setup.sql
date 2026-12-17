-- AutoDesk — Préparation du module de gestion des moniteurs
-- À exécuter une seule fois dans Supabase > SQL Editor.
-- Le script ajoute uniquement les champs professionnels nécessaires.
-- Il suppose que public.moniteurs possède déjà les colonnes id et personne_id,
-- et que seances_conduite.moniteur_id référence public.moniteurs.id.

DO $$
BEGIN
  IF to_regclass('public.moniteurs') IS NULL THEN
    RAISE EXCEPTION 'La table public.moniteurs est introuvable.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'moniteurs'
      AND column_name = 'id'
  ) THEN
    RAISE EXCEPTION 'La colonne public.moniteurs.id est introuvable. Vérifie le schéma réel avant d''appliquer ce script.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'moniteurs'
      AND column_name = 'personne_id'
  ) THEN
    RAISE EXCEPTION 'La colonne public.moniteurs.personne_id est introuvable.';
  END IF;

  IF to_regclass('public.seances_conduite') IS NULL THEN
    RAISE EXCEPTION 'La table public.seances_conduite est introuvable.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'seances_conduite'
      AND column_name = 'moniteur_id'
  ) THEN
    RAISE EXCEPTION 'La colonne public.seances_conduite.moniteur_id est introuvable. Vérifie la relation utilisée par le planning.';
  END IF;
END $$;

-- Champs professionnels utilisés par le formulaire Moniteur.
ALTER TABLE public.moniteurs
  ADD COLUMN IF NOT EXISTS numero_matricule TEXT,
  ADD COLUMN IF NOT EXISTS date_embauche DATE,
  ADD COLUMN IF NOT EXISTS specialite TEXT;

-- Numérotation automatique des matricules.
CREATE SEQUENCE IF NOT EXISTS public.moniteurs_numero_matricule_seq;

DO $$
DECLARE
  v_max_numero BIGINT;
BEGIN
  SELECT MAX(
    substring(numero_matricule FROM '^MON-[0-9]{4}-([0-9]+)$')::BIGINT
  )
  INTO v_max_numero
  FROM public.moniteurs
  WHERE numero_matricule ~ '^MON-[0-9]{4}-[0-9]+$';

  IF v_max_numero IS NULL OR v_max_numero < 1 THEN
    PERFORM setval('public.moniteurs_numero_matricule_seq', 1, false);
  ELSE
    PERFORM setval('public.moniteurs_numero_matricule_seq', v_max_numero, true);
  END IF;
END $$;

-- Renseigner les matricules des moniteurs déjà présents, si nécessaire.
UPDATE public.moniteurs
SET numero_matricule =
  'MON-' ||
  TO_CHAR(CURRENT_DATE, 'YYYY') ||
  '-' ||
  LPAD(NEXTVAL('public.moniteurs_numero_matricule_seq')::TEXT, 6, '0')
WHERE numero_matricule IS NULL
   OR BTRIM(numero_matricule) = '';

-- Valeurs par défaut des nouveaux dossiers.
ALTER TABLE public.moniteurs
  ALTER COLUMN numero_matricule SET DEFAULT (
    'MON-' ||
    TO_CHAR(CURRENT_DATE, 'YYYY') ||
    '-' ||
    LPAD(NEXTVAL('public.moniteurs_numero_matricule_seq')::TEXT, 6, '0')
  );

ALTER TABLE public.moniteurs
  ALTER COLUMN date_embauche SET DEFAULT CURRENT_DATE;

-- Vérifier les doublons avant d'imposer l'unicité.
DO $$
BEGIN
  IF EXISTS (
    SELECT numero_matricule
    FROM public.moniteurs
    GROUP BY numero_matricule
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Des matricules moniteurs sont en doublon. Corrige-les avant de créer l''index unique.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.moniteurs WHERE numero_matricule IS NULL
  ) THEN
    RAISE EXCEPTION 'Certains moniteurs ne possèdent pas de matricule.';
  END IF;
END $$;

ALTER TABLE public.moniteurs
  ALTER COLUMN numero_matricule SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS moniteurs_numero_matricule_uidx
  ON public.moniteurs(numero_matricule);

-- Isoler la table : seuls les accès serveur via service_role sont prévus.
-- Le client navigateur ne doit pas interroger directement les dossiers moniteurs.
ALTER TABLE public.moniteurs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.moniteurs FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.moniteurs_numero_matricule_seq FROM anon, authenticated;

-- Privilèges SQL réservés au client administratif utilisé côté serveur.
GRANT USAGE ON SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.moniteurs, public.personnes, public.profils
  TO service_role;

GRANT SELECT
  ON TABLE public.seances_conduite
  TO service_role;

GRANT USAGE, SELECT
  ON SEQUENCE public.moniteurs_numero_matricule_seq
  TO service_role;

-- Vérification rapide des privilèges nécessaires.
SELECT
  has_table_privilege('service_role', 'public.moniteurs', 'SELECT') AS lecture_moniteurs,
  has_table_privilege('service_role', 'public.moniteurs', 'INSERT') AS creation_moniteurs,
  has_table_privilege('service_role', 'public.personnes', 'INSERT') AS creation_personnes,
  has_table_privilege('service_role', 'public.profils', 'INSERT') AS creation_profils,
  has_table_privilege('service_role', 'public.seances_conduite', 'SELECT') AS lecture_seances,
  has_sequence_privilege('service_role', 'public.moniteurs_numero_matricule_seq', 'USAGE') AS usage_sequence;
