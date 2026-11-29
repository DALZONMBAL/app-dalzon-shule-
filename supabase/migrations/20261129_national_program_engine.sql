-- DALZON SHULE — référentiel national et matières automatiques
-- Migration additive. Les programmes ne sont pas préremplis avec des listes non vérifiées :
-- les entrées doivent provenir des documents officiels du MINEDU-NC.
 
ALTER TABLE public.classes
  ADD COLUMN IF NOT EXISTS education_level text,
  ADD COLUMN IF NOT EXISTS grade_level text,
  ADD COLUMN IF NOT EXISTS section text,
  ADD COLUMN IF NOT EXISTS option_name text,
  ADD COLUMN IF NOT EXISTS curriculum_version text DEFAULT 'RDC-2026';

CREATE TABLE IF NOT EXISTS public.national_program_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  education_level text NOT NULL,
  grade_level text NOT NULL,
  section text NOT NULL DEFAULT '',
  option_name text NOT NULL DEFAULT '',
  subject_name text NOT NULL,
  domain_name text NOT NULL DEFAULT 'BRANCHES',
  subdomain_name text NOT NULL DEFAULT '',
  display_order integer NOT NULL DEFAULT 0,
  max_work_s1 numeric(8,2) NOT NULL DEFAULT 30,
  max_exam_s1 numeric(8,2) NOT NULL DEFAULT 60,
  max_work_s2 numeric(8,2) NOT NULL DEFAULT 30,
  max_exam_s2 numeric(8,2) NOT NULL DEFAULT 60,
  curriculum_version text NOT NULL DEFAULT 'RDC-2026',
  source_title text,
  source_url text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP INDEX IF EXISTS public.national_program_subjects_unique_idx;
CREATE UNIQUE INDEX national_program_subjects_unique_idx
ON public.national_program_subjects (
  education_level, grade_level, section, option_name,
  subject_name, curriculum_version
);

CREATE INDEX IF NOT EXISTS national_program_subjects_lookup_idx
ON public.national_program_subjects (
  education_level, grade_level, section, option_name, active
);

ALTER TABLE public.national_program_subjects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dalzon_national_program_read ON public.national_program_subjects;
CREATE POLICY dalzon_national_program_read
ON public.national_program_subjects
FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS dalzon_national_program_manage ON public.national_program_subjects;
CREATE POLICY dalzon_national_program_manage
ON public.national_program_subjects
FOR ALL TO authenticated
USING (public.dalzon_my_role() IN ('admin','direction','secretariat'))
WITH CHECK (public.dalzon_my_role() IN ('admin','direction','secretariat'));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.national_program_subjects TO authenticated;

-- Attribution explicite des matières aux enseignants, par classe.
CREATE TABLE IF NOT EXISTS public.teacher_class_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, class_id, subject_id, teacher_id)
);

CREATE INDEX IF NOT EXISTS teacher_class_subjects_teacher_idx
ON public.teacher_class_subjects (school_id, teacher_id, class_id);

ALTER TABLE public.teacher_class_subjects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dalzon_teacher_class_subjects_select ON public.teacher_class_subjects;
CREATE POLICY dalzon_teacher_class_subjects_select
ON public.teacher_class_subjects
FOR SELECT TO authenticated
USING (
  school_id::text = public.dalzon_my_school_id()
  AND (
    public.dalzon_my_role() IN ('admin','direction','secretariat')
    OR EXISTS (
      SELECT 1 FROM public.teachers t
      WHERE t.id = teacher_class_subjects.teacher_id
        AND t.user_id = auth.uid()
    )
  )
);

