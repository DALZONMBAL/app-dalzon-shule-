-- DALZON SHULE — read-only post-migration integrity audit
-- Run after the school-management and integrity migrations.
-- This script only reads metadata and records; it changes nothing.

-- 1) Confirm coefficient and relationship columns exist.
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (table_name, column_name) IN (
    ('grades','coefficient'),
    ('grades','student_id'),
    ('grades','subject_id'),
    ('grades','school_id'),
    ('students','class_id'),
    ('students','school_id'),
    ('students','user_id'),
    ('students','parent_user_id'),
    ('classes','school_id'),
    ('classes','teacher_id'),
    ('teachers','school_id'),
    ('teachers','user_id'),
    ('subjects','school_id'),
    ('attendance','student_id'),
    ('payments','student_id'),
    ('teacher_class_subjects','class_id'),
    ('teacher_class_subjects','subject_id'),
    ('teacher_class_subjects','teacher_id')
  )
ORDER BY table_name, ordinal_position;

-- 2) List foreign keys actually installed on the school-management tables.
SELECT
  c.conrelid::regclass AS table_name,
  c.conname AS constraint_name,
  pg_get_constraintdef(c.oid) AS relationship,
  c.convalidated AS validated
FROM pg_constraint c
WHERE c.contype = 'f'
  AND c.connamespace = 'public'::regnamespace
  AND c.conrelid::regclass::text IN (
    'profiles','classes','students','teachers','subjects','courses',
    'grades','attendance','payments','teacher_class_subjects',
    'bulletin_class_subjects','bulletin_student_assessments',
    'bulletin_school_settings'
  )
ORDER BY 1, 2;

-- 3) Show which tables have Row Level Security enabled.
SELECT
  n.nspname AS schema_name,
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN (
    'schools','profiles','classes','students','teachers','subjects',
    'courses','grades','attendance','payments','teacher_class_subjects',
    'bulletin_class_subjects','bulletin_school_settings',
    'bulletin_student_assessments'
  )
ORDER BY c.relname;


-- 4) Inspect every active policy. Multiple permissive policies are combined
-- with OR, so this list is needed to detect older broad policies.
SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
    'schools','profiles','classes','students','teachers','subjects',
    'courses','grades','attendance','payments','teacher_class_subjects',
    'bulletin_class_subjects','bulletin_school_settings',
    'bulletin_student_assessments'
  )
ORDER BY tablename, policyname;

-- 5) Count legacy orphan links. Non-zero values identify records to repair;
-- no records are deleted by this audit.
SELECT 'students.class_id -> classes.id' AS relationship, count(*) AS orphan_rows
FROM public.students s
LEFT JOIN public.classes c ON c.id = s.class_id
WHERE s.class_id IS NOT NULL AND c.id IS NULL
UNION ALL
SELECT 'students.school_id -> schools.id', count(*)
FROM public.students s
LEFT JOIN public.schools sc ON sc.id = s.school_id
WHERE s.school_id IS NOT NULL AND sc.id IS NULL
UNION ALL
SELECT 'classes.school_id -> schools.id', count(*)
FROM public.classes c
LEFT JOIN public.schools sc ON sc.id = c.school_id
WHERE c.school_id IS NOT NULL AND sc.id IS NULL
UNION ALL
SELECT 'grades.student_id -> students.id', count(*)
FROM public.grades g
LEFT JOIN public.students s ON s.id = g.student_id
WHERE g.student_id IS NOT NULL AND s.id IS NULL
UNION ALL
SELECT 'grades.subject_id -> subjects.id', count(*)
FROM public.grades g
LEFT JOIN public.subjects su ON su.id = g.subject_id
WHERE g.subject_id IS NOT NULL AND su.id IS NULL
UNION ALL
SELECT 'attendance.student_id -> students.id', count(*)
FROM public.attendance a
LEFT JOIN public.students s ON s.id = a.student_id
WHERE a.student_id IS NOT NULL AND s.id IS NULL
UNION ALL
SELECT 'payments.student_id -> students.id', count(*)
FROM public.payments p
LEFT JOIN public.students s ON s.id = p.student_id
WHERE p.student_id IS NOT NULL AND s.id IS NULL;
