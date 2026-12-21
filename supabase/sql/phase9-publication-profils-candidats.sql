-- ============================================================================
-- AUTODESK — PHASE 9
-- Correctif robuste de publication QCM, paramètres de profil et dossier candidat.
-- Prérequis : migrations Phase 6, 7 et 8 déjà exécutées.
-- Migration additive : ne supprime aucune question, réponse ou donnée métier.
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Vérifier les colonnes réellement utilisées par le code QCM.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_table TEXT;
  v_column TEXT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['questions', 'options_reponse', 'reponses_correctes_questions'] LOOP
    IF to_regclass('public.' || v_table) IS NULL THEN
      RAISE EXCEPTION 'Table QCM absente : public.%. Exécute les migrations précédentes.', v_table;
    END IF;
  END LOOP;

  FOREACH v_column IN ARRAY ARRAY['id', 'enonce', 'explication', 'illustration_path', 'actif'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'questions' AND column_name = v_column
    ) THEN
      RAISE EXCEPTION 'Colonne QCM attendue absente : public.questions.%.', v_column;
    END IF;
  END LOOP;

  FOREACH v_column IN ARRAY ARRAY['id', 'question_id', 'texte', 'position'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'options_reponse' AND column_name = v_column
    ) THEN
      RAISE EXCEPTION 'Colonne QCM attendue absente : public.options_reponse.%.', v_column;
    END IF;
  END LOOP;

  FOREACH v_column IN ARRAY ARRAY['question_id', 'option_reponse_id'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'reponses_correctes_questions' AND column_name = v_column
    ) THEN
      RAISE EXCEPTION 'Colonne QCM attendue absente : public.reponses_correctes_questions.%.', v_column;
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Normaliser les colonnes de statut des propositions et bonnes réponses.
-- ---------------------------------------------------------------------------
ALTER TABLE public.options_reponse
  ADD COLUMN IF NOT EXISTS actif BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE public.reponses_correctes_questions
  ADD COLUMN IF NOT EXISTS actif BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_options_reponse_question_actives_phase9
  ON public.options_reponse (question_id, position)
  WHERE actif IS TRUE;

CREATE INDEX IF NOT EXISTS idx_reponses_correctes_question_actives_phase9
  ON public.reponses_correctes_questions (question_id)
  WHERE actif IS TRUE;

-- ---------------------------------------------------------------------------
-- 3. Retirer les anciens déclencheurs personnalisés des tables QCM.
-- Le contrôle et l'enregistrement atomiques sont maintenant centralisés dans
-- la fonction SECURITY DEFINER ci-dessous. Les déclencheurs internes FK ne
-- sont pas concernés (t.isinternal = TRUE).
-- Ceci neutralise notamment les anciens déclencheurs qui lisaient encore
-- options_reponse.est_correcte, colonne supprimée en Phase 6.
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
    WHERE n.nspname = 'public'
      AND c.relname IN ('questions', 'options_reponse', 'reponses_correctes_questions')
      AND NOT t.tgisinternal
  LOOP
    EXECUTE pg_catalog.format('DROP TRIGGER IF EXISTS %I ON public.%I', v_trigger.tgname, v_trigger.table_name);
  END LOOP;
END $$;

-- La fonction historique peut rester définie sans déclencheur ; elle n’est plus appelée.

-- ---------------------------------------------------------------------------
-- 4. Enregistrement transactionnel d'une question directement publiée.
-- Les identifiants de propositions déjà utilisés sont conservés pour ne pas
-- casser les réponses historiques. Les anciennes lignes non réutilisées sont
-- simplement désactivées.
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
SET search_path = pg_catalog, public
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
  IF p_enonce IS NULL OR pg_catalog.btrim(p_enonce) = '' OR pg_catalog.length(p_enonce) > 8000 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'QUESTION_ENONCE_INVALIDE';
  END IF;

  IF p_options IS NULL OR pg_catalog.jsonb_typeof(p_options) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'QUESTION_OPTIONS_INVALIDES';
  END IF;

  IF pg_catalog.jsonb_array_length(p_options) < 2 OR pg_catalog.jsonb_array_length(p_options) > 20 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'QUESTION_OPTIONS_INVALIDES';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.jsonb_array_elements(p_options) AS opt(item)
    WHERE pg_catalog.jsonb_typeof(opt.item) <> 'object'
       OR pg_catalog.btrim(COALESCE(opt.item->>'texte', '')) = ''
       OR pg_catalog.length(COALESCE(opt.item->>'texte', '')) > 1000
       OR (opt.item ? 'correcte' AND pg_catalog.jsonb_typeof(opt.item->'correcte') <> 'boolean')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'QUESTION_OPTIONS_INVALIDES';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.jsonb_array_elements(p_options) AS opt(item)
    WHERE COALESCE((opt.item->>'correcte')::BOOLEAN, FALSE) IS TRUE
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'QUESTION_SANS_REPONSE_CORRECTE';
  END IF;

  IF p_question_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'QUESTION_IDENTIFIANT_MANQUANT';
  END IF;
  v_question_id := p_question_id;

  -- Verrouillage de la question : deux sauvegardes simultanées ne peuvent pas
  -- réutiliser les mêmes identifiants de propositions en parallèle.
  PERFORM 1
  FROM public.questions q
  WHERE q.id = v_question_id
  FOR UPDATE;

  IF FOUND THEN
    UPDATE public.questions
    SET actif = FALSE
    WHERE id = v_question_id;
  ELSE
    INSERT INTO public.questions (id, enonce, explication, illustration_path, actif)
    VALUES (
      v_question_id,
      pg_catalog.btrim(p_enonce),
      NULLIF(pg_catalog.btrim(COALESCE(p_explication, '')), ''),
      p_illustration_path,
      FALSE
    );
  END IF;

  SELECT pg_catalog.array_agg(o.id ORDER BY o.position, o.id)
  INTO v_option_ids
  FROM public.options_reponse o
  WHERE o.question_id = v_question_id;

  UPDATE public.options_reponse
  SET actif = FALSE
  WHERE question_id = v_question_id;

  UPDATE public.reponses_correctes_questions
  SET actif = FALSE
  WHERE question_id = v_question_id;

  FOR v_item IN
    SELECT value FROM pg_catalog.jsonb_array_elements(p_options)
  LOOP
    v_position := v_position + 1;
    v_texte := pg_catalog.btrim(v_item->>'texte');
    v_correcte := COALESCE((v_item->>'correcte')::BOOLEAN, FALSE);
    v_option_id := NULL;

    IF v_option_ids IS NOT NULL AND pg_catalog.cardinality(v_option_ids) >= v_position THEN
      UPDATE public.options_reponse
      SET texte = v_texte,
          position = v_position,
          actif = TRUE
      WHERE id = v_option_ids[v_position]
        AND question_id = v_question_id
      RETURNING id INTO v_option_id;
    END IF;

    IF v_option_id IS NULL THEN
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

  -- Dernière opération : publication après vérification des options actives.
  UPDATE public.questions
  SET enonce = pg_catalog.btrim(p_enonce),
      explication = NULLIF(pg_catalog.btrim(COALESCE(p_explication, '')), ''),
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

GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.questions TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.options_reponse TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.reponses_correctes_questions TO service_role;

-- ---------------------------------------------------------------------------
-- 5. Nouveaux champs administratifs du dossier candidat.
-- Valeurs initiales : dossier incomplet pour les dossiers déjà existants.
-- ---------------------------------------------------------------------------
ALTER TABLE public.candidats
  ADD COLUMN IF NOT EXISTS categorie_permis TEXT,
  ADD COLUMN IF NOT EXISTS statut_dossier TEXT NOT NULL DEFAULT 'incomplet';

ALTER TABLE public.candidats
  DROP CONSTRAINT IF EXISTS chk_candidats_categorie_permis_phase9;
ALTER TABLE public.candidats
  ADD CONSTRAINT chk_candidats_categorie_permis_phase9
  CHECK (categorie_permis IS NULL OR categorie_permis IN ('A1', 'A2', 'A3', 'B', 'C', 'D', 'E', 'F'));

ALTER TABLE public.candidats
  DROP CONSTRAINT IF EXISTS chk_candidats_statut_dossier_phase9;
ALTER TABLE public.candidats
  ADD CONSTRAINT chk_candidats_statut_dossier_phase9
  CHECK (statut_dossier IN ('complet', 'incomplet'));

COMMENT ON COLUMN public.candidats.categorie_permis IS
  'Catégorie de permis visée par le candidat : A1, A2, A3, B, C, D, E ou F.';
COMMENT ON COLUMN public.candidats.statut_dossier IS
  'État administratif des pièces fournies : complet ou incomplet.';

COMMIT;

-- Demande à PostgREST de recharger la description des fonctions et colonnes.
NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- VÉRIFICATIONS À LIRE : les colonnes de permissions doivent être TRUE.
-- La dernière requête compte les questions existantes (0/0 est normal si la
-- banque est encore vide ; ce n'est PAS un contrôle des permissions).
-- ============================================================================
SELECT
  has_function_privilege('service_role', 'public.enregistrer_question_publiee_auto_desk(uuid,text,text,text,jsonb)', 'EXECUTE') AS execution_rpc_publication,
  has_table_privilege('service_role', 'public.questions', 'SELECT') AS lecture_questions,
  has_table_privilege('service_role', 'public.questions', 'INSERT') AS creation_questions,
  has_table_privilege('service_role', 'public.questions', 'UPDATE') AS modification_questions,
  has_table_privilege('service_role', 'public.options_reponse', 'SELECT') AS lecture_options,
  has_table_privilege('service_role', 'public.options_reponse', 'INSERT') AS creation_options,
  has_table_privilege('service_role', 'public.options_reponse', 'UPDATE') AS modification_options,
  has_table_privilege('service_role', 'public.reponses_correctes_questions', 'SELECT') AS lecture_bonnes_reponses,
  has_table_privilege('service_role', 'public.reponses_correctes_questions', 'INSERT') AS creation_bonnes_reponses,
  has_table_privilege('service_role', 'public.reponses_correctes_questions', 'UPDATE') AS modification_bonnes_reponses;

SELECT
  COUNT(*) FILTER (WHERE actif IS TRUE) AS questions_publiees,
  COUNT(*) FILTER (WHERE actif IS FALSE) AS questions_inactives
FROM public.questions;

SELECT
  table_name,
  column_name,
  data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('questions', 'options_reponse', 'reponses_correctes_questions', 'candidats')
  AND column_name IN ('id', 'enonce', 'actif', 'question_id', 'texte', 'position', 'option_reponse_id', 'categorie_permis', 'statut_dossier')
ORDER BY table_name, ordinal_position;


-- Aucun déclencheur personnalisé ne doit rester sur les trois tables QCM :
-- toute validation et publication est maintenant centralisée dans la RPC.
SELECT
  c.relname AS table_qcm,
  t.tgname AS declencheur_restant,
  p.proname AS fonction_associee
FROM pg_catalog.pg_trigger t
JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
JOIN pg_catalog.pg_proc p ON p.oid = t.tgfoid
WHERE n.nspname = 'public'
  AND c.relname IN ('questions', 'options_reponse', 'reponses_correctes_questions')
  AND NOT t.tgisinternal
ORDER BY c.relname, t.tgname;
