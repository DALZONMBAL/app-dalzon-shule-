-- DALZON SHULE: synchronisation ciblée et vérifiable à la création d'une classe
BEGIN;

CREATE OR REPLACE FUNCTION public.dalzon_sync_class_program(p_class_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  class_school_id uuid;
  synced_count integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Connexion requise pour synchroniser le programme.';
  END IF;

  IF public.dalzon_my_role() NOT IN ('admin', 'direction', 'secretariat') THEN
    RAISE EXCEPTION 'Vous ne pouvez pas synchroniser le programme de cette classe.';
  END IF;

  SELECT c.school_id
    INTO class_school_id
  FROM public.classes c
  WHERE c.id = p_class_id;

  IF NOT FOUND OR class_school_id IS NULL THEN
    RAISE EXCEPTION 'Classe introuvable ou sans établissement associé.';
  END IF;

  IF class_school_id::text IS DISTINCT FROM public.dalzon_my_school_id() THEN
    RAISE EXCEPTION 'Cette classe ne dépend pas de votre établissement.';
  END IF;

  PERFORM public.dalzon_apply_program_to_class(p_class_id);

  SELECT COUNT(*)
    INTO synced_count
  FROM public.bulletin_class_subjects b
  WHERE b.class_id = p_class_id
    AND b.school_id = class_school_id;

  RETURN synced_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.dalzon_sync_class_program(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dalzon_sync_class_program(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
