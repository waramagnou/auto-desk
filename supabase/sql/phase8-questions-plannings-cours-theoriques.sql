-- ============================================================================
-- AUTODESK — PHASE 8
-- Banque de questions publiée directement, édition continue, correction du
-- déclencheur historique est_correcte et planification des cours théoriques.
--
-- Prérequis : migrations Phase 4, Phase 6, Phase 7 et correctif des droits
-- service_role déjà exécutés dans le projet Supabase utilisé par AutoDesk.
-- Migration additive : elle ne supprime aucune question, tentative, réponse,
-- séance de conduite, paiement, candidat ou moniteur.
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Vérifications minimales du schéma existant.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.questions') IS NULL
     OR to_regclass('public.options_reponse') IS NULL
     OR to_regclass('public.reponses_correctes_questions') IS NULL THEN
    RAISE EXCEPTION 'Les trois tables de la banque QCM doivent exister avant la Phase 8.';
  END IF;
  IF to_regclass('public.seances_conduite') IS NULL
     OR to_regclass('public.candidats') IS NULL
     OR to_regclass('public.moniteurs') IS NULL
     OR to_regclass('public.profils') IS NULL THEN
    RAISE EXCEPTION 'Les tables candidats, moniteurs, profils et seances_conduite sont nécessaires à la Phase 8.';
  END IF;
  IF to_regclass('public.examens_blancs_programmes') IS NULL
     OR to_regclass('public.questions_programmes_examens_blancs') IS NULL
     OR to_regclass('public.questions_tentatives_examens_blancs') IS NULL
     OR to_regclass('public.tentatives_examens_blancs') IS NULL
     OR to_regclass('public.reponses_examens_blancs') IS NULL THEN
    RAISE EXCEPTION 'Les tables de programmes, questions affectées et tentatives d''examens Phase 6/7 sont nécessaires à la Phase 8.';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Permettre de conserver les anciennes options/réponses tout en remplaçant
--    le contenu actif d'une question sans supprimer les lignes référencées
--    par les tentatives historiques.
-- ---------------------------------------------------------------------------
ALTER TABLE public.options_reponse
  ADD COLUMN IF NOT EXISTS actif BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE public.reponses_correctes_questions
  ADD COLUMN IF NOT EXISTS actif BOOLEAN NOT NULL DEFAULT TRUE;

-- Chaque examen conserve sa propre copie du contenu pédagogique. Une édition
-- ultérieure de la banque ne modifie donc ni un examen planifié ni une tentative
-- déjà commencée. Les colonnes sont ajoutées sans supprimer les historiques.
ALTER TABLE public.questions_programmes_examens_blancs
  ADD COLUMN IF NOT EXISTS enonce_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS illustration_path_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS options_snapshot JSONB,
  ADD COLUMN IF NOT EXISTS bonnes_reponses_snapshot UUID[];

ALTER TABLE public.questions_tentatives_examens_blancs
  ADD COLUMN IF NOT EXISTS enonce_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS illustration_path_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS options_snapshot JSONB,
  ADD COLUMN IF NOT EXISTS bonnes_reponses_snapshot UUID[];

-- Reconstituer une photographie initiale pour les anciens programmes et
-- tentatives encore présents. Les résultats déjà enregistrés ne sont pas
-- recalculés : leur score reste celui sauvegardé dans la tentative.
UPDATE public.questions_programmes_examens_blancs qp
SET enonce_snapshot = q.enonce,
    illustration_path_snapshot = q.illustration_path,
    options_snapshot = COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', o.id, 'texte', o.texte, 'position', o.position) ORDER BY o.position, o.id)
      FROM public.options_reponse o
      WHERE o.question_id = q.id AND o.actif IS TRUE
    ), '[]'::jsonb),
    bonnes_reponses_snapshot = COALESCE((
      SELECT array_agg(r.option_reponse_id ORDER BY r.option_reponse_id)
      FROM public.reponses_correctes_questions r
      WHERE r.question_id = q.id AND r.actif IS TRUE
    ), ARRAY[]::UUID[])
