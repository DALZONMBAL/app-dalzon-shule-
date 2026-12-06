-- DALZON SHULE — relations référentielles des comptes et données scolaires
-- Migration additive : ne supprime aucune ligne et ne remplace aucune table.
-- Elle s'arrête avec un message précis si des données orphelines empêchent
-- de créer une clé étrangère. Corriger ces lignes avant de relancer.

DO $$
DECLARE
  r record;
  source_exists boolean;
  target_exists boolean;
  orphan_exists boolean;
  constraint_exists boolean;
  source_type text;
  target_type text;
  check_sql text;
  add_sql text;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('profiles',  'school_id',       'public', 'schools',   'id', 'RESTRICT'),
      ('students',  'school_id',       'public', 'schools',   'id', 'RESTRICT'),
      ('students',  'class_id',        'public', 'classes',   'id', 'SET NULL'),
      ('students',  'user_id',         'auth',   'users',     'id', 'SET NULL'),
      ('students',  'parent_user_id',  'auth',   'users',     'id', 'SET NULL'),
      ('teachers',  'school_id',       'public', 'schools',   'id', 'RESTRICT'),
      ('teachers',  'subject_id',      'public', 'subjects',  'id', 'SET NULL'),
      ('teachers',  'user_id',         'auth',   'users',     'id', 'SET NULL'),
      ('classes',   'school_id',       'public', 'schools',   'id', 'RESTRICT'),
      ('classes',   'teacher_id',      'public', 'teachers',  'id', 'SET NULL'),
      ('grades',    'school_id',       'public', 'schools',   'id', 'RESTRICT'),
      ('grades',    'student_id',      'public', 'students',  'id', 'RESTRICT'),
      ('attendance','school_id',       'public', 'schools',   'id', 'RESTRICT'),
      ('attendance','student_id',      'public', 'students',  'id', 'RESTRICT'),
      ('payments',  'school_id',       'public', 'schools',   'id', 'RESTRICT'),
      ('payments',  'student_id',      'public', 'students',  'id', 'RESTRICT')
    ) AS x(src_table, src_col, target_schema, target_table, target_col, delete_rule)
  LOOP
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema='public' AND table_name=r.src_table AND column_name=r.src_col
    ) INTO source_exists;

    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema=r.target_schema AND table_name=r.target_table AND column_name=r.target_col
    ) INTO target_exists;

    -- Certaines installations anciennes ne possèdent pas encore toutes les tables/colonnes.
    IF NOT source_exists OR NOT target_exists THEN
      RAISE NOTICE 'Relation ignorée (table/colonne absente) : %.% -> %.%.%',
        r.src_table, r.src_col, r.target_schema, r.target_table, r.target_col;
      CONTINUE;
    END IF;

    SELECT format_type(a.atttypid, a.atttypmod)
      INTO source_type
    FROM pg_attribute a
    JOIN pg_class c ON c.oid=a.attrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname=r.src_table
      AND a.attname=r.src_col AND a.attnum > 0 AND NOT a.attisdropped;

    SELECT format_type(a.atttypid, a.atttypmod)
      INTO target_type
    FROM pg_attribute a
    JOIN pg_class c ON c.oid=a.attrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname=r.target_schema AND c.relname=r.target_table
      AND a.attname=r.target_col AND a.attnum > 0 AND NOT a.attisdropped;

    IF source_type <> target_type THEN
      RAISE EXCEPTION 'Types incompatibles pour %.% (%): %.% (%)',
        r.src_table, r.src_col, source_type,
        r.target_table, target_type;
    END IF;

    SELECT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'fk_dalzon_' || r.src_table || '_' || r.src_col
        AND conrelid = to_regclass('public.' || quote_ident(r.src_table))
    ) INTO constraint_exists;

    IF constraint_exists THEN
      CONTINUE;
    END IF;

    check_sql := format(
      'SELECT EXISTS (SELECT 1 FROM public.%I s LEFT JOIN %I.%I t ON t.%I = s.%I WHERE s.%I IS NOT NULL AND t.%I IS NULL)',
      r.src_table, r.target_schema, r.target_table,
      r.target_col, r.src_col, r.src_col, r.target_col
    );
    EXECUTE check_sql INTO orphan_exists;

    IF orphan_exists THEN
      RAISE EXCEPTION
        'Relation non créée : public.%.% contient des identifiants absents de %.%.%. Corrigez les lignes orphelines puis relancez cette migration.',
        r.src_table, r.src_col, r.target_schema, r.target_table, r.target_col;
    END IF;

    add_sql := format(
      'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %I.%I(%I) ON DELETE %s',
      r.src_table,
      'fk_dalzon_' || r.src_table || '_' || r.src_col,
      r.src_col, r.target_schema, r.target_table, r.target_col,
      r.delete_rule
    );
    EXECUTE add_sql;
    RAISE NOTICE 'Relation créée : public.%.% -> %.%.%',
      r.src_table, r.src_col, r.target_schema, r.target_table, r.target_col;
  END LOOP;
END $$;

-- Index pour accélérer les jointures et les contrôles d'accès par relation.
CREATE INDEX IF NOT EXISTS idx_dalzon_profiles_school_id ON public.profiles(school_id);
CREATE INDEX IF NOT EXISTS idx_dalzon_students_school_id ON public.students(school_id);
CREATE INDEX IF NOT EXISTS idx_dalzon_students_class_id ON public.students(class_id);
CREATE INDEX IF NOT EXISTS idx_dalzon_students_user_id ON public.students(user_id);
CREATE INDEX IF NOT EXISTS idx_dalzon_students_parent_user_id ON public.students(parent_user_id);
CREATE INDEX IF NOT EXISTS idx_dalzon_teachers_school_id ON public.teachers(school_id);
CREATE INDEX IF NOT EXISTS idx_dalzon_teachers_user_id ON public.teachers(user_id);
CREATE INDEX IF NOT EXISTS idx_dalzon_classes_school_id ON public.classes(school_id);
CREATE INDEX IF NOT EXISTS idx_dalzon_classes_teacher_id ON public.classes(teacher_id);
CREATE INDEX IF NOT EXISTS idx_dalzon_grades_student_id ON public.grades(student_id);
CREATE INDEX IF NOT EXISTS idx_dalzon_attendance_student_id ON public.attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_dalzon_payments_student_id ON public.payments(student_id);

NOTIFY pgrst, 'reload schema';
