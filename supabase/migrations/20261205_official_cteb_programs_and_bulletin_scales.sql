-- DALZON SHULE — référentiel officiel du CTEB (7e et 8e années)
-- Migration additive : ne supprime aucune note, matière, classe ou donnée d'établissement.
-- Source officielle : MINEDU-NC, Cadre d'orientations curriculaires de la RDC,
-- section 5.3, régime pédagogique de la 7e et 8e années (tableaux des domaines,
-- sous-domaines et disciplines). Les maxima de cotation ne sont pas publiés dans
-- ce référentiel : ils restent volontairement non confirmés et doivent être saisis
-- par la direction à partir du barème de cotation applicable à l'établissement.

ALTER TABLE public.national_program_subjects
  ADD COLUMN IF NOT EXISTS maxima_verified boolean NOT NULL DEFAULT false;

ALTER TABLE public.bulletin_class_subjects
  ADD COLUMN IF NOT EXISTS maxima_verified boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS source_title text,
  ADD COLUMN IF NOT EXISTS source_url text;

INSERT INTO public.national_program_subjects
(education_level, grade_level, section, option_name, subject_name, domain_name,
 subdomain_name, display_order, max_work_s1, max_exam_s1, max_work_s2, max_exam_s2,
 curriculum_version, source_title, source_url, maxima_verified)
VALUES
('secondaire_general','7EB','','','Algèbre','Domaine des sciences','Mathématiques',1,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Arithmétique','Domaine des sciences','Mathématiques',2,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Géométrie','Domaine des sciences','Mathématiques',3,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Statistique/Probabilités','Domaine des sciences','Mathématiques',4,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Botanique','Domaine des sciences','Sciences de la vie et de la terre',5,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Anatomie','Domaine des sciences','Sciences de la vie et de la terre',6,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Zoologie','Domaine des sciences','Sciences de la vie et de la terre',7,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Sciences physiques','Domaine des sciences','Sciences physiques, technologie et TIC',8,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Technologie','Domaine des sciences','Sciences physiques, technologie et TIC',9,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','TIC','Domaine des sciences','Sciences physiques, technologie et TIC',10,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Français','Domaine des langues','Langues',11,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Anglais','Domaine des langues','Langues',12,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Éducation civique et morale','Domaine de l’univers social et environnement','Univers social et environnement',13,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Géographie','Domaine de l’univers social et environnement','Univers social et environnement',14,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Histoire','Domaine de l’univers social et environnement','Univers social et environnement',15,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Musique','Domaine des arts','Arts',16,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Dessin','Domaine des arts','Arts',17,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','7EB','','','Éducation physique','Domaine du développement personnel','Développement personnel',18,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Algèbre','Domaine des sciences','Mathématiques',1,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Arithmétique','Domaine des sciences','Mathématiques',2,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Géométrie','Domaine des sciences','Mathématiques',3,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Statistique/Probabilités','Domaine des sciences','Mathématiques',4,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Botanique','Domaine des sciences','Sciences de la vie et de la terre',5,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Anatomie','Domaine des sciences','Sciences de la vie et de la terre',6,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Zoologie','Domaine des sciences','Sciences de la vie et de la terre',7,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Sciences physiques','Domaine des sciences','Sciences physiques, technologie et TIC',8,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Technologie','Domaine des sciences','Sciences physiques, technologie et TIC',9,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','TIC','Domaine des sciences','Sciences physiques, technologie et TIC',10,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Français','Domaine des langues','Langues',11,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Anglais','Domaine des langues','Langues',12,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Éducation civique et morale','Domaine de l’univers social et environnement','Univers social et environnement',13,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Géographie','Domaine de l’univers social et environnement','Univers social et environnement',14,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Histoire','Domaine de l’univers social et environnement','Univers social et environnement',15,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Musique','Domaine des arts','Arts',16,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Dessin','Domaine des arts','Arts',17,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false),
('secondaire_general','8EB','','','Éducation physique','Domaine du développement personnel','Développement personnel',18,0,0,0,0,'RDC-2026-2027','Cadre d’orientations curriculaires de la RDC — régime pédagogique du CTEB (7e et 8e années)','https://edu-nc.gouv.cd/documentation/cadre-dorientations-curriculaires-de-la-republique-democratique-du-congo/download',false)
ON CONFLICT (education_level, grade_level, section, option_name, subject_name, curriculum_version)
DO UPDATE SET
 domain_name = EXCLUDED.domain_name,
 subdomain_name = EXCLUDED.subdomain_name,
 display_order = EXCLUDED.display_order,
 source_title = EXCLUDED.source_title,
 source_url = EXCLUDED.source_url,
 active = true,
 updated_at = now();

