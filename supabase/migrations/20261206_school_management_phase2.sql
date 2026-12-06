-- DALZON SHULE — Phase 2 : gestion scolaire complète
-- Migration ADDITIVE et réexécutable : aucune table existante n'est supprimée,
-- aucune note, présence, facture ou fiche élève n'est effacée.
-- À exécuter après les migrations DALZON SHULE des rôles/RLS (20261105).

BEGIN;

-- 1) Compléments non destructifs aux fiches existantes.
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS admission_number text,
  ADD COLUMN IF NOT EXISTS enrollment_date date,
  ADD COLUMN IF NOT EXISTS enrollment_status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS nationality text,
  ADD COLUMN IF NOT EXISTS guardian_name text,
  ADD COLUMN IF NOT EXISTS guardian_phone text,
  ADD COLUMN IF NOT EXISTS guardian_email text,
  ADD COLUMN IF NOT EXISTS emergency_contact text,
  ADD COLUMN IF NOT EXISTS previous_school text,
  ADD COLUMN IF NOT EXISTS exit_date date,
  ADD COLUMN IF NOT EXISTS exit_reason text;

ALTER TABLE public.teachers
  ADD COLUMN IF NOT EXISTS employee_number text,
  ADD COLUMN IF NOT EXISTS hire_date date,
  ADD COLUMN IF NOT EXISTS employment_status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS qualification text,
  ADD COLUMN IF NOT EXISTS specialization text,
  ADD COLUMN IF NOT EXISTS address text;

ALTER TABLE public.classes
  ADD COLUMN IF NOT EXISTS capacity integer,
  ADD COLUMN IF NOT EXISTS room_name text,
  ADD COLUMN IF NOT EXISTS academic_year text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';

ALTER TABLE public.attendance
  ADD COLUMN IF NOT EXISTS justification text,
  ADD COLUMN IF NOT EXISTS arrival_time time,
  ADD COLUMN IF NOT EXISTS recorded_by uuid;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS academic_year text,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS recorded_by uuid;

-- 2) Années scolaires, avec une seule année courante par établissement.
CREATE TABLE IF NOT EXISTS public.school_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  year_label text NOT NULL,
  start_date date,
  end_date date,
  status text NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned','active','closed')),
  is_current boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, year_label)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_dalzon_one_current_school_year
  ON public.school_years(school_id) WHERE is_current = true;

-- 3) Responsables légaux et liens multi-enfants.
CREATE TABLE IF NOT EXISTS public.student_guardians (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  student_id uuid NOT NULL,
  guardian_user_id uuid,
  full_name text NOT NULL,
  relationship text,
  phone text,
  email text,
  address text,
  is_primary boolean NOT NULL DEFAULT false,
  can_pickup boolean NOT NULL DEFAULT false,
  receives_notifications boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, student_id, guardian_user_id)
);

-- 4) Catalogue des frais et frais attribués à chaque élève.
CREATE TABLE IF NOT EXISTS public.school_fee_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  default_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (default_amount >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','CDF')),
  frequency text NOT NULL DEFAULT 'once'
    CHECK (frequency IN ('once','monthly','termly','yearly','custom')),
  academic_year text,
  is_mandatory boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, name, academic_year)
);

CREATE TABLE IF NOT EXISTS public.student_fee_charges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  student_id uuid NOT NULL,
  fee_type_id uuid,
  fee_label text NOT NULL,
  description text,
  amount_due numeric(12,2) NOT NULL CHECK (amount_due >= 0),
  amount_paid numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','CDF')),
  due_date date,
  academic_year text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','partial','paid','waived','cancelled')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (amount_paid <= amount_due OR status = 'waived')
);

-- 5) Dépenses et caisse de l'établissement.
CREATE TABLE IF NOT EXISTS public.school_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  category text NOT NULL,
  description text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','CDF')),
  payment_method text,
  reference text,
  supplier text,
  notes text,
  recorded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6) Notifications privées par compte ou destinées à un groupe de l'école.
CREATE TABLE IF NOT EXISTS public.school_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  recipient_user_id uuid,
  target_role text,
  title text NOT NULL,
  body text NOT NULL,
  notification_type text NOT NULL DEFAULT 'information',
  action_url text,
  read_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (recipient_user_id IS NOT NULL OR target_role IS NOT NULL)
);

-- 7) Horaire hebdomadaire des cours.
CREATE TABLE IF NOT EXISTS public.school_timetable (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  class_id uuid NOT NULL,
  subject_id uuid,
  teacher_id uuid,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  starts_at time NOT NULL,
  ends_at time NOT NULL,
  room_name text,
  academic_year text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);

