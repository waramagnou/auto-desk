-- ============================================================================
-- AUTODESK — PHASE 7
-- 1) Examens blancs collectifs avec un code partagé et une tentative par élève.
-- 2) Conservation des anciens programmes individuels de la Phase 6.
-- 3) Droits SQL nécessaires au serveur Next.js (service_role).
--
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor, après la Phase 6 et
-- après le correctif SQL 42501 déjà appliqué.
-- Cette migration ne supprime aucune tentative ni aucun résultat existant.
-- ============================================================================

BEGIN;

-- Les anciens programmes restent nominatifs (candidat_id renseigné).
-- Les nouveaux programmes collectifs ont candidat_id = NULL et leurs membres
-- sont enregistrés dans examens_blancs_participants.
ALTER TABLE public.examens_blancs_programmes
  ALTER COLUMN candidat_id DROP NOT NULL;

CREATE TABLE IF NOT EXISTS public.examens_blancs_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  programme_id UUID NOT NULL,
  candidat_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_examens_participants_programme
    FOREIGN KEY (programme_id)
    REFERENCES public.examens_blancs_programmes(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_examens_participants_candidat
    FOREIGN KEY (candidat_id)
    REFERENCES public.candidats(id)
    ON DELETE CASCADE,
  CONSTRAINT uq_examens_participant UNIQUE (programme_id, candidat_id)
);

CREATE INDEX IF NOT EXISTS idx_examens_participants_candidat
  ON public.examens_blancs_participants (candidat_id, programme_id);

CREATE INDEX IF NOT EXISTS idx_examens_participants_programme
  ON public.examens_blancs_participants (programme_id, candidat_id);

ALTER TABLE public.examens_blancs_participants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.examens_blancs_participants FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.examens_blancs_participants TO service_role;

-- Figer la liste des questions d'un examen collectif : tous les participants
-- passent le même sujet, même si l'ordre des questions est mélangé par candidat.
CREATE TABLE IF NOT EXISTS public.questions_programmes_examens_blancs (
  programme_id UUID NOT NULL,
  question_id UUID NOT NULL,
  position INTEGER NOT NULL CHECK (position >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT pk_questions_programmes_examens_blancs
    PRIMARY KEY (programme_id, question_id),
  CONSTRAINT uq_questions_programme_position
    UNIQUE (programme_id, position),
  CONSTRAINT fk_questions_programme_programme
    FOREIGN KEY (programme_id)
    REFERENCES public.examens_blancs_programmes(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_questions_programme_question
    FOREIGN KEY (question_id)
    REFERENCES public.questions(id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_questions_programmes_examens_programme
  ON public.questions_programmes_examens_blancs (programme_id, position);

ALTER TABLE public.questions_programmes_examens_blancs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.questions_programmes_examens_blancs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.questions_programmes_examens_blancs TO service_role;

-- Convertir les anciens programmes individuels en une ligne de participation.
-- Le programme garde également son candidat_id pour compatibilité historique.
INSERT INTO public.examens_blancs_participants (programme_id, candidat_id)
SELECT p.id, p.candidat_id
FROM public.examens_blancs_programmes p
WHERE p.candidat_id IS NOT NULL
ON CONFLICT (programme_id, candidat_id) DO NOTHING;

-- Pour les programmes individuels déjà composés en Phase 6, reprendre le
-- même sujet depuis les questions affectées à leur tentative historique.
INSERT INTO public.questions_programmes_examens_blancs
  (programme_id, question_id, position)
SELECT
  t.programme_id,
  qt.question_id,
  MIN(qt.position)::INTEGER
FROM public.tentatives_examens_blancs t
JOIN public.questions_tentatives_examens_blancs qt
  ON qt.tentative_id = t.id
WHERE t.programme_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.questions_programmes_examens_blancs qp
    WHERE qp.programme_id = t.programme_id
  )
GROUP BY t.programme_id, qt.question_id
ON CONFLICT (programme_id, question_id) DO NOTHING;

-- Avant la Phase 7, un index imposait une seule tentative au niveau du
-- programme entier. Il est remplacé par un index unique par programme ET
-- candidat afin que les participants puissent chacun composer une fois.
DROP INDEX IF EXISTS public.uq_tentative_un_programme;
CREATE UNIQUE INDEX IF NOT EXISTS uq_tentative_par_programme_et_candidat
  ON public.tentatives_examens_blancs (programme_id, candidat_id)
  WHERE programme_id IS NOT NULL;

-- Autorisations du client administratif utilisé par Next.js.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.examens_blancs_programmes TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.examens_blancs_participants TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.questions_programmes_examens_blancs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE
    public.tentatives_examens_blancs,
    public.questions_tentatives_examens_blancs,
    public.reponses_examens_blancs
  TO service_role;

COMMIT;

-- ============================================================================
-- VÉRIFICATIONS : toutes les colonnes doivent afficher TRUE.
-- ============================================================================
SELECT
  has_table_privilege('service_role', 'public.examens_blancs_programmes', 'SELECT') AS lecture_programmes,
  has_table_privilege('service_role', 'public.examens_blancs_programmes', 'INSERT') AS creation_programmes,
  has_table_privilege('service_role', 'public.examens_blancs_participants', 'SELECT') AS lecture_participants,
  has_table_privilege('service_role', 'public.examens_blancs_participants', 'INSERT') AS creation_participants,
  has_table_privilege('service_role', 'public.questions_programmes_examens_blancs', 'SELECT') AS lecture_questions_programme,
  has_table_privilege('service_role', 'public.questions_programmes_examens_blancs', 'INSERT') AS creation_questions_programme,
  has_table_privilege('service_role', 'public.tentatives_examens_blancs', 'SELECT') AS lecture_tentatives,
  has_table_privilege('service_role', 'public.tentatives_examens_blancs', 'INSERT') AS creation_tentatives,
  has_table_privilege('service_role', 'public.tentatives_examens_blancs', 'UPDATE') AS modification_tentatives;

SELECT
  COUNT(*) FILTER (WHERE candidat_id IS NOT NULL) AS anciens_programmes_individuels,
  COUNT(*) FILTER (WHERE candidat_id IS NULL) AS nouveaux_programmes_collectifs,
  (SELECT COUNT(*) FROM public.examens_blancs_participants) AS nombre_de_participations
FROM public.examens_blancs_programmes;