FROM public.questions q
WHERE qp.question_id = q.id
  AND qp.enonce_snapshot IS NULL;

UPDATE public.questions_tentatives_examens_blancs qt
SET enonce_snapshot = q.enonce,
    illustration_path_snapshot = q.illustration_path,
    options_snapshot = COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', o.id, 'texte', o.texte, 'position', o.position) ORDER BY o.position, o.id)
      FROM public.options_reponse o
      WHERE o.question_id = q.id AND o.actif IS TRUE
    ), '[]'::jsonb),
    bonnes_reponses_snapshot = COALESCE((
      SELECT array_agg(r.option_reponse_id ORDER BY r.option_reponse_id)
      FROM public.reponses_correctes_questions r
      WHERE r.question_id = q.id AND r.actif IS TRUE
    ), ARRAY[]::UUID[])
FROM public.questions q
WHERE qt.question_id = q.id
  AND qt.enonce_snapshot IS NULL;

CREATE INDEX IF NOT EXISTS idx_options_reponse_question_actives
  ON public.options_reponse (question_id, position)
  WHERE actif IS TRUE;

CREATE INDEX IF NOT EXISTS idx_reponses_correctes_question_actives
  ON public.reponses_correctes_questions (question_id)
  WHERE actif IS TRUE;

-- ---------------------------------------------------------------------------
-- 3. Retirer tout ancien déclencheur attaché à questions dont la fonction
--    référence encore options_reponse.est_correcte (colonne supprimée en
--    Phase 6 lorsque les bonnes réponses ont été séparées).
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_trigger RECORD;
BEGIN
  FOR v_trigger IN
    SELECT t.tgname, c.relname AS table_name
    FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_catalog.pg_proc p ON p.oid = t.tgfoid
    WHERE n.nspname = 'public'
      AND c.relname IN ('questions', 'options_reponse', 'reponses_correctes_questions')
      AND NOT t.tgisinternal
      AND p.prosrc ILIKE '%est_correcte%'
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', v_trigger.tgname, v_trigger.table_name);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.verifier_publication_question_auto_desk()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_nombre_options INTEGER;
  v_nombre_correctes INTEGER;
BEGIN
  IF NEW.actif IS TRUE THEN
    SELECT COUNT(*) INTO v_nombre_options
    FROM public.options_reponse o
    WHERE o.question_id = NEW.id
      AND o.actif IS TRUE;

    SELECT COUNT(*) INTO v_nombre_correctes
    FROM public.reponses_correctes_questions r
    WHERE r.question_id = NEW.id
      AND r.actif IS TRUE;

    IF v_nombre_options < 2 THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'QUESTION_PUBLICATION_MINIMUM_DEUX_OPTIONS';
    END IF;
    IF v_nombre_correctes < 1 THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'QUESTION_PUBLICATION_SANS_REPONSE_CORRECTE';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_verifier_publication_question_auto_desk_insert ON public.questions;
DROP TRIGGER IF EXISTS trg_verifier_publication_question_auto_desk_update ON public.questions;
CREATE TRIGGER trg_verifier_publication_question_auto_desk_insert
  BEFORE INSERT ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.verifier_publication_question_auto_desk();
CREATE TRIGGER trg_verifier_publication_question_auto_desk_update
  BEFORE UPDATE OF actif ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.verifier_publication_question_auto_desk();

-- ---------------------------------------------------------------------------
-- 4. Enregistrement atomique : une soumission crée ou met à jour une question,
--    remplace ses options actives et ses bonnes réponses, puis la publie.
--    Les anciennes options/réponses sont désactivées, jamais supprimées :
--    leurs identifiants restent valides pour les lignes d'historique.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enregistrer_question_publiee_auto_desk(
  p_question_id UUID,
  p_enonce TEXT,
  p_explication TEXT,
  p_illustration_path TEXT,
  p_options JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_question_id UUID;
  v_option_ids UUID[];
  v_option_id UUID;
  v_item JSONB;
  v_position INTEGER := 0;
  v_texte TEXT;
  v_correcte BOOLEAN;
