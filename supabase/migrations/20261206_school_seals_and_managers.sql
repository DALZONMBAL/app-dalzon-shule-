-- DALZON SHULE : sceaux de l'établissement et responsables associés
-- Migration additive : conserve les données existantes.
ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS official_seal_url text,
  ADD COLUMN IF NOT EXISTS studies_seal_url text,
  ADD COLUMN IF NOT EXISTS finance_seal_url text,
  ADD COLUMN IF NOT EXISTS official_seal_manager text,
  ADD COLUMN IF NOT EXISTS studies_seal_manager text,
  ADD COLUMN IF NOT EXISTS finance_seal_manager text;

NOTIFY pgrst, 'reload schema';
