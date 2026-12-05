-- Garantit que les fonctions de contexte existent même si la migration rôles a été appliquée séparément.
CREATE OR REPLACE FUNCTION public.dalzon_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE lower(trim(coalesce(p.role, '')))
    WHEN 'secretary' THEN 'secretariat'
    WHEN 'secretaire' THEN 'secretariat'
    WHEN 'finance' THEN 'gestion'
    WHEN 'comptabilite' THEN 'gestion'
    ELSE lower(trim(coalesce(p.role, '')))
  END
  FROM public.profiles p
  WHERE p.id = auth.uid()
  LIMIT 1;
$$;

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

REVOKE ALL ON FUNCTION public.dalzon_my_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dalzon_my_school_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dalzon_my_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.dalzon_my_school_id() TO authenticated;

-- DALZON SHULE — identity établissement et accès aux paramètres
-- Migration additive : ne supprime et ne remplace aucune donnée existante.

ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS primary_color text NOT NULL DEFAULT '#2589ff',
  ADD COLUMN IF NOT EXISTS secondary_color text NOT NULL DEFAULT '#24d18b',
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS current_academic_year text;

-- L'application doit pouvoir lire l'établissement associé au profil.
-- Les autres policies déjà présentes restent actives (policies permissives).
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dalzon_schools_select_own ON public.schools;
CREATE POLICY dalzon_schools_select_own
ON public.schools FOR SELECT TO authenticated
USING (id::text = public.dalzon_my_school_id());

DROP POLICY IF EXISTS dalzon_schools_update_own ON public.schools;
CREATE POLICY dalzon_schools_update_own
ON public.schools FOR UPDATE TO authenticated
USING (
  id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction')
)
WITH CHECK (
  id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction')
);

GRANT SELECT, UPDATE ON public.schools TO authenticated;

CREATE INDEX IF NOT EXISTS idx_payments_school_id
  ON public.payments (school_id);

NOTIFY pgrst, 'reload schema';