-- 8) Historique des inscriptions, transferts et changements de classe.
CREATE TABLE IF NOT EXISTS public.student_enrollment_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  student_id uuid NOT NULL,
  school_year_id uuid,
  from_class_id uuid,
  to_class_id uuid,
  event_type text NOT NULL
    CHECK (event_type IN ('admission','promotion','transfer','repeat','withdrawal','reinstatement')),
  event_date date NOT NULL DEFAULT CURRENT_DATE,
  reason text,
  notes text,
  recorded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9) Journal d'audit : trace les actions sans copier les données personnelles.
CREATE TABLE IF NOT EXISTS public.dalzon_audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  school_id uuid NOT NULL,
  actor_user_id uuid,
  actor_role text,
  action text NOT NULL,
  entity_table text NOT NULL,
  entity_id text,
  changed_fields text[] NOT NULL DEFAULT '{}',
  occurred_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

-- 10) Index pour garder de bonnes performances sur le forfait gratuit.
CREATE INDEX IF NOT EXISTS idx_students_school_status
  ON public.students(school_id, enrollment_status);
CREATE INDEX IF NOT EXISTS idx_students_school_admission
  ON public.students(school_id, admission_number);
CREATE INDEX IF NOT EXISTS idx_teachers_school_status
  ON public.teachers(school_id, employment_status);
CREATE INDEX IF NOT EXISTS idx_school_years_school
  ON public.school_years(school_id, start_date DESC);
CREATE INDEX IF NOT EXISTS idx_guardians_student
  ON public.student_guardians(school_id, student_id);
CREATE INDEX IF NOT EXISTS idx_guardians_user
  ON public.student_guardians(guardian_user_id);
CREATE INDEX IF NOT EXISTS idx_fee_types_school
  ON public.school_fee_types(school_id, is_active);
CREATE INDEX IF NOT EXISTS idx_fee_charges_student
  ON public.student_fee_charges(school_id, student_id, academic_year);
