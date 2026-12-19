-- ============================================================================
-- AUTODESK — PHASE 6
-- Banque de QCM sans catégories, examens blancs par code d'accès,
-- sécurisation du parcours candidat et indicateurs du Gérant.
--
-- À exécuter dans Supabase > SQL Editor APRÈS les scripts des phases 2, 3,
-- 4 et la création des tables QCM/examens des discussions précédentes.
--
-- IMPORTANT : le script Phase 5 précédent n'a pas été exécuté à cause d'une
-- erreur de syntaxe. Ne le relance pas. Cette migration remplace sa partie
-- utile et retire définitivement les catégories.
--
-- Les questions, propositions, réponses correctes, examens déjà enregistrés,
-- paiements, séances et dossiers ne sont pas supprimés.
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 0. Vérifier les tables métier préexistantes.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_table TEXT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'profils',
    'candidats',
    'moniteurs',
    'vehicules',
    'seances_conduite',
    'paiements',
    'questions',
    'options_reponse',
    'reponses_correctes_questions',
    'tentatives_examens_blancs',
    'questions_tentatives_examens_blancs',
    'reponses_examens_blancs'
  ] LOOP
    IF to_regclass('public.' || v_table) IS NULL THEN
      RAISE EXCEPTION 'Table requise absente : public.%. Vérifie les migrations des phases précédentes.', v_table;
    END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'questions'
      AND column_name = 'illustration_path'
  ) THEN
    RAISE EXCEPTION 'La colonne questions.illustration_path est absente. Vérifie la migration de la banque QCM et le bucket illustrations-questions.';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 1. Supprimer les catégories du modèle.
--    Les énoncés, propositions, images et bonnes réponses sont conservés.
--    Seules les anciennes associations de catégorie sont retirées.
-- ---------------------------------------------------------------------------
ALTER TABLE public.questions
  DROP COLUMN IF EXISTS categorie_id;

ALTER TABLE public.questions_tentatives_examens_blancs
  DROP COLUMN IF EXISTS categorie_id;

-- La table QCM historique ne possédait pas de date de création. On ajoute
-- cette colonne pour permettre un classement stable de la banque de questions.
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_questions_created_at
  ON public.questions (created_at DESC, id);

DROP INDEX IF EXISTS public.idx_questions_tentatives_categorie;
DROP TABLE IF EXISTS public.categories_questions CASCADE;

-- ---------------------------------------------------------------------------
-- 2. Paramètres par défaut utilisés lors de la planification d'un examen.
--    Valeurs initiales de travail, modifiables par le Gérant.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.configuration_examens_blancs (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  nombre_questions INTEGER NOT NULL DEFAULT 20 CHECK (nombre_questions BETWEEN 1 AND 500),
  duree_minutes INTEGER NOT NULL DEFAULT 30 CHECK (duree_minutes BETWEEN 1 AND 300),
  seuil_reussite NUMERIC(5,2) NOT NULL DEFAULT 80 CHECK (seuil_reussite BETWEEN 0 AND 100),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.configuration_examens_blancs (
  id, nombre_questions, duree_minutes, seuil_reussite
)
VALUES (1, 20, 30, 80)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.configuration_examens_blancs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.configuration_examens_blancs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.configuration_examens_blancs TO service_role;

-- Fonction de contrôle du Gérant utilisée par les politiques RLS ci-dessous.
-- Elle est créée ici avant toute politique qui la référence.
CREATE OR REPLACE FUNCTION public.est_gerant_auto_ecole()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profils p
    WHERE p.id = auth.uid()
      AND p.role::TEXT = 'gerant'
      AND p.actif IS TRUE
  );
$$;

REVOKE ALL ON FUNCTION public.est_gerant_auto_ecole() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.est_gerant_auto_ecole() TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Planification nominative des examens blancs avec code d'accès unique.
--    Un programme appartient à un candidat et possède une fenêtre de validité.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.examens_blancs_programmes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidat_id UUID NOT NULL,
  code_acces VARCHAR(12) NOT NULL UNIQUE,
  titre VARCHAR(160) NOT NULL DEFAULT 'Examen blanc du code de la route',
  date_heure_debut TIMESTAMPTZ NOT NULL,
  date_heure_fin TIMESTAMPTZ NOT NULL,
  nombre_questions INTEGER NOT NULL,
  duree_minutes INTEGER NOT NULL,
  seuil_reussite NUMERIC(5,2) NOT NULL,
  actif BOOLEAN NOT NULL DEFAULT TRUE,
  cree_par UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_examens_programmes_candidat
    FOREIGN KEY (candidat_id) REFERENCES public.candidats(id) ON DELETE RESTRICT,
  CONSTRAINT fk_examens_programmes_createur
    FOREIGN KEY (cree_par) REFERENCES public.profils(id) ON DELETE SET NULL,
  CONSTRAINT chk_code_acces_format
    CHECK (code_acces = UPPER(code_acces) AND code_acces ~ '^[A-Z0-9]{8}$'),
  CONSTRAINT chk_programme_periode
    CHECK (date_heure_fin > date_heure_debut),
  CONSTRAINT chk_programme_questions
    CHECK (nombre_questions BETWEEN 1 AND 500),
  CONSTRAINT chk_programme_duree
    CHECK (duree_minutes BETWEEN 1 AND 300),
  CONSTRAINT chk_programme_seuil
    CHECK (seuil_reussite BETWEEN 0 AND 100),
  CONSTRAINT chk_programme_titre
    CHECK (BTRIM(titre) <> '')
);

