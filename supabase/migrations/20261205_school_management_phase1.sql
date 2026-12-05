-- DALZON SHULE — Phase 1 school management foundation
-- Safe additive migration: keeps existing records and does not replace tables.

ALTER TABLE IF EXISTS public.grades
  ADD COLUMN IF NOT EXISTS school_id uuid,
  ADD COLUMN IF NOT EXISTS coefficient numeric(8,2) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS max_score numeric(8,2) NOT NULL DEFAULT 20,
  ADD COLUMN IF NOT EXISTS period_number integer,
  ADD COLUMN IF NOT EXISTS evaluation_type text,
  ADD COLUMN IF NOT EXISTS academic_year text;

ALTER TABLE IF EXISTS public.schools
  ADD COLUMN IF NOT EXISTS short_name text,
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS province_educationnelle text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS commune text,
  ADD COLUMN IF NOT EXISTS school_code text,
  ADD COLUMN IF NOT EXISTS current_academic_year text;

ALTER TABLE IF EXISTS public.students
  ADD COLUMN IF NOT EXISTS date_of_birth date,
  ADD COLUMN IF NOT EXISTS sex text,
  ADD COLUMN IF NOT EXISTS birth_place text,
  ADD COLUMN IF NOT EXISTS photo_url text;

ALTER TABLE IF EXISTS public.payments
  ADD COLUMN IF NOT EXISTS school_id uuid,
  ADD COLUMN IF NOT EXISTS receipt_number text,
  ADD COLUMN IF NOT EXISTS fee_label text,
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS reference text,
  ADD COLUMN IF NOT EXISTS paid_at timestamptz;

ALTER TABLE IF EXISTS public.attendance
  ADD COLUMN IF NOT EXISTS school_id uuid,
  ADD COLUMN IF NOT EXISTS note text,
  ADD COLUMN IF NOT EXISTS class_id uuid,
  ADD COLUMN IF NOT EXISTS recorded_by uuid;

-- Indexes are created only when the underlying columns exist.
-- This keeps the migration compatible with older installations whose
-- payments/attendance tables use different timestamp or date column names.
DO $$
BEGIN
  IF to_regclass('public.grades') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='grades' AND column_name='school_id')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='grades' AND column_name='student_id')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='grades' AND column_name='academic_year') THEN
    CREATE INDEX IF NOT EXISTS idx_grades_school_student_year
      ON public.grades (school_id, student_id, academic_year);
  END IF;

  IF to_regclass('public.attendance') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='attendance' AND column_name='school_id')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='attendance' AND column_name='student_id')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='attendance' AND column_name='date') THEN
    CREATE INDEX IF NOT EXISTS idx_attendance_school_student_date
      ON public.attendance (school_id, student_id, date);
  END IF;

  IF to_regclass('public.payments') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='payments' AND column_name='school_id')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='payments' AND column_name='student_id')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='payments' AND column_name='created_at') THEN
    CREATE INDEX IF NOT EXISTS idx_payments_school_student_created
      ON public.payments (school_id, student_id, created_at);
  END IF;

  IF to_regclass('public.payments') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='payments' AND column_name='school_id')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='payments' AND column_name='receipt_number') THEN
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_school_receipt_number
      ON public.payments (school_id, receipt_number)
      WHERE receipt_number IS NOT NULL;
  END IF;
END $$;

-- Public read access for school logos; only authenticated school admins/direction
-- can upload or modify a logo inside their own school folder.
INSERT INTO storage.buckets (id, name, public)
VALUES ('school-logos', 'school-logos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "School logos are publicly readable" ON storage.objects;
CREATE POLICY "School logos are publicly readable"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'school-logos');

DROP POLICY IF EXISTS "School admins upload their own logo" ON storage.objects;
CREATE POLICY "School admins upload their own logo"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'school-logos'
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.school_id::text = (storage.foldername(name))[1]
        AND lower(coalesce(p.role, '')) IN ('admin', 'direction')
    )
  );

DROP POLICY IF EXISTS "School admins update their own logo" ON storage.objects;
CREATE POLICY "School admins update their own logo"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'school-logos'
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.school_id::text = (storage.foldername(name))[1]
        AND lower(coalesce(p.role, '')) IN ('admin', 'direction')
    )
  )
  WITH CHECK (
    bucket_id = 'school-logos'
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.school_id::text = (storage.foldername(name))[1]
        AND lower(coalesce(p.role, '')) IN ('admin', 'direction')
    )
  );

DROP POLICY IF EXISTS "School admins delete their own logo" ON storage.objects;
CREATE POLICY "School admins delete their own logo"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'school-logos'
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.school_id::text = (storage.foldername(name))[1]
        AND lower(coalesce(p.role, '')) IN ('admin', 'direction')
    )
  );