CREATE INDEX IF NOT EXISTS idx_expenses_school_date
  ON public.school_expenses(school_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient
  ON public.school_notifications(school_id, recipient_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_timetable_class_day
  ON public.school_timetable(school_id, class_id, weekday, starts_at);
CREATE INDEX IF NOT EXISTS idx_enrollment_student_date
  ON public.student_enrollment_history(school_id, student_id, event_date DESC);
CREATE INDEX IF NOT EXISTS idx_audit_school_date
  ON public.dalzon_audit_logs(school_id, occurred_at DESC);

-- 11) RLS strict sur les NOUVELLES tables. Les données ne sont jamais partagées
-- entre écoles. Les familles ne voient que les enfants qui leur sont associés.
DO $policies$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'school_years','student_guardians','school_fee_types',
    'student_fee_charges','school_expenses','school_notifications',
    'school_timetable','student_enrollment_history','dalzon_audit_logs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END
$policies$;

-- Années scolaires
DROP POLICY IF EXISTS dalzon_school_years_select ON public.school_years;
CREATE POLICY dalzon_school_years_select ON public.school_years
FOR SELECT TO authenticated
USING (school_id::text = public.dalzon_my_school_id());
DROP POLICY IF EXISTS dalzon_school_years_write ON public.school_years;
CREATE POLICY dalzon_school_years_write ON public.school_years
FOR ALL TO authenticated
USING (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction'))
WITH CHECK (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction'));

-- Responsables légaux
DROP POLICY IF EXISTS dalzon_guardians_select ON public.student_guardians;
CREATE POLICY dalzon_guardians_select ON public.student_guardians
FOR SELECT TO authenticated
USING (
  (school_id::text = public.dalzon_my_school_id()
   AND public.dalzon_my_role() IN ('admin','direction','secretariat','teacher'))
  OR guardian_user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.students s
    WHERE s.id = student_guardians.student_id AND s.user_id = auth.uid())
);
DROP POLICY IF EXISTS dalzon_guardians_write ON public.student_guardians;
CREATE POLICY dalzon_guardians_write ON public.student_guardians
FOR ALL TO authenticated
USING (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','secretariat'))
WITH CHECK (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','secretariat'));

-- Types de frais
DROP POLICY IF EXISTS dalzon_fee_types_select ON public.school_fee_types;
CREATE POLICY dalzon_fee_types_select ON public.school_fee_types
FOR SELECT TO authenticated
USING (school_id::text = public.dalzon_my_school_id());
DROP POLICY IF EXISTS dalzon_fee_types_write ON public.school_fee_types;
CREATE POLICY dalzon_fee_types_write ON public.school_fee_types
FOR ALL TO authenticated
USING (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','gestion'))
WITH CHECK (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','gestion'));

-- Frais individuels : famille consulte, comptabilité/admin gère.
DROP POLICY IF EXISTS dalzon_fee_charges_select ON public.student_fee_charges;
CREATE POLICY dalzon_fee_charges_select ON public.student_fee_charges
FOR SELECT TO authenticated
USING (
  (school_id::text = public.dalzon_my_school_id()
   AND public.dalzon_my_role() IN ('admin','direction','secretariat','gestion'))
  OR EXISTS (SELECT 1 FROM public.students s
    WHERE s.id = student_fee_charges.student_id
      AND (s.user_id = auth.uid() OR s.parent_user_id = auth.uid()))
  OR EXISTS (SELECT 1 FROM public.student_guardians g
    WHERE g.student_id = student_fee_charges.student_id
      AND g.guardian_user_id = auth.uid())
);
DROP POLICY IF EXISTS dalzon_fee_charges_write ON public.student_fee_charges;
CREATE POLICY dalzon_fee_charges_write ON public.student_fee_charges
FOR ALL TO authenticated
USING (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','gestion'))
WITH CHECK (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','gestion'));

-- Dépenses : réservées à la direction et à la comptabilité.
DROP POLICY IF EXISTS dalzon_expenses_select ON public.school_expenses;
CREATE POLICY dalzon_expenses_select ON public.school_expenses
FOR SELECT TO authenticated
USING (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','gestion'));
DROP POLICY IF EXISTS dalzon_expenses_write ON public.school_expenses;
CREATE POLICY dalzon_expenses_write ON public.school_expenses
FOR ALL TO authenticated
USING (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','gestion'))
WITH CHECK (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','gestion'));

-- Notifications : le compte lit ses notifications ou celles de son rôle.
DROP POLICY IF EXISTS dalzon_notifications_select ON public.school_notifications;
CREATE POLICY dalzon_notifications_select ON public.school_notifications
FOR SELECT TO authenticated
USING (
  school_id::text = public.dalzon_my_school_id()
  AND (recipient_user_id = auth.uid()
    OR (recipient_user_id IS NULL AND
      (target_role = 'all' OR target_role = public.dalzon_my_role())))
);
DROP POLICY IF EXISTS dalzon_notifications_insert ON public.school_notifications;
CREATE POLICY dalzon_notifications_insert ON public.school_notifications
FOR INSERT TO authenticated
WITH CHECK (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','secretariat'));
DROP POLICY IF EXISTS dalzon_notifications_update ON public.school_notifications;
CREATE POLICY dalzon_notifications_update ON public.school_notifications
FOR UPDATE TO authenticated
USING (school_id::text = public.dalzon_my_school_id()
  AND (recipient_user_id = auth.uid()
    OR public.dalzon_my_role() IN ('admin','direction')))
WITH CHECK (school_id::text = public.dalzon_my_school_id()
  AND (recipient_user_id = auth.uid()
    OR public.dalzon_my_role() IN ('admin','direction')));

-- Horaire : toute l'école peut consulter, administration gère.
DROP POLICY IF EXISTS dalzon_timetable_select ON public.school_timetable;
CREATE POLICY dalzon_timetable_select ON public.school_timetable
FOR SELECT TO authenticated
USING (school_id::text = public.dalzon_my_school_id());
DROP POLICY IF EXISTS dalzon_timetable_write ON public.school_timetable;
CREATE POLICY dalzon_timetable_write ON public.school_timetable
FOR ALL TO authenticated
USING (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','secretariat'))
WITH CHECK (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','secretariat'));

-- Historique d'inscription : visible par l'école et la famille concernée.
DROP POLICY IF EXISTS dalzon_enrollment_history_select ON public.student_enrollment_history;
CREATE POLICY dalzon_enrollment_history_select ON public.student_enrollment_history
FOR SELECT TO authenticated
USING (
  (school_id::text = public.dalzon_my_school_id()
   AND public.dalzon_my_role() IN ('admin','direction','secretariat'))
  OR EXISTS (SELECT 1 FROM public.students s
    WHERE s.id = student_enrollment_history.student_id
      AND (s.user_id = auth.uid() OR s.parent_user_id = auth.uid()))
);
DROP POLICY IF EXISTS dalzon_enrollment_history_write ON public.student_enrollment_history;
CREATE POLICY dalzon_enrollment_history_write ON public.student_enrollment_history
FOR ALL TO authenticated
USING (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','secretariat'))
WITH CHECK (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','secretariat'));

-- Journal : seule direction/admin lit ; aucune écriture directe côté navigateur.
DROP POLICY IF EXISTS dalzon_audit_select ON public.dalzon_audit_logs;
CREATE POLICY dalzon_audit_select ON public.dalzon_audit_logs
FOR SELECT TO authenticated
USING (school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction'));

-- 12) Audit automatique : conserve seulement les noms des champs modifiés,
-- jamais les anciennes/nouvelles valeurs personnelles.
CREATE OR REPLACE FUNCTION public.dalzon_write_audit_log()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $audit$
DECLARE
  old_row jsonb := '{}'::jsonb;
  new_row jsonb := '{}'::jsonb;
  school_uuid uuid;
  entity_key text;
  changed text[] := ARRAY[]::text[];
  field_name text;
BEGIN
  IF TG_OP IN ('UPDATE','DELETE') THEN old_row := to_jsonb(OLD); END IF;
  IF TG_OP IN ('INSERT','UPDATE') THEN new_row := to_jsonb(NEW); END IF;

  school_uuid := COALESCE(
    NULLIF(new_row->>'school_id','')::uuid,
    NULLIF(old_row->>'school_id','')::uuid
  );
  entity_key := COALESCE(new_row->>'id', old_row->>'id');

  IF TG_OP = 'INSERT' THEN
    SELECT array_agg(key_name) INTO changed FROM jsonb_object_keys(new_row) AS keys(key_name);
  ELSIF TG_OP = 'DELETE' THEN
    SELECT array_agg(key_name) INTO changed FROM jsonb_object_keys(old_row) AS keys(key_name);
  ELSE
    FOR field_name IN SELECT jsonb_object_keys(new_row)
    LOOP
      IF old_row->field_name IS DISTINCT FROM new_row->field_name THEN
        changed := array_append(changed, field_name);
      END IF;
    END LOOP;
  END IF;

  IF school_uuid IS NOT NULL THEN
    INSERT INTO public.dalzon_audit_logs
      (school_id, actor_user_id, actor_role, action, entity_table,
       entity_id, changed_fields, metadata)
    VALUES
      (school_uuid, auth.uid(), public.dalzon_my_role(), lower(TG_OP),
       TG_TABLE_NAME, entity_key, COALESCE(changed, ARRAY[]::text[]),
       jsonb_build_object('source','database_trigger'));
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$audit$;

REVOKE ALL ON FUNCTION public.dalzon_write_audit_log() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS dalzon_audit_school_years ON public.school_years;
CREATE TRIGGER dalzon_audit_school_years AFTER INSERT OR UPDATE OR DELETE ON public.school_years
FOR EACH ROW EXECUTE FUNCTION public.dalzon_write_audit_log();
DROP TRIGGER IF EXISTS dalzon_audit_fee_types ON public.school_fee_types;
CREATE TRIGGER dalzon_audit_fee_types AFTER INSERT OR UPDATE OR DELETE ON public.school_fee_types
FOR EACH ROW EXECUTE FUNCTION public.dalzon_write_audit_log();
DROP TRIGGER IF EXISTS dalzon_audit_fee_charges ON public.student_fee_charges;
CREATE TRIGGER dalzon_audit_fee_charges AFTER INSERT OR UPDATE OR DELETE ON public.student_fee_charges
FOR EACH ROW EXECUTE FUNCTION public.dalzon_write_audit_log();
DROP TRIGGER IF EXISTS dalzon_audit_expenses ON public.school_expenses;
CREATE TRIGGER dalzon_audit_expenses AFTER INSERT OR UPDATE OR DELETE ON public.school_expenses
FOR EACH ROW EXECUTE FUNCTION public.dalzon_write_audit_log();
DROP TRIGGER IF EXISTS dalzon_audit_guardians ON public.student_guardians;
CREATE TRIGGER dalzon_audit_guardians AFTER INSERT OR UPDATE OR DELETE ON public.student_guardians
FOR EACH ROW EXECUTE FUNCTION public.dalzon_write_audit_log();

-- Grants SQL explicites ; RLS reste la barrière réelle.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_years TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_guardians TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_fee_types TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_fee_charges TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_expenses TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.school_notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_timetable TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_enrollment_history TO authenticated;
GRANT SELECT ON public.dalzon_audit_logs TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.dalzon_audit_logs_id_seq TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- CONTRÔLE APRÈS EXÉCUTION :
-- SELECT tablename, rowsecurity FROM pg_tables
-- WHERE schemaname='public' AND tablename IN
-- ('school_years','student_guardians','school_fee_types','student_fee_charges',
--  'school_expenses','school_notifications','school_timetable',
--  'student_enrollment_history','dalzon_audit_logs')
-- ORDER BY tablename;
