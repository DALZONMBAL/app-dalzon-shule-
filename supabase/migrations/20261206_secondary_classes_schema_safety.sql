-- DALZON SHULE — sécurisation du schéma des classes secondaires
-- Migration additive et idempotente : aucune classe, note, inscription ou donnée
-- d'établissement n'est supprimée ni recréée.
--
-- À exécuter après les migrations initiales de DALZON SHULE dans Supabase.

ALTER TABLE public.classes
  ADD COLUMN IF NOT EXISTS education_level text,
  ADD COLUMN IF NOT EXISTS grade_level text,
  ADD COLUMN IF NOT EXISTS section text,
  ADD COLUMN IF NOT EXISTS option_name text,
  ADD COLUMN IF NOT EXISTS curriculum_version text;

-- La version est définie par défaut pour les nouvelles classes.
ALTER TABLE public.classes
  ALTER COLUMN curriculum_version SET DEFAULT 'RDC-2026-2027';

-- Ne renseigner que les versions absentes : ne pas écraser une version
-- déjà choisie pour une classe existante.
UPDATE public.classes
SET curriculum_version = 'RDC-2026-2027'
WHERE curriculum_version IS NULL
   OR btrim(curriculum_version) = '';

-- Index de recherche du programme par établissement et niveau.
CREATE INDEX IF NOT EXISTS classes_curriculum_lookup_idx
ON public.classes (
  school_id,
  education_level,
  grade_level,
  section,
  option_name,
  curriculum_version
);

-- La colonne de contrôle des maxima doit exister sur le catalogue.
-- Les maxima restent non confirmés tant qu'une source officielle ne les valide.
ALTER TABLE IF EXISTS public.national_program_subjects
  ADD COLUMN IF NOT EXISTS maxima_verified boolean NOT NULL DEFAULT false;

-- Signaler à PostgREST que le schéma a changé.
NOTIFY pgrst, 'reload schema';
