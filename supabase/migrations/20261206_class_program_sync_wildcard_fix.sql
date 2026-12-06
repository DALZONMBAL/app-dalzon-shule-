-- DALZON SHULE — correction de la synchronisation du programme pour les nouvelles classes
-- Les matières nationales sans option/section sont communes à toutes les variantes.
-- Les adaptations locales de l'école restent prises en compte.
-- Migration additive : ne supprime aucune note ni aucune classe.

BEGIN;

ALTER TABLE public.bulletin_class_subjects
  ADD COLUMN IF NOT EXISTS maxima_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS source_title TEXT,
  ADD COLUMN IF NOT EXISTS source_url TEXT;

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

  class_label := COALESCE(class_row.name, class_row.class_name, 'Classe');

  FOR program_row IN
    WITH national AS (
      SELECT
        p.id AS national_program_subject_id,
        COALESCE(o.subject_name, p.subject_name) AS subject_name,
        COALESCE(o.domain_name, p.domain_name) AS domain_name,
        COALESCE(o.subdomain_name, p.subdomain_name) AS subdomain_name,
        COALESCE(o.display_order, p.display_order) AS display_order,
        COALESCE(o.max_work_s1, p.max_work_s1) AS max_work_s1,
        COALESCE(o.max_exam_s1, p.max_exam_s1) AS max_exam_s1,
        COALESCE(o.max_work_s2, p.max_work_s2) AS max_work_s2,
        COALESCE(o.max_exam_s2, p.max_exam_s2) AS max_exam_s2,
        COALESCE(o.curriculum_version, p.curriculum_version) AS curriculum_version,
        COALESCE(o.source_title, p.source_title) AS source_title,
        COALESCE(o.source_url, p.source_url) AS source_url,
        COALESCE(o.maxima_verified, p.maxima_verified, false) AS maxima_verified
      FROM public.national_program_subjects p
      LEFT JOIN public.school_program_subject_overrides o
        ON o.national_program_subject_id = p.id
       AND o.school_id = class_row.school_id
       AND o.active = true
       AND lower(trim(o.education_level)) = lower(trim(class_row.education_level))
       AND lower(trim(o.grade_level)) = lower(trim(class_row.grade_level))
       AND (NULLIF(trim(COALESCE(o.section, '')), '') IS NULL
            OR lower(trim(o.section)) = lower(trim(COALESCE(class_row.section, ''))))
       AND (NULLIF(trim(COALESCE(o.option_name, '')), '') IS NULL
            OR lower(trim(o.option_name)) = lower(trim(COALESCE(class_row.option_name, ''))))
       AND COALESCE(o.curriculum_version, 'RDC-2026-2027')
           = COALESCE(class_row.curriculum_version, 'RDC-2026-2027')
      WHERE p.active = true
        AND lower(trim(p.education_level)) = lower(trim(class_row.education_level))
        AND lower(trim(p.grade_level)) = lower(trim(class_row.grade_level))
        AND (NULLIF(trim(COALESCE(p.section, '')), '') IS NULL
             OR lower(trim(p.section)) = lower(trim(COALESCE(class_row.section, ''))))
        AND (NULLIF(trim(COALESCE(p.option_name, '')), '') IS NULL
             OR lower(trim(p.option_name)) = lower(trim(COALESCE(class_row.option_name, ''))))
        AND COALESCE(p.curriculum_version, 'RDC-2026-2027')
            = COALESCE(class_row.curriculum_version, 'RDC-2026-2027')
    ),
    local_only AS (
      SELECT
        o.national_program_subject_id,
        o.subject_name,
        o.domain_name,
        o.subdomain_name,
        o.display_order,
        o.max_work_s1,
        o.max_exam_s1,
        o.max_work_s2,
        o.max_exam_s2,
        o.curriculum_version,
        o.source_title,
        o.source_url,
        COALESCE(o.maxima_verified, false) AS maxima_verified
      FROM public.school_program_subject_overrides o
      WHERE o.school_id = class_row.school_id
        AND o.active = true
        AND o.national_program_subject_id IS NULL
        AND lower(trim(o.education_level)) = lower(trim(class_row.education_level))
        AND lower(trim(o.grade_level)) = lower(trim(class_row.grade_level))
        AND (NULLIF(trim(COALESCE(o.section, '')), '') IS NULL
             OR lower(trim(o.section)) = lower(trim(COALESCE(class_row.section, ''))))
        AND (NULLIF(trim(COALESCE(o.option_name, '')), '') IS NULL
             OR lower(trim(o.option_name)) = lower(trim(COALESCE(class_row.option_name, ''))))
        AND COALESCE(o.curriculum_version, 'RDC-2026-2027')
            = COALESCE(class_row.curriculum_version, 'RDC-2026-2027')
    )
    SELECT * FROM national
    UNION ALL
    SELECT * FROM local_only
    ORDER BY display_order, subject_name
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
        'Programme scolaire — ' || class_label || ' — ' || COALESCE(program_row.curriculum_version, 'RDC-2026-2027')
      )
      RETURNING id INTO subject_uuid;
    END IF;

    INSERT INTO public.bulletin_class_subjects (
      school_id, class_id, subject_id, subject_name, domain_name, subdomain_name,
      display_order, max_work_s1, max_exam_s1, max_work_s2, max_exam_s2,
      maxima_verified, source_title, source_url
    )
    SELECT
      class_row.school_id, class_row.id, subject_uuid, program_row.subject_name,
      program_row.domain_name, program_row.subdomain_name,
      program_row.display_order, program_row.max_work_s1, program_row.max_exam_s1,
      program_row.max_work_s2, program_row.max_exam_s2,
      COALESCE(program_row.maxima_verified, false),
      program_row.source_title, program_row.source_url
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

REVOKE ALL ON FUNCTION public.dalzon_apply_program_to_class(uuid)
  FROM PUBLIC, anon, authenticated;

-- Réinstalle le déclencheur sur chaque nouvelle classe et chaque changement de programme.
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

NOTIFY pgrst, 'reload schema';

COMMIT;
