-- ============================================================================
-- AUTODESK — PHASE 5 : EXAMENS BLANCS ET INDICATEURS DU TABLEAU DE BORD
-- À exécuter une seule fois dans Supabase > SQL Editor.
-- Script non destructif : aucune table métier existante n'est supprimée.
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 0. Vérifier que les tables de la banque et des examens existent.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_table TEXT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'categories_questions',
    'questions',
    'options_reponse',
    'reponses_correctes_questions',
    'tentatives_examens_blancs',
    'questions_tentatives_examens_blancs',
    'reponses_examens_blancs'
  ] LOOP
    IF to_regclass('public.' || v_table) IS NULL THEN
      RAISE EXCEPTION 'Table requise absente : public.%. Exécute d''abord les scripts SQL précédents du module pédagogique.', v_table;
    END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'questions'
      AND column_name = 'illustration_path'
  ) THEN
    RAISE EXCEPTION 'La colonne questions.illustration_path est absente. Vérifie la migration de la banque de questions.';
  END IF;
END $$;

-- Une seule tentative peut rester ouverte par candidat. Cette contrainte
-- protège également contre deux clics simultanés sur « Commencer ».
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.tentatives_examens_blancs
    WHERE statut = 'en_cours'
    GROUP BY candidat_id
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Plusieurs examens en cours existent pour un même candidat. Clôture les doublons avant de relancer la migration Phase 5.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_tentatives_un_examen_actif_par_candidat
  ON public.tentatives_examens_blancs (candidat_id)
  WHERE statut = 'en_cours';

-- La colonne du créateur n'était pas présente dans toutes les premières
-- variantes du schéma QCM. Elle reste facultative pour préserver les données.
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS cree_par UUID;

DO $$
BEGIN
  IF to_regclass('public.profils') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.questions'::regclass
      AND conname = 'fk_questions_cree_par_auto_desk'
  ) THEN
    ALTER TABLE public.questions
      ADD CONSTRAINT fk_questions_cree_par_auto_desk
      FOREIGN KEY (cree_par) REFERENCES public.profils(id) ON DELETE SET NULL;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 1. Paramètres configurables des examens blancs.
-- Valeurs initiales provisoires : le Gérant peut les adapter au programme
-- réellement appliqué par l'auto-école. Ce ne sont pas des seuils officiels.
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

-- ---------------------------------------------------------------------------
-- 2. Conserver les paramètres de réussite et la catégorie de chaque question
-- au moment où un examen est généré. Cela protège l'historique si la
-- configuration ou le classement des questions change plus tard.
-- ---------------------------------------------------------------------------
ALTER TABLE public.tentatives_examens_blancs
  ADD COLUMN IF NOT EXISTS seuil_reussite NUMERIC(5,2) NOT NULL DEFAULT 80;

ALTER TABLE public.questions_tentatives_examens_blancs
  ADD COLUMN IF NOT EXISTS categorie_id UUID;

UPDATE public.questions_tentatives_examens_blancs qt
SET categorie_id = q.categorie_id
FROM public.questions q
WHERE qt.question_id = q.id
  AND qt.categorie_id IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.questions_tentatives_examens_blancs'::regclass
      AND conname = 'fk_questions_tentatives_categorie'
  ) THEN
    ALTER TABLE public.questions_tentatives_examens_blancs
      ADD CONSTRAINT fk_questions_tentatives_categorie
      FOREIGN KEY (categorie_id)
      REFERENCES public.categories_questions(id)
      ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_questions_tentatives_categorie
  ON public.questions_tentatives_examens_blancs (tentative_id, categorie_id);

-- ---------------------------------------------------------------------------
-- 3. Catégories initiales prévues dans le cahier des charges.
-- ON CONFLICT préserve les catégories et descriptions déjà personnalisées.
-- ---------------------------------------------------------------------------
INSERT INTO public.categories_questions (nom, slug, description, actif)
VALUES
  ('Signalisation routière', 'signalisation-routiere', 'Panneaux, marquages au sol et signaux lumineux.', TRUE),
  ('Priorités et intersections', 'priorites-intersections', 'Règles de priorité, carrefours et intersections.', TRUE),
  ('Règles de circulation', 'regles-circulation', 'Voies, dépassements, vitesse et règles générales de circulation.', TRUE),
  ('Sécurité routière', 'securite-routiere', 'Prévention des risques, équipements et conduite en sécurité.', TRUE),
  ('Stationnement et arrêt', 'stationnement-arret', 'Règles d'arrêt, de stationnement et interdictions.', TRUE),
  ('Comportement du conducteur', 'comportement-conducteur', 'Attitudes, responsabilités et comportement au volant.', TRUE)
ON CONFLICT (slug) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 4. Empêcher la publication d'une question incomplète.
-- Une question publiée doit avoir au moins deux propositions et une bonne
-- réponse. Le code applicatif désactive d'abord une question avant d'en
-- remplacer les propositions, puis la publie une fois la sauvegarde terminée.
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
-- 5. Enregistrement atomique des choix d'une question pendant un examen.
-- La fonction est appelée uniquement par le serveur avec service_role.
-- Elle valide la date limite, l'appartenance de la question à l'examen et
-- l'appartenance de chaque option à la question avant de remplacer les choix.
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
-- 6. Vue de synthèse pour le tableau de bord du Gérant.
-- Les cinq indicateurs demandés sont calculés directement par PostgreSQL.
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
-- 7. Vérifications après exécution.
-- La première requête doit retourner une ligne de configuration.
-- La deuxième doit afficher TRUE pour l'accès service_role.
-- ---------------------------------------------------------------------------
SELECT id, nombre_questions, duree_minutes, seuil_reussite, updated_at
FROM public.configuration_examens_blancs;

SELECT
  has_table_privilege('service_role', 'public.configuration_examens_blancs', 'SELECT') AS lecture_configuration,
  has_table_privilege('service_role', 'public.configuration_examens_blancs', 'UPDATE') AS modification_configuration,
  has_table_privilege('service_role', 'public.vue_tableau_de_bord_gerant', 'SELECT') AS lecture_tableau_de_bord,
  has_function_privilege('service_role', 'public.enregistrer_reponses_examen_blanc(uuid,uuid,uuid[])', 'EXECUTE') AS sauvegarde_reponses_examen;