CREATE INDEX IF NOT EXISTS idx_examens_programmes_candidat_date
  ON public.examens_blancs_programmes (candidat_id, date_heure_debut DESC);

CREATE INDEX IF NOT EXISTS idx_examens_programmes_code_actif
  ON public.examens_blancs_programmes (code_acces)
  WHERE actif IS TRUE;

ALTER TABLE public.examens_blancs_programmes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.examens_blancs_programmes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.examens_blancs_programmes TO service_role;

DROP POLICY IF EXISTS personnel_gerer_examens_blancs_programmes
  ON public.examens_blancs_programmes;
DROP POLICY IF EXISTS gerant_gerer_examens_blancs_programmes_auto_desk
  ON public.examens_blancs_programmes;
CREATE POLICY gerant_gerer_examens_blancs_programmes_auto_desk
  ON public.examens_blancs_programmes
  FOR ALL TO authenticated
  USING (public.est_gerant_auto_ecole())
  WITH CHECK (public.est_gerant_auto_ecole());

-- ---------------------------------------------------------------------------
-- 4. Relier les tentatives aux programmes, et conserver le seuil appliqué.
--    Les tentatives antérieures restent consultables (programme_id NULL).
-- ---------------------------------------------------------------------------
ALTER TABLE public.tentatives_examens_blancs
  ADD COLUMN IF NOT EXISTS seuil_reussite NUMERIC(5,2) NOT NULL DEFAULT 80;

ALTER TABLE public.tentatives_examens_blancs
  ADD COLUMN IF NOT EXISTS programme_id UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.tentatives_examens_blancs'::regclass
      AND conname = 'fk_tentatives_programme_auto_desk'
  ) THEN
    ALTER TABLE public.tentatives_examens_blancs
      ADD CONSTRAINT fk_tentatives_programme_auto_desk
      FOREIGN KEY (programme_id)
      REFERENCES public.examens_blancs_programmes(id)
      ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tentatives_programme
  ON public.tentatives_examens_blancs (programme_id)
  WHERE programme_id IS NOT NULL;

-- Une seule tentative est autorisée pour un code de programme donné.
CREATE UNIQUE INDEX IF NOT EXISTS uq_tentative_un_programme
  ON public.tentatives_examens_blancs (programme_id)
  WHERE programme_id IS NOT NULL;

-- Un candidat ne peut conserver qu'une seule tentative ouverte à la fois.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.tentatives_examens_blancs
    WHERE statut = 'en_cours'
    GROUP BY candidat_id
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Plusieurs examens en cours existent pour un même candidat. Clôture les doublons avant de continuer.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_tentatives_un_examen_actif_par_candidat
  ON public.tentatives_examens_blancs (candidat_id)
  WHERE statut = 'en_cours';

-- ---------------------------------------------------------------------------
-- 5. Empêcher la publication d'une question incomplète.
--    Une question publiée doit posséder au moins deux propositions et une
--    bonne réponse (les bonnes réponses restent dans une table confidentielle).
-- ---------------------------------------------------------------------------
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
    WHERE o.question_id = NEW.id;

    SELECT COUNT(*) INTO v_nombre_correctes
    FROM public.reponses_correctes_questions r
    WHERE r.question_id = NEW.id;

    IF v_nombre_options < 2 THEN
      RAISE EXCEPTION USING
        ERRCODE = '23514',
        MESSAGE = 'QUESTION_PUBLICATION_MINIMUM_DEUX_OPTIONS';
    END IF;

    IF v_nombre_correctes < 1 THEN
      RAISE EXCEPTION USING
        ERRCODE = '23514',
        MESSAGE = 'QUESTION_PUBLICATION_SANS_REPONSE_CORRECTE';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_verifier_publication_question_auto_desk_insert
  ON public.questions;
