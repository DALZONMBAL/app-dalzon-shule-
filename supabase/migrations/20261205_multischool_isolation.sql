-- DALZON SHULE — isolation multiscolaire stricte
-- Les policies RESTRICTIVE ajoutent une barrière commune aux policies de rôles existantes.
-- Les données historiques ne sont jamais supprimées.
-- Les lignes sans école sont signalées : elles doivent être rattachées avant d'activer l'isolation.

-- Les notes, présences et paiements peuvent retrouver leur école via leur élève.
UPDATE public.grades g
SET school_id = s.school_id
FROM public.students s
WHERE g.student_id = s.id
  AND g.school_id IS NULL
  AND s.school_id IS NOT NULL;

UPDATE public.attendance a
SET school_id = s.school_id
FROM public.students s
WHERE a.student_id = s.id
  AND a.school_id IS NULL
  AND s.school_id IS NOT NULL;

UPDATE public.payments p
SET school_id = s.school_id
FROM public.students s
WHERE p.student_id = s.id
  AND p.school_id IS NULL
  AND s.school_id IS NOT NULL;

-- Toutes les tables opérationnelles doivent porter school_id.
-- Si des lignes historiques ne sont pas encore rattachées, on arrête plutôt
-- que de les rendre invisibles ou de les attribuer arbitrairement à une école.
DO $$
DECLARE
  t text;
  missing_column boolean;
  unassigned_count bigint;
  school_tables text[] := ARRAY[
    'profiles',
    'classes',
    'students',
    'teachers',
    'subjects',
    'courses',
    'grades',
    'attendance',
    'documents',
    'events',
    'payments',
    'bulletin_class_subjects',
    'bulletin_school_settings',
    'bulletin_student_assessments',
    'teacher_class_subjects'
  ];
BEGIN
  FOREACH t IN ARRAY school_tables LOOP
    IF to_regclass(format('public.%I', t)) IS NULL THEN
      CONTINUE;
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = t
        AND column_name = 'school_id'
    ) INTO missing_column;

    IF NOT missing_column THEN
      RAISE EXCEPTION 'Isolation multiscolaire interrompue : la table public.% ne possède pas school_id.', t;
    END IF;

    EXECUTE format(
      'SELECT count(*) FROM public.%I WHERE school_id IS NULL',
      t
    ) INTO unassigned_count;

    IF unassigned_count > 0 THEN
      RAISE EXCEPTION 'Isolation multiscolaire interrompue : % ligne(s) de public.% n''ont pas de school_id. Rattachez ces données à leur établissement puis relancez cette migration.',
        unassigned_count, t;
    END IF;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);

    EXECUTE format(
      'DROP POLICY IF EXISTS dalzon_school_boundary ON public.%I',
      t
    );

    EXECUTE format(
      'CREATE POLICY dalzon_school_boundary ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (school_id::text = public.dalzon_my_school_id()) WITH CHECK (school_id::text = public.dalzon_my_school_id())',
      t
    );
  END LOOP;
END $$;

-- La table schools utilise id comme identifiant de l'établissement.
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dalzon_school_boundary ON public.schools;
CREATE POLICY dalzon_school_boundary
ON public.schools
AS RESTRICTIVE
FOR ALL
TO authenticated
USING (id::text = public.dalzon_my_school_id())
WITH CHECK (id::text = public.dalzon_my_school_id());

-- Le catalogue national est une référence commune, pas une donnée d'école.
-- Sa lecture reste commune ; les écoles ne doivent pas modifier le référentiel partagé.
DROP POLICY IF EXISTS dalzon_national_program_manage ON public.national_program_subjects;
CREATE POLICY dalzon_national_program_manage
ON public.national_program_subjects
FOR ALL
TO authenticated
USING (public.dalzon_my_role() = 'super_admin')
WITH CHECK (public.dalzon_my_role() = 'super_admin');

NOTIFY pgrst, 'reload schema';
