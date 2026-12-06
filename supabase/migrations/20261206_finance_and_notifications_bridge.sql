-- DALZON SHULE — Connexion SQL de la gestion financière et des notifications
-- Migration additive et réexécutable : aucune donnée existante n'est supprimée.
BEGIN;

-- Gestion financière : catalogue des frais et dépenses de l'établissement.
CREATE TABLE IF NOT EXISTS public.school_fee_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  default_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (default_amount >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','CDF')),
  frequency text NOT NULL DEFAULT 'once' CHECK (frequency IN ('once','monthly','termly','yearly','custom')),
  academic_year text,
  is_mandatory boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, name, academic_year)
);

ALTER TABLE public.school_fee_types
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS default_amount numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS frequency text NOT NULL DEFAULT 'once',
  ADD COLUMN IF NOT EXISTS academic_year text,
  ADD COLUMN IF NOT EXISTS is_mandatory boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS created_by uuid,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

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

ALTER TABLE public.school_expenses
  ADD COLUMN IF NOT EXISTS expense_date date NOT NULL DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS amount numeric(12,2),
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS reference text,
  ADD COLUMN IF NOT EXISTS supplier text,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS recorded_by uuid,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Notifications individuelles ou destinées à un rôle / à toute l'école.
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

ALTER TABLE public.school_notifications
  ADD COLUMN IF NOT EXISTS recipient_user_id uuid,
  ADD COLUMN IF NOT EXISTS target_role text,
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS body text,
  ADD COLUMN IF NOT EXISTS notification_type text NOT NULL DEFAULT 'information',
  ADD COLUMN IF NOT EXISTS action_url text,
  ADD COLUMN IF NOT EXISTS read_at timestamptz,
  ADD COLUMN IF NOT EXISTS created_by uuid,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

-- Suivi de lecture par utilisateur : une notification de groupe ne partage pas son statut lu.
CREATE TABLE IF NOT EXISTS public.school_notification_reads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id uuid NOT NULL REFERENCES public.school_notifications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (notification_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_dalzon_fee_types_school
  ON public.school_fee_types(school_id, is_active, academic_year);
CREATE INDEX IF NOT EXISTS idx_dalzon_expenses_school_date
  ON public.school_expenses(school_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_dalzon_notifications_recipient
  ON public.school_notifications(school_id, recipient_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dalzon_notifications_role
  ON public.school_notifications(school_id, target_role, created_at DESC);

ALTER TABLE public.school_fee_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_notification_reads ENABLE ROW LEVEL SECURITY;

-- Frais : visibles dans l'école ; gestion réservée à direction/comptabilité.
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

-- Dépenses : direction et comptabilité uniquement.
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

-- Une personne ne voit que ses notifications ou celles de son rôle dans son école.
DROP POLICY IF EXISTS dalzon_notifications_select ON public.school_notifications;
CREATE POLICY dalzon_notifications_select ON public.school_notifications
FOR SELECT TO authenticated
USING (
  school_id::text = public.dalzon_my_school_id()
  AND (
    recipient_user_id = auth.uid()
    OR (recipient_user_id IS NULL AND
      (target_role = 'all' OR target_role = public.dalzon_my_role()))
  )
);

DROP POLICY IF EXISTS dalzon_notifications_insert ON public.school_notifications;
CREATE POLICY dalzon_notifications_insert ON public.school_notifications
FOR INSERT TO authenticated
WITH CHECK (
  school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND (created_by IS NULL OR created_by = auth.uid())
  AND (recipient_user_id IS NOT NULL OR target_role IN ('all','direction','secretariat','teacher','student','parent','gestion'))
);

DROP POLICY IF EXISTS dalzon_notifications_update ON public.school_notifications;
CREATE POLICY dalzon_notifications_update ON public.school_notifications
FOR UPDATE TO authenticated
USING (
  school_id::text = public.dalzon_my_school_id()
  AND (recipient_user_id = auth.uid() OR public.dalzon_my_role() IN ('admin','direction'))
)
WITH CHECK (
  school_id::text = public.dalzon_my_school_id()
  AND (recipient_user_id = auth.uid() OR public.dalzon_my_role() IN ('admin','direction'))
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_fee_types TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_expenses TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.school_notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.school_notification_reads TO authenticated;

DROP POLICY IF EXISTS dalzon_notification_reads_select ON public.school_notification_reads;
CREATE POLICY dalzon_notification_reads_select ON public.school_notification_reads
FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS dalzon_notification_reads_insert ON public.school_notification_reads;
CREATE POLICY dalzon_notification_reads_insert ON public.school_notification_reads
FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.school_notifications n
    WHERE n.id = notification_id
      AND n.school_id::text = public.dalzon_my_school_id()
  )
);

DROP POLICY IF EXISTS dalzon_notification_reads_update ON public.school_notification_reads;
CREATE POLICY dalzon_notification_reads_update ON public.school_notification_reads
FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());


NOTIFY pgrst, 'reload schema';
COMMIT;