DROP TRIGGER IF EXISTS trg_verifier_publication_question_auto_desk_update
  ON public.questions;

CREATE TRIGGER trg_verifier_publication_question_auto_desk_insert
  BEFORE INSERT ON public.questions
  FOR EACH ROW
  EXECUTE FUNCTION public.verifier_publication_question_auto_desk();

CREATE TRIGGER trg_verifier_publication_question_auto_desk_update
  BEFORE UPDATE OF actif ON public.questions
  FOR EACH ROW
  EXECUTE FUNCTION public.verifier_publication_question_auto_desk();

-- ---------------------------------------------------------------------------
-- 6. Enregistrement atomique des choix pendant une tentative.
--    Seul le serveur (service_role) peut appeler cette fonction.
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

  IF NOT EXISTS (
    SELECT 1
    FROM public.questions_tentatives_examens_blancs qt
    WHERE qt.tentative_id = p_tentative_id
      AND qt.question_id = p_question_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'QUESTION_HORS_EXAMEN';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.unnest(COALESCE(p_option_ids, ARRAY[]::UUID[])) AS choix(id)
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.options_reponse o
      WHERE o.id = choix.id
        AND o.question_id = p_question_id
    )
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'OPTION_INVALIDE';
  END IF;

  DELETE FROM public.reponses_examens_blancs r
  WHERE r.tentative_id = p_tentative_id
    AND r.question_id = p_question_id;

  INSERT INTO public.reponses_examens_blancs (
    tentative_id, question_id, option_reponse_id
  )
  SELECT p_tentative_id, p_question_id, choix.id
  FROM (
    SELECT DISTINCT pg_catalog.unnest(COALESCE(p_option_ids, ARRAY[]::UUID[])) AS id
  ) choix;
END;
$$;

REVOKE ALL ON FUNCTION public.enregistrer_reponses_examen_blanc(UUID, UUID, UUID[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enregistrer_reponses_examen_blanc(UUID, UUID, UUID[]) TO service_role;

-- ---------------------------------------------------------------------------
-- 7. Réserver la banque de questions et les illustrations au Gérant.
--    Les espaces Candidat et Moniteur restent séparés ; ils n'obtiennent
--    aucun accès direct aux réponses correctes.
-- ---------------------------------------------------------------------------
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.options_reponse ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reponses_correctes_questions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS personnel_gerer_questions ON public.questions;
DROP POLICY IF EXISTS gerant_gerer_questions_auto_desk ON public.questions;
CREATE POLICY gerant_gerer_questions_auto_desk
  ON public.questions FOR ALL TO authenticated
  USING (public.est_gerant_auto_ecole())
  WITH CHECK (public.est_gerant_auto_ecole());

DROP POLICY IF EXISTS personnel_gerer_options_reponse ON public.options_reponse;
DROP POLICY IF EXISTS gerant_gerer_options_auto_desk ON public.options_reponse;
CREATE POLICY gerant_gerer_options_auto_desk
  ON public.options_reponse FOR ALL TO authenticated
  USING (public.est_gerant_auto_ecole())
  WITH CHECK (public.est_gerant_auto_ecole());

DROP POLICY IF EXISTS personnel_gestion_reponses_correctes ON public.reponses_correctes_questions;
DROP POLICY IF EXISTS gerant_gerer_reponses_correctes_auto_desk ON public.reponses_correctes_questions;
CREATE POLICY gerant_gerer_reponses_correctes_auto_desk
  ON public.reponses_correctes_questions FOR ALL TO authenticated
  USING (public.est_gerant_auto_ecole())
  WITH CHECK (public.est_gerant_auto_ecole());

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.questions, public.options_reponse, public.reponses_correctes_questions
  TO authenticated;

-- Le serveur Next.js utilise createAdminClient() avec SUPABASE_SECRET_KEY.
-- Ce client agit sous le rôle service_role : ses droits SQL doivent donc être
-- explicites, indépendamment des droits accordés au rôle authenticated.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.questions, public.options_reponse, public.reponses_correctes_questions
  TO service_role;

-- Les espaces d'examen utilisent également ces trois tables historiques.
-- Le client administratif Next.js doit pouvoir lire et enregistrer les
-- tentatives, les questions affectées à chaque tentative et les choix.
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE
    public.tentatives_examens_blancs,
    public.questions_tentatives_examens_blancs,
    public.reponses_examens_blancs
  TO service_role;

REVOKE ALL
  ON public.questions, public.options_reponse, public.reponses_correctes_questions
  FROM anon;

-- Les actions d'écriture Storage (ajout, remplacement et suppression) sont
-- également limitées au Gérant. Le téléchargement demeure public car le
-- bucket illustrations-questions a été configuré comme bucket public.
DROP POLICY IF EXISTS personnel_upload_illustrations_questions ON storage.objects;
DROP POLICY IF EXISTS personnel_supprimer_illustrations_questions ON storage.objects;
DROP POLICY IF EXISTS personnel_remplacer_illustrations_questions ON storage.objects;
DROP POLICY IF EXISTS gerant_upload_illustrations_questions_auto_desk ON storage.objects;
DROP POLICY IF EXISTS gerant_remplacer_illustrations_questions_auto_desk ON storage.objects;
DROP POLICY IF EXISTS gerant_supprimer_illustrations_questions_auto_desk ON storage.objects;

CREATE POLICY gerant_upload_illustrations_questions_auto_desk
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'illustrations-questions'
    AND (storage.foldername(name))[1] = 'questions'
    AND public.est_gerant_auto_ecole()
  );

CREATE POLICY gerant_remplacer_illustrations_questions_auto_desk
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'illustrations-questions'
    AND (storage.foldername(name))[1] = 'questions'
    AND public.est_gerant_auto_ecole()
  )
  WITH CHECK (
    bucket_id = 'illustrations-questions'
    AND (storage.foldername(name))[1] = 'questions'
    AND public.est_gerant_auto_ecole()
  );

