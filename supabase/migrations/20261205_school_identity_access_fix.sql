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
