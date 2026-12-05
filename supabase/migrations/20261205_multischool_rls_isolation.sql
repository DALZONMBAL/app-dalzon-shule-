-- DALZON SHULE — isolation multiscolaire renforcée
-- Migration additive : aucune ligne ni table n'est supprimée.
-- Les policies RESTRICTIVE s'ajoutent aux permissions métier déjà définies :
-- elles imposent TOUJOURS la limite school_id, même si une ancienne policy
-- permissive est trop large.

CREATE OR REPLACE FUNCTION public.dalzon_my_school_id()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.school_id::text
  FROM public.profiles p
  WHERE p.id = auth.uid()
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.dalzon_my_school_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dalzon_my_school_id() TO authenticated;

-- Établissement : chaque utilisateur ne peut voir que sa propre école.
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dalzon_ms_schools_select ON public.schools;
CREATE POLICY dalzon_ms_schools_select
ON public.schools AS RESTRICTIVE
FOR SELECT TO authenticated
USING (id::text = public.dalzon_my_school_id());

DROP POLICY IF EXISTS dalzon_ms_schools_update ON public.schools;
CREATE POLICY dalzon_ms_schools_update
ON public.schools AS RESTRICTIVE
FOR UPDATE TO authenticated
USING (
  id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction')
)
WITH CHECK (
  id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction')
);

-- Profils : la barrière restrictive interdit la lecture des profils d'une autre école.
-- La policy permissive existante continue à décider quels profils sont visibles
-- dans l'école (profil personnel / administrateur).
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dalzon_ms_profiles_select ON public.profiles;
CREATE POLICY dalzon_ms_profiles_select
ON public.profiles AS RESTRICTIVE
FOR SELECT TO authenticated
USING (
  id = auth.uid()
  OR (
    school_id IS NOT NULL
    AND school_id::text = public.dalzon_my_school_id()
  )
);

-- Tables métier : toute table publique possédant school_id reçoit une barrière
-- restrictive pour les quatre opérations. Les policies permissives existantes
-- conservent les règles par rôle ; cette barrière ne fait qu'interdire
-- l'accès inter-établissements.
DO $$
DECLARE
  t record;
  policy_name text;
BEGIN
  FOR t IN
    SELECT c.table_schema, c.table_name
    FROM information_schema.columns c
    JOIN information_schema.tables tb
      ON tb.table_schema = c.table_schema
     AND tb.table_name = c.table_name
    WHERE c.table_schema = 'public'
      AND c.column_name = 'school_id'
      AND tb.table_type = 'BASE TABLE'
      AND c.table_name NOT IN (
        'schools',
        'profiles',
        'national_program_subjects'
      )
  LOOP
    EXECUTE format(
      'ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY',
      t.table_schema, t.table_name
    );

    policy_name := 'dalzon_ms_school_select';
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I',
      policy_name, t.table_schema, t.table_name);
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (school_id IS NOT NULL AND school_id::text = public.dalzon_my_school_id())',
      policy_name, t.table_schema, t.table_name
    );

    policy_name := 'dalzon_ms_school_insert';
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I',
      policy_name, t.table_schema, t.table_name);
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (school_id IS NOT NULL AND school_id::text = public.dalzon_my_school_id())',
      policy_name, t.table_schema, t.table_name
    );

    policy_name := 'dalzon_ms_school_update';
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I',
      policy_name, t.table_schema, t.table_name);
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (school_id IS NOT NULL AND school_id::text = public.dalzon_my_school_id()) WITH CHECK (school_id IS NOT NULL AND school_id::text = public.dalzon_my_school_id())',
      policy_name, t.table_schema, t.table_name
    );

    policy_name := 'dalzon_ms_school_delete';
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I',
      policy_name, t.table_schema, t.table_name);
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (school_id IS NOT NULL AND school_id::text = public.dalzon_my_school_id())',
      policy_name, t.table_schema, t.table_name
    );
  END LOOP;
END
$$;

-- Référentiel national : lecture partagée, écriture interdite aux comptes d'école.
-- Les mises à jour du catalogue doivent être réalisées par migration SQL/service role.
ALTER TABLE public.national_program_subjects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dalzon_ms_program_insert_block ON public.national_program_subjects;
CREATE POLICY dalzon_ms_program_insert_block
ON public.national_program_subjects AS RESTRICTIVE
FOR INSERT TO authenticated
WITH CHECK (false);

DROP POLICY IF EXISTS dalzon_ms_program_update_block ON public.national_program_subjects;
CREATE POLICY dalzon_ms_program_update_block
ON public.national_program_subjects AS RESTRICTIVE
FOR UPDATE TO authenticated
USING (false)
WITH CHECK (false);

DROP POLICY IF EXISTS dalzon_ms_program_delete_block ON public.national_program_subjects;
CREATE POLICY dalzon_ms_program_delete_block
ON public.national_program_subjects AS RESTRICTIVE
FOR DELETE TO authenticated
USING (false);

-- Index de contexte : accélère les filtres school_id sur les tables métier.
DO $$
DECLARE
  t record;
  idx_name text;
BEGIN
  FOR t IN
    SELECT c.table_name
    FROM information_schema.columns c
    JOIN information_schema.tables tb
      ON tb.table_schema = c.table_schema
     AND tb.table_name = c.table_name
    WHERE c.table_schema = 'public'
      AND c.column_name = 'school_id'
      AND tb.table_type = 'BASE TABLE'
      AND c.table_name NOT IN ('schools','profiles','national_program_subjects')
  LOOP
    idx_name := left('idx_' || t.table_name || '_school_id', 55);
    EXECUTE format(
      'CREATE INDEX IF NOT EXISTS %I ON public.%I (school_id)',
      idx_name, t.table_name
    );
  END LOOP;
END
$$;

NOTIFY pgrst, 'reload schema';