CREATE POLICY gerant_supprimer_illustrations_questions_auto_desk
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'illustrations-questions'
    AND (storage.foldername(name))[1] = 'questions'
    AND public.est_gerant_auto_ecole()
  );

-- ---------------------------------------------------------------------------
-- 8. Vue du tableau de bord Gérant (cinq indicateurs demandés).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.vue_tableau_de_bord_gerant AS
WITH paiements_par_candidat AS (
  SELECT p.candidat_id, SUM(p.montant)::NUMERIC(14,2) AS total_paye
  FROM public.paiements p
  GROUP BY p.candidat_id
), finances AS (
  SELECT
    COALESCE(SUM(c.cout_total_formation), 0)::NUMERIC(14,2) AS cout_total,
    COALESCE(SUM(COALESCE(pc.total_paye, 0)), 0)::NUMERIC(14,2) AS total_paye,
    COALESCE(SUM(GREATEST(COALESCE(c.cout_total_formation, 0) - COALESCE(pc.total_paye, 0), 0)), 0)::NUMERIC(14,2) AS solde_restant
  FROM public.candidats c
  LEFT JOIN paiements_par_candidat pc ON pc.candidat_id = c.id
)
SELECT
  (SELECT COUNT(*)::INTEGER FROM public.candidats) AS candidats_inscrits,
  (SELECT COUNT(*)::INTEGER FROM public.moniteurs) AS moniteurs_enregistres,
  (SELECT COUNT(*)::INTEGER FROM public.vehicules WHERE statut = 'disponible') AS vehicules_disponibles,
  (SELECT COUNT(*)::INTEGER FROM public.seances_conduite WHERE statut = 'planifiee') AS seances_programmees,
  finances.cout_total AS cout_total_formation,
  finances.total_paye AS total_encaisse,
  finances.solde_restant AS solde_restant
FROM finances;

REVOKE ALL ON TABLE public.vue_tableau_de_bord_gerant FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.vue_tableau_de_bord_gerant TO service_role;

COMMIT;

-- ---------------------------------------------------------------------------
-- 9. Vérifications à effectuer après l'exécution.
-- ---------------------------------------------------------------------------
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'configuration_examens_blancs',
    'examens_blancs_programmes',
    'tentatives_examens_blancs',
    'vue_tableau_de_bord_gerant'
  )
ORDER BY table_name;

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'questions'
ORDER BY ordinal_position;

SELECT id, nombre_questions, duree_minutes, seuil_reussite
FROM public.configuration_examens_blancs;

SELECT
  has_table_privilege('service_role', 'public.configuration_examens_blancs', 'SELECT') AS lecture_configuration,
  has_table_privilege('service_role', 'public.examens_blancs_programmes', 'INSERT') AS creation_programmes,
  has_table_privilege('service_role', 'public.vue_tableau_de_bord_gerant', 'SELECT') AS lecture_tableau_de_bord,
  has_function_privilege('service_role', 'public.enregistrer_reponses_examen_blanc(uuid,uuid,uuid[])', 'EXECUTE') AS sauvegarde_reponses_examen,
  has_table_privilege('service_role', 'public.tentatives_examens_blancs', 'SELECT') AS lecture_tentatives,
  has_table_privilege('service_role', 'public.questions_tentatives_examens_blancs', 'SELECT') AS lecture_questions_tentative,
  has_table_privilege('service_role', 'public.reponses_examens_blancs', 'SELECT') AS lecture_reponses_examen;