BEGIN
  IF p_enonce IS NULL OR BTRIM(p_enonce) = '' OR LENGTH(p_enonce) > 8000 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'QUESTION_ENONCE_INVALIDE';
  END IF;
  IF p_options IS NULL OR jsonb_typeof(p_options) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'QUESTION_OPTIONS_INVALIDES';
  END IF;
  IF jsonb_array_length(p_options) < 2 OR jsonb_array_length(p_options) > 20 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'QUESTION_OPTIONS_INVALIDES';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_options) AS opt(item)
    WHERE jsonb_typeof(opt.item) <> 'object'
       OR BTRIM(COALESCE(opt.item->>'texte', '')) = ''
       OR LENGTH(COALESCE(opt.item->>'texte', '')) > 1000
       OR (opt.item ? 'correcte' AND jsonb_typeof(opt.item->'correcte') <> 'boolean')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'QUESTION_OPTIONS_INVALIDES';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_options) AS opt(item)
    WHERE COALESCE((opt.item->>'correcte')::BOOLEAN, FALSE) IS TRUE
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'QUESTION_SANS_BONNE_REPONSE';
  END IF;

  v_question_id := COALESCE(p_question_id, gen_random_uuid());
  PERFORM 1
  FROM public.questions q
  WHERE q.id = v_question_id
  FOR UPDATE;

  IF FOUND THEN
    UPDATE public.questions SET actif = FALSE WHERE id = v_question_id;
  ELSE
    INSERT INTO public.questions (id, enonce, explication, illustration_path, actif)
    VALUES (v_question_id, BTRIM(p_enonce), NULLIF(BTRIM(COALESCE(p_explication, '')), ''), p_illustration_path, FALSE);
  END IF;

  SELECT array_agg(o.id ORDER BY o.position, o.id)
  INTO v_option_ids
  FROM public.options_reponse o
  WHERE o.question_id = v_question_id;

  UPDATE public.options_reponse
  SET actif = FALSE
  WHERE question_id = v_question_id;

  UPDATE public.reponses_correctes_questions
  SET actif = FALSE
  WHERE question_id = v_question_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_options)
  LOOP
    v_position := v_position + 1;
    v_texte := BTRIM(v_item->>'texte');
    v_correcte := COALESCE((v_item->>'correcte')::BOOLEAN, FALSE);

    IF v_option_ids IS NOT NULL AND CARDINALITY(v_option_ids) >= v_position THEN
      v_option_id := v_option_ids[v_position];
      UPDATE public.options_reponse
      SET texte = v_texte, position = v_position, actif = TRUE
      WHERE id = v_option_id AND question_id = v_question_id;
    ELSE
      INSERT INTO public.options_reponse (question_id, texte, position, actif)
      VALUES (v_question_id, v_texte, v_position, TRUE)
      RETURNING id INTO v_option_id;
    END IF;

    IF v_correcte THEN
      UPDATE public.reponses_correctes_questions
      SET actif = TRUE
      WHERE question_id = v_question_id
        AND option_reponse_id = v_option_id;
      IF NOT FOUND THEN
        INSERT INTO public.reponses_correctes_questions
          (question_id, option_reponse_id, actif)
        VALUES (v_question_id, v_option_id, TRUE);
      END IF;
    END IF;
  END LOOP;

  UPDATE public.questions
  SET enonce = BTRIM(p_enonce),
      explication = NULLIF(BTRIM(COALESCE(p_explication, '')), ''),
      illustration_path = p_illustration_path,
      actif = TRUE
  WHERE id = v_question_id;

  RETURN v_question_id;