DROP POLICY IF EXISTS dalzon_teacher_class_subjects_manage ON public.teacher_class_subjects;
CREATE POLICY dalzon_teacher_class_subjects_manage
ON public.teacher_class_subjects
FOR ALL TO authenticated
USING (
  school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','secretariat')
)
WITH CHECK (
  school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','secretariat')
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_class_subjects TO authenticated;

-- Après import d'un nouveau lot de matières, synchroniser les classes existantes.
CREATE OR REPLACE FUNCTION public.dalzon_refresh_school_programs()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
DECLARE
  class_row record;
  refreshed integer := 0;
BEGIN
  IF public.dalzon_my_role() NOT IN ('admin','direction','secretariat') THEN
    RAISE EXCEPTION 'Accès non autorisé au référentiel scolaire';
  END IF;

  FOR class_row IN
    SELECT id FROM public.classes
    WHERE school_id::text = public.dalzon_my_school_id()
      AND education_level IS NOT NULL
      AND grade_level IS NOT NULL
  LOOP
    PERFORM public.dalzon_apply_program_to_class(class_row.id);
    refreshed := refreshed + 1;
  END LOOP;

  RETURN refreshed;
END;
$body$;

GRANT EXECUTE ON FUNCTION public.dalzon_refresh_school_programs() TO authenticated;


CREATE OR REPLACE FUNCTION public.dalzon_apply_program_to_class(p_class_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
DECLARE
  class_row record;
  program_row record;
  subject_uuid uuid;
  class_school uuid;
  class_label text;
BEGIN
  SELECT * INTO class_row FROM public.classes WHERE id = p_class_id;
  IF NOT FOUND THEN RETURN; END IF;
  class_school := class_row.school_id;
  class_label := COALESCE(to_jsonb(class_row)->>'name', to_jsonb(class_row)->>'class_name', 'Classe');

  IF class_row.education_level IS NULL OR class_row.grade_level IS NULL OR class_school IS NULL THEN
    RETURN;
  END IF;

  FOR program_row IN
    SELECT * FROM public.national_program_subjects p
    WHERE p.active = true
      AND lower(trim(p.education_level)) = lower(trim(class_row.education_level))
      AND lower(trim(p.grade_level)) = lower(trim(class_row.grade_level))
      AND lower(trim(COALESCE(p.section, ''))) = lower(trim(COALESCE(class_row.section, '')))
      AND lower(trim(COALESCE(p.option_name, ''))) = lower(trim(COALESCE(class_row.option_name, '')))
      AND COALESCE(p.curriculum_version, 'RDC-2026') = COALESCE(class_row.curriculum_version, 'RDC-2026')
    ORDER BY p.display_order, p.subject_name
  LOOP
    SELECT s.id INTO subject_uuid
    FROM public.subjects s
    WHERE s.school_id = class_school
      AND lower(trim(COALESCE(to_jsonb(s)->>'name', to_jsonb(s)->>'title', ''))) = lower(trim(program_row.subject_name))
    LIMIT 1;

    IF subject_uuid IS NULL THEN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'subjects' AND column_name = 'name'
      ) THEN
        EXECUTE
          'INSERT INTO public.subjects (school_id, name, description) VALUES ($1,$2,$3) RETURNING id'
          INTO subject_uuid
          USING class_school, program_row.subject_name,
            'Programme national RDC — ' || class_label || ' — ' || program_row.curriculum_version;
      ELSE
        EXECUTE
          'INSERT INTO public.subjects (school_id, title, description) VALUES ($1,$2,$3) RETURNING id'
          INTO subject_uuid
          USING class_school, program_row.subject_name,
            'Programme national RDC — ' || class_label || ' — ' || program_row.curriculum_version;
      END IF;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.bulletin_class_subjects b
      WHERE b.school_id = class_school AND b.class_id = class_row.id
        AND lower(trim(b.subject_name)) = lower(trim(program_row.subject_name))
    ) THEN
      INSERT INTO public.bulletin_class_subjects (
        school_id, class_id, subject_id, subject_name, domain_name, subdomain_name,
        display_order, max_work_s1, max_exam_s1, max_work_s2, max_exam_s2
      ) VALUES (
        class_school, class_row.id, subject_uuid, program_row.subject_name,
        program_row.domain_name, program_row.subdomain_name, program_row.display_order,
        program_row.max_work_s1, program_row.max_exam_s1,
        program_row.max_work_s2, program_row.max_exam_s2
      );
    END IF;
    subject_uuid := NULL;
  END LOOP;
END;
$body$;

CREATE OR REPLACE FUNCTION public.dalzon_sync_class_program_subjects()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
BEGIN
  PERFORM public.dalzon_apply_program_to_class(NEW.id);
  RETURN NEW;
END;
$body$;

