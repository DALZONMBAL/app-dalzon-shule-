-- DALZON SHULE — données dynamiques des bulletins
-- À exécuter une seule fois dans Supabase SQL Editor.
-- Migration additive : aucune donnée scolaire existante n'est supprimée.

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS birth_date date,
  ADD COLUMN IF NOT EXISTS birth_place text,
  ADD COLUMN IF NOT EXISTS gender text,
  ADD COLUMN IF NOT EXISTS permanent_number text;

ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS province_educationnelle text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS commune text,
  ADD COLUMN IF NOT EXISTS school_code text,
  ADD COLUMN IF NOT EXISTS headmaster_name text,
  ADD COLUMN IF NOT EXISTS seal_url text,
  ADD COLUMN IF NOT EXISTS flag_url text,
  ADD COLUMN IF NOT EXISTS current_academic_year text;

ALTER TABLE public.grades
  ADD COLUMN IF NOT EXISTS period_number smallint,
  ADD COLUMN IF NOT EXISTS evaluation_type text NOT NULL DEFAULT 'journal',
  ADD COLUMN IF NOT EXISTS max_score numeric(8,2) NOT NULL DEFAULT 20,
  ADD COLUMN IF NOT EXISTS academic_year text;

CREATE TABLE IF NOT EXISTS public.bulletin_class_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  subject_id uuid NULL REFERENCES public.subjects(id) ON DELETE SET NULL,
  subject_name text NOT NULL,
  domain_name text NOT NULL DEFAULT 'DOMAINE DES SCIENCES',
  subdomain_name text NOT NULL DEFAULT '',
  display_order integer NOT NULL DEFAULT 0,
  max_work_s1 numeric(8,2) NOT NULL DEFAULT 30,
  max_exam_s1 numeric(8,2) NOT NULL DEFAULT 60,
  max_work_s2 numeric(8,2) NOT NULL DEFAULT 30,
  max_exam_s2 numeric(8,2) NOT NULL DEFAULT 60,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS bulletin_class_subjects_school_class_idx
  ON public.bulletin_class_subjects(school_id,class_id,display_order);

CREATE TABLE IF NOT EXISTS public.bulletin_school_settings (
  school_id uuid PRIMARY KEY,
  current_academic_year text NOT NULL,
  ministry_title text NOT NULL DEFAULT 'REPUBLIQUE DEMOCRATIQUE DU CONGO',
  ministry_line_1 text NOT NULL DEFAULT 'MINISTERE DE L’EDUCATION NATIONALE',
  ministry_line_2 text NOT NULL DEFAULT 'ET NOUVELLE CITOYENNETE',
  province_educationnelle text,
  city text,
  commune text,
  school_code text,
  seal_url text,
  ministry_emblem_url text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bulletin_school_settings
  ADD COLUMN IF NOT EXISTS province_educationnelle text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS commune text,
  ADD COLUMN IF NOT EXISTS school_code text,
  ADD COLUMN IF NOT EXISTS seal_url text;

ALTER TABLE public.bulletin_class_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bulletin_school_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dalzon_bulletin_subjects_select ON public.bulletin_class_subjects;
CREATE POLICY dalzon_bulletin_subjects_select ON public.bulletin_class_subjects
FOR SELECT TO authenticated
USING (school_id::text = public.dalzon_my_school_id());

DROP POLICY IF EXISTS dalzon_bulletin_subjects_manage ON public.bulletin_class_subjects;
CREATE POLICY dalzon_bulletin_subjects_manage ON public.bulletin_class_subjects
FOR ALL TO authenticated
USING (
  public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND school_id::text = public.dalzon_my_school_id()
)
WITH CHECK (
  public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND school_id::text = public.dalzon_my_school_id()
);

DROP POLICY IF EXISTS dalzon_bulletin_settings_select ON public.bulletin_school_settings;
CREATE POLICY dalzon_bulletin_settings_select ON public.bulletin_school_settings
FOR SELECT TO authenticated
USING (school_id::text = public.dalzon_my_school_id());

DROP POLICY IF EXISTS dalzon_bulletin_settings_manage ON public.bulletin_school_settings;
CREATE POLICY dalzon_bulletin_settings_manage ON public.bulletin_school_settings
FOR ALL TO authenticated
USING (
  public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND school_id::text = public.dalzon_my_school_id()
)
WITH CHECK (
  public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND school_id::text = public.dalzon_my_school_id()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.bulletin_class_subjects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bulletin_school_settings TO authenticated;

NOTIFY pgrst, 'reload schema';


CREATE TABLE IF NOT EXISTS public.bulletin_student_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year text NOT NULL,
  application text,
  conduct text,
  decision text,
  repechage_note text,
  council_comment text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(student_id, academic_year)
);

ALTER TABLE public.bulletin_student_assessments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS dalzon_bulletin_assessments_select ON public.bulletin_student_assessments;
CREATE POLICY dalzon_bulletin_assessments_select ON public.bulletin_student_assessments
FOR SELECT TO authenticated
USING (school_id::text = public.dalzon_my_school_id());

DROP POLICY IF EXISTS dalzon_bulletin_assessments_manage ON public.bulletin_student_assessments;
CREATE POLICY dalzon_bulletin_assessments_manage ON public.bulletin_student_assessments
FOR ALL TO authenticated
USING (
  public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND school_id::text = public.dalzon_my_school_id()
)
WITH CHECK (
  public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND school_id::text = public.dalzon_my_school_id()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.bulletin_student_assessments TO authenticated;
NOTIFY pgrst, 'reload schema';