END;
$$;

REVOKE ALL ON FUNCTION public.enregistrer_question_publiee_auto_desk(UUID, TEXT, TEXT, TEXT, JSONB)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enregistrer_question_publiee_auto_desk(UUID, TEXT, TEXT, TEXT, JSONB)
  TO service_role;

-- ---------------------------------------------------------------------------
-- 5. Enregistrer les choix seulement parmi les propositions encore actives.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enregistrer_reponses_examen_blanc(
  p_tentative_id UUID,
  p_question_id UUID,
  p_option_ids UUID[]
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_debut TIMESTAMPTZ;
  v_duree INTEGER;
  v_statut TEXT;
  v_options_snapshot JSONB;
BEGIN
  SELECT t.debut, t.duree_autorisee_secondes, t.statut::TEXT
  INTO v_debut, v_duree, v_statut
  FROM public.tentatives_examens_blancs t
  WHERE t.id = p_tentative_id
  FOR UPDATE;

  IF NOT FOUND OR v_statut <> 'en_cours' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'EXAMEN_NON_ACTIF';
  END IF;
  IF pg_catalog.clock_timestamp() >= v_debut + (v_duree * INTERVAL '1 second') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'EXAMEN_EXPIRE';
  END IF;

  SELECT qt.options_snapshot INTO v_options_snapshot
  FROM public.questions_tentatives_examens_blancs qt
  WHERE qt.tentative_id = p_tentative_id AND qt.question_id = p_question_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'QUESTION_HORS_EXAMEN';
  END IF;

  -- Les tentatives créées après la Phase 8 valident leurs choix dans la copie
  -- figée. Les anciens examens sans copie utilisent encore les lignes actives.
  IF v_options_snapshot IS NOT NULL THEN
    IF EXISTS (
      SELECT 1
      FROM pg_catalog.unnest(COALESCE(p_option_ids, ARRAY[]::UUID[])) AS choix(id)
      WHERE NOT EXISTS (
        SELECT 1 FROM pg_catalog.jsonb_array_elements(v_options_snapshot) AS option_snapshot(item)
        WHERE option_snapshot.item->>'id' = choix.id::TEXT
      )
    ) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'OPTION_INVALIDE';
    END IF;
  ELSE
    IF EXISTS (
      SELECT 1
      FROM pg_catalog.unnest(COALESCE(p_option_ids, ARRAY[]::UUID[])) AS choix(id)
      WHERE NOT EXISTS (
        SELECT 1 FROM public.options_reponse o
        WHERE o.id = choix.id AND o.question_id = p_question_id AND o.actif IS TRUE
      )
    ) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'OPTION_INVALIDE';
    END IF;
  END IF;

  DELETE FROM public.reponses_examens_blancs r
  WHERE r.tentative_id = p_tentative_id AND r.question_id = p_question_id;

  INSERT INTO public.reponses_examens_blancs (tentative_id, question_id, option_reponse_id)
  SELECT p_tentative_id, p_question_id, choix.id
  FROM (
    SELECT DISTINCT pg_catalog.unnest(COALESCE(p_option_ids, ARRAY[]::UUID[])) AS id
  ) choix;
END;
$$;

REVOKE ALL ON FUNCTION public.enregistrer_reponses_examen_blanc(UUID, UUID, UUID[])
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enregistrer_reponses_examen_blanc(UUID, UUID, UUID[])
  TO service_role;

-- Les anciennes questions valides qui étaient restées en brouillon sont
-- publiées automatiquement. Les questions incomplètes restent non actives.
UPDATE public.questions q
SET actif = TRUE
WHERE q.actif IS FALSE
  AND (SELECT COUNT(*) FROM public.options_reponse o WHERE o.question_id = q.id AND o.actif IS TRUE) >= 2
  AND (SELECT COUNT(*) FROM public.reponses_correctes_questions r WHERE r.question_id = q.id AND r.actif IS TRUE) >= 1;

-- Droits du serveur Next.js sur les objets ajoutés/complétés.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.options_reponse, public.reponses_correctes_questions TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.questions_programmes_examens_blancs, public.questions_tentatives_examens_blancs TO service_role;

-- ---------------------------------------------------------------------------
-- 6. Planifier les cours théoriques collectifs.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cours_theoriques (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titre VARCHAR(160) NOT NULL,
  description TEXT,
  lieu VARCHAR(180),
  moniteur_id UUID NOT NULL REFERENCES public.moniteurs(id) ON DELETE RESTRICT,
  date_heure_debut TIMESTAMPTZ NOT NULL,
  duree_prevue_minutes INTEGER NOT NULL CHECK (duree_prevue_minutes BETWEEN 15 AND 480),
  statut TEXT NOT NULL DEFAULT 'planifiee'
    CHECK (statut IN ('planifiee', 'en_cours', 'terminee', 'annulee')),
  observations TEXT,
  cree_par UUID REFERENCES public.profils(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_cours_theoriques_titre CHECK (BTRIM(titre) <> '')
);

CREATE TABLE IF NOT EXISTS public.cours_theoriques_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cours_id UUID NOT NULL REFERENCES public.cours_theoriques(id) ON DELETE CASCADE,
  candidat_id UUID NOT NULL REFERENCES public.candidats(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_cours_theoriques_participant UNIQUE (cours_id, candidat_id)
);

CREATE INDEX IF NOT EXISTS idx_cours_theoriques_moniteur_date
  ON public.cours_theoriques (moniteur_id, date_heure_debut DESC);
CREATE INDEX IF NOT EXISTS idx_cours_theoriques_participants_candidat
  ON public.cours_theoriques_participants (candidat_id, cours_id);
CREATE INDEX IF NOT EXISTS idx_cours_theoriques_participants_cours
  ON public.cours_theoriques_participants (cours_id, candidat_id);

ALTER TABLE public.cours_theoriques ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cours_theoriques_participants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cours_theoriques, public.cours_theoriques_participants
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cours_theoriques,
  public.cours_theoriques_participants TO service_role;

CREATE OR REPLACE FUNCTION public.mettre_a_jour_cours_theorique_updated_at_auto_desk()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_cours_theoriques_updated_at_auto_desk ON public.cours_theoriques;
CREATE TRIGGER trg_cours_theoriques_updated_at_auto_desk
  BEFORE UPDATE ON public.cours_theoriques
  FOR EACH ROW EXECUTE FUNCTION public.mettre_a_jour_cours_theorique_updated_at_auto_desk();

COMMIT;

-- ============================================================================
-- VÉRIFICATIONS : les colonnes de droits doivent afficher TRUE.
-- ============================================================================
SELECT
  has_column_privilege('service_role', 'public.options_reponse', 'actif', 'UPDATE') AS modification_options_actif,
  has_column_privilege('service_role', 'public.reponses_correctes_questions', 'actif', 'UPDATE') AS modification_bonnes_reponses_actif,
  has_function_privilege('service_role', 'public.enregistrer_question_publiee_auto_desk(uuid,text,text,text,jsonb)', 'EXECUTE') AS enregistrer_question,
  has_table_privilege('service_role', 'public.cours_theoriques', 'SELECT') AS lecture_cours_theoriques,
  has_table_privilege('service_role', 'public.cours_theoriques', 'INSERT') AS creation_cours_theoriques,
  has_table_privilege('service_role', 'public.cours_theoriques_participants', 'SELECT') AS lecture_participants_cours,
  has_table_privilege('service_role', 'public.cours_theoriques_participants', 'INSERT') AS creation_participants_cours;

SELECT
  COUNT(*) FILTER (WHERE actif IS TRUE) AS questions_publiees,
  COUNT(*) FILTER (WHERE actif IS FALSE) AS questions_inactives
FROM public.questions;
