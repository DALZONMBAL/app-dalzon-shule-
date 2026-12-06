-- DALZON SHULE — Annonces ciblées et accusés de lecture
-- Migration additive : aucune donnée existante n'est supprimée.
BEGIN;
CREATE TABLE IF NOT EXISTS public.school_announcements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
 title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 180),
 body text NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 12000),
 audience text NOT NULL DEFAULT 'all' CHECK (audience IN ('all','students','parents','teachers','staff','class')),
 class_id uuid NULL REFERENCES public.classes(id) ON DELETE SET NULL,
 publish_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NULL,
 is_published boolean NOT NULL DEFAULT true,
 created_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT school_announcements_class_required CHECK ((audience='class' AND class_id IS NOT NULL) OR (audience<>'class' AND class_id IS NULL)),
 CONSTRAINT school_announcements_dates_valid CHECK (expires_at IS NULL OR expires_at > publish_at)
);
CREATE INDEX IF NOT EXISTS idx_school_announcements_school_publish ON public.school_announcements(school_id,is_published,publish_at DESC);
CREATE INDEX IF NOT EXISTS idx_school_announcements_class ON public.school_announcements(school_id,class_id) WHERE class_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS public.school_announcement_reads (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 announcement_id uuid NOT NULL REFERENCES public.school_announcements(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 read_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(announcement_id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_school_announcement_reads_user ON public.school_announcement_reads(user_id,read_at DESC);
ALTER TABLE public.school_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_announcement_reads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS dalzon_announcements_select ON public.school_announcements;
CREATE POLICY dalzon_announcements_select ON public.school_announcements FOR SELECT TO authenticated
USING (
 school_id::text = public.dalzon_my_school_id()
 AND (
  public.dalzon_my_role() IN ('admin','direction','secretariat')
  OR (
   is_published AND publish_at <= now() AND (expires_at IS NULL OR expires_at >= now())
   AND (
    audience='all'
    OR (audience='students' AND public.dalzon_my_role()='student')
    OR (audience='parents' AND public.dalzon_my_role()='parent')
    OR (audience='teachers' AND public.dalzon_my_role()='teacher')
    OR (audience='staff' AND public.dalzon_my_role() IN ('admin','direction','secretariat','gestion'))
    OR (audience='class' AND (
      EXISTS (SELECT 1 FROM public.students s WHERE s.class_id=school_announcements.class_id AND s.school_id=school_announcements.school_id AND (s.user_id=auth.uid() OR s.parent_user_id=auth.uid()))
      OR EXISTS (SELECT 1 FROM public.teachers t JOIN public.classes c ON c.teacher_id=t.id WHERE t.user_id=auth.uid() AND c.id=school_announcements.class_id AND c.school_id=school_announcements.school_id)
      OR EXISTS (SELECT 1 FROM public.teacher_class_subjects tcs JOIN public.teachers t ON t.id=tcs.teacher_id WHERE tcs.class_id=school_announcements.class_id AND t.user_id=auth.uid() AND t.school_id=school_announcements.school_id)
    ))
   )
  )
 )
);
DROP POLICY IF EXISTS dalzon_announcements_insert ON public.school_announcements;
CREATE POLICY dalzon_announcements_insert ON public.school_announcements FOR INSERT TO authenticated
WITH CHECK (school_id::text=public.dalzon_my_school_id() AND public.dalzon_my_role() IN ('admin','direction','secretariat') AND (created_by IS NULL OR created_by=auth.uid()) AND (class_id IS NULL OR EXISTS(SELECT 1 FROM public.classes c WHERE c.id=class_id AND c.school_id=school_announcements.school_id)));
DROP POLICY IF EXISTS dalzon_announcements_update ON public.school_announcements;
CREATE POLICY dalzon_announcements_update ON public.school_announcements FOR UPDATE TO authenticated
USING (school_id::text=public.dalzon_my_school_id() AND public.dalzon_my_role() IN ('admin','direction','secretariat'))
WITH CHECK (school_id::text=public.dalzon_my_school_id() AND public.dalzon_my_role() IN ('admin','direction','secretariat') AND (class_id IS NULL OR EXISTS(SELECT 1 FROM public.classes c WHERE c.id=class_id AND c.school_id=school_announcements.school_id)));
DROP POLICY IF EXISTS dalzon_announcements_delete ON public.school_announcements;
CREATE POLICY dalzon_announcements_delete ON public.school_announcements FOR DELETE TO authenticated
USING (school_id::text=public.dalzon_my_school_id() AND public.dalzon_my_role() IN ('admin','direction','secretariat'));
DROP POLICY IF EXISTS dalzon_announcement_reads_select ON public.school_announcement_reads;
CREATE POLICY dalzon_announcement_reads_select ON public.school_announcement_reads FOR SELECT TO authenticated USING(user_id=auth.uid());
DROP POLICY IF EXISTS dalzon_announcement_reads_insert ON public.school_announcement_reads;
CREATE POLICY dalzon_announcement_reads_insert ON public.school_announcement_reads FOR INSERT TO authenticated
WITH CHECK(user_id=auth.uid() AND EXISTS(SELECT 1 FROM public.school_announcements a WHERE a.id=announcement_id AND a.school_id::text=public.dalzon_my_school_id() AND a.is_published));
DROP POLICY IF EXISTS dalzon_announcement_reads_update ON public.school_announcement_reads;
CREATE POLICY dalzon_announcement_reads_update ON public.school_announcement_reads FOR UPDATE TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.school_announcements TO authenticated;
GRANT SELECT,INSERT,UPDATE ON public.school_announcement_reads TO authenticated;
CREATE OR REPLACE FUNCTION public.dalzon_set_announcement_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN NEW.updated_at=now(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS dalzon_announcement_updated_at ON public.school_announcements;
CREATE TRIGGER dalzon_announcement_updated_at BEFORE UPDATE ON public.school_announcements FOR EACH ROW EXECUTE FUNCTION public.dalzon_set_announcement_updated_at();
NOTIFY pgrst,'reload schema';
COMMIT;