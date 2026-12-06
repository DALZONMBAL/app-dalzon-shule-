-- DALZON SHULE — moteur de synchronisation du programme national
-- Migration additive : installe les fonctions et le déclencheur sans modifier
-- les politiques RLS existantes de grades, students, teachers ou payments.

BEGIN;

ALTER TABLE public.classes
  ALTER COLUMN curriculum_version SET DEFAULT 'RDC-2026-2027';

UPDATE public.classes
SET curriculum_version = 'RDC-2026-2027'
WHERE curriculum_version IS NULL OR curriculum_version = 'RDC-2026';

-- Synchronisation d'une classe avec le référentiel national.
-- Fonction interne : les droits EXECUTE sont réservés au propriétaire
-- et aux fonctions SECURITY DEFINER qui l'appellent.
CREATE OR REPLACE FUNCTION public.dalzon_apply_program_to_class(p_class_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  class_row public.classes%ROWTYPE;
  program_row record;
  subject_uuid uuid;
  class_label text;
BEGIN
  SELECT * INTO class_row
  FROM public.classes
  WHERE id = p_class_id;

  IF NOT FOUND OR class_row.school_id IS NULL
     OR class_row.education_level IS NULL
     OR class_row.grade_level IS NULL THEN
    RETURN;
  END IF;

  class_label := COALESCE(class_row.name, 'Classe');

  FOR program_row IN
    SELECT p.*
    FROM public.national_program_subjects p
    WHERE p.active = true
      AND lower(trim(p.education_level)) = lower(trim(class_row.education_level))
      AND lower(trim(p.grade_level)) = lower(trim(class_row.grade_level))
      AND lower(trim(COALESCE(p.section, ''))) = lower(trim(COALESCE(class_row.section, '')))
      AND lower(trim(COALESCE(p.option_name, ''))) = lower(trim(COALESCE(class_row.option_name, '')))
      AND COALESCE(p.curriculum_version, 'RDC-2026-2027')
          = COALESCE(class_row.curriculum_version, 'RDC-2026-2027')
    ORDER BY p.display_order, p.subject_name
  LOOP
    subject_uuid := NULL;

    SELECT s.id INTO subject_uuid
    FROM public.subjects s
    WHERE s.school_id = class_row.school_id
      AND lower(trim(COALESCE(s.name, ''))) = lower(trim(program_row.subject_name))
    LIMIT 1;

    IF subject_uuid IS NULL THEN
      INSERT INTO public.subjects (school_id, name, description)
      VALUES (
        class_row.school_id,
        program_row.subject_name,
        'Programme national RDC — ' || class_label || ' — ' || program_row.curriculum_version
      )
      RETURNING id INTO subject_uuid;
    END IF;

    INSERT INTO public.bulletin_class_subjects (
      school_id, class_id, subject_id, subject_name, domain_name, subdomain_name,
      display_order, max_work_s1, max_exam_s1, max_work_s2, max_exam_s2
    )
    SELECT
      class_row.school_id, class_row.id, subject_uuid, program_row.subject_name,
      program_row.domain_name, program_row.subdomain_name,
      program_row.display_order, program_row.max_work_s1, program_row.max_exam_s1,
      program_row.max_work_s2, program_row.max_exam_s2
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.bulletin_class_subjects b
      WHERE b.school_id = class_row.school_id
        AND b.class_id = class_row.id
        AND lower(trim(b.subject_name)) = lower(trim(program_row.subject_name))
    );
  END LOOP;
END;
$function$;

REVOKE ALL ON FUNCTION public.dalzon_apply_program_to_class(uuid) FROM PUBLIC, anon, authenticated;

-- Fonction d'administration pour resynchroniser les classes de l'école connectée.
CREATE OR REPLACE FUNCTION public.dalzon_refresh_school_programs()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  class_row record;
  refreshed integer := 0;
BEGIN
  IF auth.uid() IS NULL
     OR public.dalzon_my_role() NOT IN ('admin', 'direction', 'secretariat') THEN
    RAISE EXCEPTION 'Accès non autorisé au référentiel scolaire';
  END IF;

  FOR class_row IN
    SELECT c.id
    FROM public.classes c
    WHERE c.school_id::text = public.dalzon_my_school_id()
      AND c.education_level IS NOT NULL
      AND c.grade_level IS NOT NULL
  LOOP
    PERFORM public.dalzon_apply_program_to_class(class_row.id);
    refreshed := refreshed + 1;
  END LOOP;

  RETURN refreshed;
END;
$function$;

REVOKE ALL ON FUNCTION public.dalzon_refresh_school_programs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dalzon_refresh_school_programs() TO authenticated;

-- À la création ou modification des paramètres pédagogiques d'une classe.
CREATE OR REPLACE FUNCTION public.dalzon_sync_class_program_subjects()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  PERFORM public.dalzon_apply_program_to_class(NEW.id);
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS dalzon_sync_class_program_subjects_trigger ON public.classes;

CREATE TRIGGER dalzon_sync_class_program_subjects_trigger
AFTER INSERT OR UPDATE OF education_level, grade_level, section, option_name, curriculum_version
ON public.classes
FOR EACH ROW
EXECUTE FUNCTION public.dalzon_sync_class_program_subjects();

-- Rattrapage des classes déjà configurées, sans toucher aux notes.
DO $function$
DECLARE
  class_row record;
BEGIN
  FOR class_row IN
    SELECT c.id
    FROM public.classes c
    WHERE c.education_level IS NOT NULL
      AND c.grade_level IS NOT NULL
  LOOP
    PERFORM public.dalzon_apply_program_to_class(class_row.id);
  END LOOP;
END;
$function$;

NOTIFY pgrst, 'reload schema';

COMMIT;
