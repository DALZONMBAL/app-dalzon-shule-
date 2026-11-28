-- DALZON SHULE — réparation des tables utilisées par l'application
-- À exécuter une seule fois dans Supabase SQL Editor.
-- Ne supprime aucune donnée existante. Les colonnes et tables déjà présentes sont conservées.

-- Les formulaires actuels de l'application enregistrent ces champs dans students.
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS address text;

-- Ces deux tables sont utilisées directement par app.js.
-- IF NOT EXISTS préserve les tables et les données si elles existent déjà.
CREATE TABLE IF NOT EXISTS public.teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid,
  first_name text,
  last_name text NOT NULL,
  email text,
  phone text,
  subject_id uuid,
  user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid,
  name text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Complète les installations où ces colonnes manquent.
ALTER TABLE public.teachers
  ADD COLUMN IF NOT EXISTS school_id uuid,
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS last_name text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS subject_id uuid,
  ADD COLUMN IF NOT EXISTS user_id uuid,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS school_id uuid,
  ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.classes
  ADD COLUMN IF NOT EXISTS teacher_id uuid;

CREATE INDEX IF NOT EXISTS students_school_id_idx ON public.students(school_id);
CREATE INDEX IF NOT EXISTS teachers_school_id_idx ON public.teachers(school_id);
CREATE INDEX IF NOT EXISTS subjects_school_id_idx ON public.subjects(school_id);
CREATE INDEX IF NOT EXISTS classes_teacher_id_idx ON public.classes(teacher_id);

-- Sécurité : chaque compte authentifié ne peut accéder qu'aux données de son école.
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dalzon_repair_teachers_select ON public.teachers;
CREATE POLICY dalzon_repair_teachers_select
ON public.teachers FOR SELECT TO authenticated
USING (
  school_id IS NULL OR school_id::text = (
    SELECT p.school_id::text FROM public.profiles p
    WHERE p.id = auth.uid() LIMIT 1
  )
);

DROP POLICY IF EXISTS dalzon_repair_teachers_insert ON public.teachers;
CREATE POLICY dalzon_repair_teachers_insert
ON public.teachers FOR INSERT TO authenticated
WITH CHECK (
  lower(coalesce((SELECT p.role FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1), ''))
    IN ('admin','direction','secretariat')
  AND school_id::text = (
    SELECT p.school_id::text FROM public.profiles p
    WHERE p.id = auth.uid() LIMIT 1
  )
);

DROP POLICY IF EXISTS dalzon_repair_teachers_update ON public.teachers;
CREATE POLICY dalzon_repair_teachers_update
ON public.teachers FOR UPDATE TO authenticated
USING (
  lower(coalesce((SELECT p.role FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1), ''))
    IN ('admin','direction','secretariat')
  AND school_id::text = (
    SELECT p.school_id::text FROM public.profiles p
    WHERE p.id = auth.uid() LIMIT 1
  )
)
WITH CHECK (
  lower(coalesce((SELECT p.role FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1), ''))
    IN ('admin','direction','secretariat')
  AND school_id::text = (
    SELECT p.school_id::text FROM public.profiles p
    WHERE p.id = auth.uid() LIMIT 1
  )
);

DROP POLICY IF EXISTS dalzon_repair_teachers_delete ON public.teachers;
CREATE POLICY dalzon_repair_teachers_delete
ON public.teachers FOR DELETE TO authenticated
USING (
  lower(coalesce((SELECT p.role FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1), ''))
    IN ('admin','direction')
  AND school_id::text = (
    SELECT p.school_id::text FROM public.profiles p
    WHERE p.id = auth.uid() LIMIT 1
  )
);

DROP POLICY IF EXISTS dalzon_repair_subjects_select ON public.subjects;
CREATE POLICY dalzon_repair_subjects_select
ON public.subjects FOR SELECT TO authenticated
USING (
  school_id IS NULL OR school_id::text = (
    SELECT p.school_id::text FROM public.profiles p
    WHERE p.id = auth.uid() LIMIT 1
  )
);

DROP POLICY IF EXISTS dalzon_repair_subjects_insert ON public.subjects;
CREATE POLICY dalzon_repair_subjects_insert
ON public.subjects FOR INSERT TO authenticated
WITH CHECK (
  lower(coalesce((SELECT p.role FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1), ''))
    IN ('admin','direction','secretariat')
  AND school_id::text = (
    SELECT p.school_id::text FROM public.profiles p
    WHERE p.id = auth.uid() LIMIT 1
  )
);

DROP POLICY IF EXISTS dalzon_repair_subjects_update ON public.subjects;
CREATE POLICY dalzon_repair_subjects_update
ON public.subjects FOR UPDATE TO authenticated
USING (
  lower(coalesce((SELECT p.role FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1), ''))
    IN ('admin','direction','secretariat')
  AND school_id::text = (
    SELECT p.school_id::text FROM public.profiles p
    WHERE p.id = auth.uid() LIMIT 1
  )
)
WITH CHECK (
  lower(coalesce((SELECT p.role FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1), ''))
    IN ('admin','direction','secretariat')
  AND school_id::text = (
    SELECT p.school_id::text FROM public.profiles p
    WHERE p.id = auth.uid() LIMIT 1
  )
);

DROP POLICY IF EXISTS dalzon_repair_subjects_delete ON public.subjects;
CREATE POLICY dalzon_repair_subjects_delete
ON public.subjects FOR DELETE TO authenticated
USING (
  lower(coalesce((SELECT p.role FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1), ''))
    IN ('admin','direction')
  AND school_id::text = (
    SELECT p.school_id::text FROM public.profiles p
    WHERE p.id = auth.uid() LIMIT 1
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teachers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subjects TO authenticated;

NOTIFY pgrst, 'reload schema';