DROP TRIGGER IF EXISTS dalzon_sync_class_program_subjects_trigger ON public.classes;
CREATE TRIGGER dalzon_sync_class_program_subjects_trigger
AFTER INSERT OR UPDATE OF education_level, grade_level, section, option_name, curriculum_version
ON public.classes
FOR EACH ROW
EXECUTE FUNCTION public.dalzon_sync_class_program_subjects();

-- Rattrape aussi les classes déjà créées après le chargement du référentiel.
DO $body$
DECLARE c record;
BEGIN
  FOR c IN SELECT id FROM public.classes
    WHERE education_level IS NOT NULL AND grade_level IS NOT NULL
  LOOP
    PERFORM public.dalzon_apply_program_to_class(c.id);
  END LOOP;
END $body$;

-- Lecture des résultats : administration complète, enseignant limité à ses attributions.
DROP POLICY IF EXISTS dalzon_grades_academic_select ON public.grades;
CREATE POLICY dalzon_grades_academic_select
ON public.grades
FOR SELECT TO authenticated
USING (
  school_id::text = public.dalzon_my_school_id()
  AND (
    public.dalzon_my_role() IN ('admin','direction','secretariat')
    OR (
      public.dalzon_my_role() = 'teacher'
      AND EXISTS (
        SELECT 1
        FROM public.students st
        JOIN public.teacher_class_subjects tcs
          ON tcs.class_id = st.class_id
         AND tcs.subject_id = grades.subject_id
         AND tcs.school_id = grades.school_id
        JOIN public.teachers te
          ON te.id = tcs.teacher_id
        WHERE st.id = grades.student_id
          AND te.user_id = auth.uid()
      )
    )
  )
);

-- Les enseignants peuvent saisir et corriger directement les notes des matières qui leur sont attribuées.
-- L'administration de l'établissement peut saisir et corriger toutes les notes.
DROP POLICY IF EXISTS dalzon_grades_academic_insert ON public.grades;
CREATE POLICY dalzon_grades_academic_insert
ON public.grades
FOR INSERT TO authenticated
WITH CHECK (
  school_id::text = public.dalzon_my_school_id()
  AND (
    public.dalzon_my_role() IN ('admin','direction','secretariat')
    OR (
      public.dalzon_my_role() = 'teacher'
      AND EXISTS (
        SELECT 1
        FROM public.students st
        JOIN public.teacher_class_subjects tcs
          ON tcs.class_id = st.class_id
         AND tcs.subject_id = grades.subject_id
         AND tcs.school_id = grades.school_id
        JOIN public.teachers te
          ON te.id = tcs.teacher_id
        WHERE st.id = grades.student_id
          AND te.user_id = auth.uid()
      )
    )
  )
);

DROP POLICY IF EXISTS dalzon_grades_academic_update ON public.grades;
CREATE POLICY dalzon_grades_academic_update
ON public.grades
FOR UPDATE TO authenticated
USING (
  school_id::text = public.dalzon_my_school_id()
  AND (
    public.dalzon_my_role() IN ('admin','direction','secretariat')
    OR (
      public.dalzon_my_role() = 'teacher'
      AND EXISTS (
        SELECT 1
        FROM public.students st
        JOIN public.teacher_class_subjects tcs
          ON tcs.class_id = st.class_id
         AND tcs.subject_id = grades.subject_id
         AND tcs.school_id = grades.school_id
        JOIN public.teachers te
          ON te.id = tcs.teacher_id
        WHERE st.id = grades.student_id
          AND te.user_id = auth.uid()
      )
    )
  )
)
WITH CHECK (
  school_id::text = public.dalzon_my_school_id()
  AND (
    public.dalzon_my_role() IN ('admin','direction','secretariat')
    OR (
      public.dalzon_my_role() = 'teacher'
      AND EXISTS (
        SELECT 1
        FROM public.students st
        JOIN public.teacher_class_subjects tcs
          ON tcs.class_id = st.class_id
         AND tcs.subject_id = grades.subject_id
         AND tcs.school_id = grades.school_id
        JOIN public.teachers te
          ON te.id = tcs.teacher_id
        WHERE st.id = grades.student_id
          AND te.user_id = auth.uid()
      )
    )
  )
);

GRANT SELECT, INSERT, UPDATE ON public.grades TO authenticated;
NOTIFY pgrst, 'reload schema';