-- Mise à jour de la synchronisation : les branches sont créées dans l'école,
-- mais un bulletin ne sera pas calculé tant que les maxima ne sont pas confirmés.
CREATE OR REPLACE FUNCTION public.dalzon_apply_program_to_class(p_class_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
DECLARE
  class_row record;
  program_row record;
  subject_uuid uuid;
  class_school uuid;
  class_label text;
BEGIN
  SELECT * INTO class_row FROM public.classes WHERE id = p_class_id;
  IF NOT FOUND THEN RETURN; END IF;
  class_school := class_row.school_id;
  class_label := COALESCE(to_jsonb(class_row)->>'name', to_jsonb(class_row)->>'class_name', 'Classe');

  IF class_row.education_level IS NULL OR class_row.grade_level IS NULL OR class_school IS NULL THEN
    RETURN;
  END IF;

  FOR program_row IN
    SELECT * FROM public.national_program_subjects p
    WHERE p.active = true
      AND lower(trim(p.education_level)) = lower(trim(class_row.education_level))
      AND lower(trim(p.grade_level)) = lower(trim(class_row.grade_level))
      AND lower(trim(COALESCE(p.section, ''))) = lower(trim(COALESCE(class_row.section, '')))
      AND lower(trim(COALESCE(p.option_name, ''))) = lower(trim(COALESCE(class_row.option_name, '')))
      AND COALESCE(p.curriculum_version, 'RDC-2026') = COALESCE(class_row.curriculum_version, 'RDC-2026')
    ORDER BY p.display_order, p.subject_name
  LOOP
    SELECT s.id INTO subject_uuid
    FROM public.subjects s
    WHERE s.school_id = class_school
      AND lower(trim(COALESCE(to_jsonb(s)->>'name', to_jsonb(s)->>'title', ''))) = lower(trim(program_row.subject_name))
    LIMIT 1;

    IF subject_uuid IS NULL THEN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'subjects' AND column_name = 'name'
      ) THEN
        EXECUTE
          'INSERT INTO public.subjects (school_id, name, description) VALUES ($1,$2,$3) RETURNING id'
          INTO subject_uuid
          USING class_school, program_row.subject_name,
            'Programme national RDC — ' || class_label || ' — ' || program_row.curriculum_version;
      ELSE
        EXECUTE
          'INSERT INTO public.subjects (school_id, title, description) VALUES ($1,$2,$3) RETURNING id'
          INTO subject_uuid
          USING class_school, program_row.subject_name,
            'Programme national RDC — ' || class_label || ' — ' || program_row.curriculum_version;
      END IF;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.bulletin_class_subjects b
      WHERE b.school_id = class_school AND b.class_id = class_row.id
        AND lower(trim(b.subject_name)) = lower(trim(program_row.subject_name))
    ) THEN
      INSERT INTO public.bulletin_class_subjects (
        school_id, class_id, subject_id, subject_name, domain_name, subdomain_name,
        display_order, max_work_s1, max_exam_s1, max_work_s2, max_exam_s2,
        maxima_verified, source_title, source_url
      ) VALUES (
        class_school, class_row.id, subject_uuid, program_row.subject_name,
        program_row.domain_name, program_row.subdomain_name, program_row.display_order,
        program_row.max_work_s1, program_row.max_exam_s1,
        program_row.max_work_s2, program_row.max_exam_s2,
        program_row.maxima_verified, program_row.source_title, program_row.source_url
      );
    END IF;
    subject_uuid := NULL;
  END LOOP;
END;
$body$;

-- Synchroniser les classes CTEB déjà créées, sans toucher aux notes existantes.
DO $body$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT id FROM public.classes
    WHERE education_level = 'secondaire_general'
      AND grade_level IN ('7EB','8EB')
      AND school_id IS NOT NULL
  LOOP
    PERFORM public.dalzon_apply_program_to_class(c.id);
  END LOOP;
END
$body$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.national_program_subjects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bulletin_class_subjects TO authenticated;
NOTIFY pgrst, 'reload schema';
