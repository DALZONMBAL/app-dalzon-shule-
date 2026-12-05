-- DALZON SHULE — integrity checks and teacher grade permissions
-- Additive and non-destructive: existing rows are not deleted or rewritten.
-- Run after 20261105_dalzon_roles_and_rls.sql and the school table repairs.

-- Keep the assignment table available even on installations where the
-- national-program migration was only partially applied.
CREATE TABLE IF NOT EXISTS public.teacher_class_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  class_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, class_id, subject_id, teacher_id)
);

ALTER TABLE public.teacher_class_subjects
  ADD COLUMN IF NOT EXISTS school_id uuid,
  ADD COLUMN IF NOT EXISTS class_id uuid,
  ADD COLUMN IF NOT EXISTS subject_id uuid,
  ADD COLUMN IF NOT EXISTS teacher_id uuid,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS dalzon_tcs_teacher_class_subject_idx
  ON public.teacher_class_subjects (school_id, teacher_id, class_id, subject_id);

ALTER TABLE public.teacher_class_subjects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS dalzon_teacher_class_subjects_select ON public.teacher_class_subjects;
CREATE POLICY dalzon_teacher_class_subjects_select
ON public.teacher_class_subjects FOR SELECT TO authenticated
USING (
  school_id::text = public.dalzon_my_school_id()
  AND (
    public.dalzon_my_role() IN ('admin','direction','secretariat')
    OR EXISTS (
      SELECT 1 FROM public.teachers t
      WHERE t.id = teacher_class_subjects.teacher_id
        AND t.user_id = auth.uid()
        AND t.school_id::text = public.dalzon_my_school_id()
    )
  )
);

DROP POLICY IF EXISTS dalzon_teacher_class_subjects_manage ON public.teacher_class_subjects;
CREATE POLICY dalzon_teacher_class_subjects_manage
ON public.teacher_class_subjects FOR ALL TO authenticated
USING (
  school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','secretariat')
)
WITH CHECK (
  school_id::text = public.dalzon_my_school_id()
  AND public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND EXISTS (
    SELECT 1 FROM public.classes c
    WHERE c.id = teacher_class_subjects.class_id
      AND c.school_id::text = teacher_class_subjects.school_id::text
  )
  AND EXISTS (
    SELECT 1 FROM public.teachers t
    WHERE t.id = teacher_class_subjects.teacher_id
      AND t.school_id::text = teacher_class_subjects.school_id::text
  )
  AND EXISTS (
    SELECT 1 FROM public.subjects s
    WHERE s.id = teacher_class_subjects.subject_id
      AND s.school_id::text = teacher_class_subjects.school_id::text
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_class_subjects TO authenticated;

-- Basic school/class isolation. Read access is limited to the user's school;
-- administrative writes cannot move a class into another school.
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS dalzon_schools_select ON public.schools;
CREATE POLICY dalzon_schools_select
ON public.schools FOR SELECT TO authenticated
USING (id::text = public.dalzon_my_school_id());

DROP POLICY IF EXISTS dalzon_schools_update ON public.schools;
CREATE POLICY dalzon_schools_update
ON public.schools FOR UPDATE TO authenticated
USING (
  public.dalzon_my_role() IN ('admin','direction')
  AND id::text = public.dalzon_my_school_id()
)
WITH CHECK (
  public.dalzon_my_role() IN ('admin','direction')
  AND id::text = public.dalzon_my_school_id()
);

ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS dalzon_classes_select ON public.classes;
CREATE POLICY dalzon_classes_select
ON public.classes FOR SELECT TO authenticated
USING (school_id::text = public.dalzon_my_school_id());

DROP POLICY IF EXISTS dalzon_classes_insert ON public.classes;
CREATE POLICY dalzon_classes_insert
ON public.classes FOR INSERT TO authenticated
WITH CHECK (
  public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND school_id::text = public.dalzon_my_school_id()
  AND (
    teacher_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.teachers t
      WHERE t.id = classes.teacher_id
        AND t.school_id::text = classes.school_id::text
    )
  )
);

DROP POLICY IF EXISTS dalzon_classes_update ON public.classes;
CREATE POLICY dalzon_classes_update
ON public.classes FOR UPDATE TO authenticated
USING (
  public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND school_id::text = public.dalzon_my_school_id()
)
WITH CHECK (
  public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND school_id::text = public.dalzon_my_school_id()
  AND (
    teacher_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.teachers t
      WHERE t.id = classes.teacher_id
        AND t.school_id::text = classes.school_id::text
    )
  )
);

DROP POLICY IF EXISTS dalzon_classes_delete ON public.classes;
CREATE POLICY dalzon_classes_delete
ON public.classes FOR DELETE TO authenticated
USING (
  public.dalzon_my_role() IN ('admin','direction')
  AND school_id::text = public.dalzon_my_school_id()
);

-- Attendance follows the same explicit teaching assignments.
DROP POLICY IF EXISTS dalzon_attendance_select ON public.attendance;
CREATE POLICY dalzon_attendance_select
ON public.attendance FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = attendance.student_id
      AND (
        (
          public.dalzon_my_role() IN ('admin','direction','secretariat','gestion')
          AND s.school_id::text = public.dalzon_my_school_id()
        )
        OR s.user_id = auth.uid()
        OR s.parent_user_id = auth.uid()
        OR (
          public.dalzon_my_role() = 'teacher'
          AND EXISTS (
            SELECT 1
            FROM public.teacher_class_subjects tcs
            JOIN public.teachers t ON t.id = tcs.teacher_id
            WHERE t.user_id = auth.uid()
              AND tcs.school_id::text = s.school_id::text
              AND tcs.class_id = s.class_id
          )
        )
      )
  )
);

DROP POLICY IF EXISTS dalzon_attendance_insert ON public.attendance;
CREATE POLICY dalzon_attendance_insert
ON public.attendance FOR INSERT TO authenticated
WITH CHECK (
  public.dalzon_my_role() IN ('admin','direction','secretariat','teacher')
  AND EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = attendance.student_id
      AND s.school_id::text = public.dalzon_my_school_id()
      AND (
        attendance.class_id IS NULL
        OR (
          attendance.class_id = s.class_id
          AND EXISTS (
            SELECT 1 FROM public.classes c
            WHERE c.id = attendance.class_id
              AND c.school_id::text = s.school_id::text
          )
        )
      )
      AND (
        public.dalzon_my_role() <> 'teacher'
        OR EXISTS (
          SELECT 1
          FROM public.teacher_class_subjects tcs
          JOIN public.teachers t ON t.id = tcs.teacher_id
          WHERE t.user_id = auth.uid()
            AND tcs.school_id::text = s.school_id::text
            AND tcs.class_id = s.class_id
        )
      )
  )
);

-- The program-application function is an internal helper called by the
-- SECURITY DEFINER trigger and refresh function, not a public RPC endpoint.
DO $$
BEGIN
  IF to_regprocedure('public.dalzon_apply_program_to_class(uuid)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.dalzon_apply_program_to_class(uuid) FROM PUBLIC';
    EXECUTE 'REVOKE ALL ON FUNCTION public.dalzon_apply_program_to_class(uuid) FROM anon';
    EXECUTE 'REVOKE ALL ON FUNCTION public.dalzon_apply_program_to_class(uuid) FROM authenticated';
  END IF;
END $$;


-- Student records must reference a class in the same school.
DROP POLICY IF EXISTS dalzon_students_insert ON public.students;
CREATE POLICY dalzon_students_insert
ON public.students FOR INSERT TO authenticated
WITH CHECK (
  public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND school_id::text = public.dalzon_my_school_id()
  AND (
    class_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = students.class_id
        AND c.school_id::text = students.school_id::text
    )
  )
);

DROP POLICY IF EXISTS dalzon_students_update ON public.students;
CREATE POLICY dalzon_students_update
ON public.students FOR UPDATE TO authenticated
USING (
  public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND school_id::text = public.dalzon_my_school_id()
)
WITH CHECK (
  public.dalzon_my_role() IN ('admin','direction','secretariat')
  AND school_id::text = public.dalzon_my_school_id()
  AND (
    class_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = students.class_id
        AND c.school_id::text = students.school_id::text
    )
  )
);

-- Students: teacher visibility follows explicit class/subject assignments,
-- while retaining the legacy classes.teacher_id assignment.
DROP POLICY IF EXISTS dalzon_students_select ON public.students;
CREATE POLICY dalzon_students_select
ON public.students FOR SELECT TO authenticated
USING (
  (
    public.dalzon_my_role() IN ('admin','direction','secretariat','gestion')
    AND school_id::text = public.dalzon_my_school_id()
  )
  OR user_id = auth.uid()
  OR parent_user_id = auth.uid()
  OR (
    public.dalzon_my_role() = 'teacher'
    AND school_id::text = public.dalzon_my_school_id()
    AND (
      EXISTS (
        SELECT 1 FROM public.teachers t
        JOIN public.classes c ON c.teacher_id = t.id
        WHERE t.user_id = auth.uid()
          AND t.school_id::text = students.school_id::text
          AND c.id = students.class_id
      )
      OR EXISTS (
        SELECT 1
        FROM public.teacher_class_subjects tcs
        JOIN public.teachers t ON t.id = tcs.teacher_id
        WHERE t.user_id = auth.uid()
          AND tcs.school_id::text = students.school_id::text
          AND tcs.class_id = students.class_id
      )
    )
  )
);

-- Grade reads/inserts/updates now agree with the assignments shown in the UI.
DROP POLICY IF EXISTS dalzon_grades_select ON public.grades;
CREATE POLICY dalzon_grades_select
ON public.grades FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = grades.student_id
      AND (
        (
          public.dalzon_my_role() IN ('admin','direction','secretariat','gestion')
          AND s.school_id::text = public.dalzon_my_school_id()
        )
        OR s.user_id = auth.uid()
        OR s.parent_user_id = auth.uid()
        OR (
          public.dalzon_my_role() = 'teacher'
          AND (
            EXISTS (
              SELECT 1 FROM public.teachers t
              JOIN public.classes c ON c.teacher_id = t.id
              WHERE t.user_id = auth.uid()
                AND t.school_id::text = s.school_id::text
                AND c.id = s.class_id
            )
            OR EXISTS (
              SELECT 1
              FROM public.teacher_class_subjects tcs
              JOIN public.teachers t ON t.id = tcs.teacher_id
              WHERE t.user_id = auth.uid()
                AND tcs.school_id::text = s.school_id::text
                AND tcs.class_id = s.class_id
                AND tcs.subject_id = grades.subject_id
            )
          )
        )
      )
  )
);

DROP POLICY IF EXISTS dalzon_grades_insert ON public.grades;
CREATE POLICY dalzon_grades_insert
ON public.grades FOR INSERT TO authenticated
WITH CHECK (
  public.dalzon_my_role() IN ('admin','direction','teacher')
  AND EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = grades.student_id
      AND s.school_id::text = public.dalzon_my_school_id()
      AND EXISTS (
        SELECT 1 FROM public.subjects su
        WHERE su.id = grades.subject_id
          AND su.school_id::text = s.school_id::text
      )
      AND (
        public.dalzon_my_role() IN ('admin','direction')
        OR (
          public.dalzon_my_role() = 'teacher'
          AND (
            EXISTS (
              SELECT 1 FROM public.teachers t
              JOIN public.classes c ON c.teacher_id = t.id
              WHERE t.user_id = auth.uid()
                AND t.school_id::text = s.school_id::text
                AND c.id = s.class_id
            )
            OR EXISTS (
              SELECT 1
              FROM public.teacher_class_subjects tcs
              JOIN public.teachers t ON t.id = tcs.teacher_id
              WHERE t.user_id = auth.uid()
                AND tcs.school_id::text = s.school_id::text
                AND tcs.class_id = s.class_id
                AND tcs.subject_id = grades.subject_id
            )
          )
        )
      )
  )
);

DROP POLICY IF EXISTS dalzon_grades_update ON public.grades;
CREATE POLICY dalzon_grades_update
ON public.grades FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = grades.student_id
      AND s.school_id::text = public.dalzon_my_school_id()
      AND EXISTS (
        SELECT 1 FROM public.subjects su
        WHERE su.id = grades.subject_id
          AND su.school_id::text = s.school_id::text
      )
      AND (
        public.dalzon_my_role() IN ('admin','direction')
        OR (
          public.dalzon_my_role() = 'teacher'
          AND EXISTS (
            SELECT 1
            FROM public.teacher_class_subjects tcs
            JOIN public.teachers t ON t.id = tcs.teacher_id
            WHERE t.user_id = auth.uid()
              AND tcs.school_id::text = s.school_id::text
              AND tcs.class_id = s.class_id
              AND tcs.subject_id = grades.subject_id
          )
        )
      )
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = grades.student_id
      AND s.school_id::text = public.dalzon_my_school_id()
      AND EXISTS (
        SELECT 1 FROM public.subjects su
        WHERE su.id = grades.subject_id
          AND su.school_id::text = s.school_id::text
      )
      AND (
        public.dalzon_my_role() IN ('admin','direction')
        OR (
          public.dalzon_my_role() = 'teacher'
          AND EXISTS (
            SELECT 1
            FROM public.teacher_class_subjects tcs
            JOIN public.teachers t ON t.id = tcs.teacher_id
            WHERE t.user_id = auth.uid()
              AND tcs.school_id::text = s.school_id::text
              AND tcs.class_id = s.class_id
              AND tcs.subject_id = grades.subject_id
          )
        )
      )
  )
);

-- Add missing foreign keys only when both columns exist and have compatible
-- PostgreSQL types. NOT VALID preserves legacy rows but protects new writes.
DO $$
DECLARE
  rel record;
  child_type text;
  parent_type text;
BEGIN
  FOR rel IN
    SELECT * FROM (VALUES
      ('profiles','school_id','schools','id','dalzon_fk_profiles_school'),
      ('classes','school_id','schools','id','dalzon_fk_classes_school'),
      ('classes','teacher_id','teachers','id','dalzon_fk_classes_teacher'),
      ('courses','school_id','schools','id','dalzon_fk_courses_school'),
      ('courses','class_id','classes','id','dalzon_fk_courses_class'),
      ('courses','subject_id','subjects','id','dalzon_fk_courses_subject'),
      ('courses','teacher_id','teachers','id','dalzon_fk_courses_teacher'),
      ('students','school_id','schools','id','dalzon_fk_students_school'),
      ('students','class_id','classes','id','dalzon_fk_students_class'),
      ('students','user_id','profiles','id','dalzon_fk_students_user'),
      ('students','parent_user_id','profiles','id','dalzon_fk_students_parent'),
      ('teachers','school_id','schools','id','dalzon_fk_teachers_school'),
      ('teachers','user_id','profiles','id','dalzon_fk_teachers_user'),
      ('subjects','school_id','schools','id','dalzon_fk_subjects_school'),
      ('documents','school_id','schools','id','dalzon_fk_documents_school'),
      ('events','school_id','schools','id','dalzon_fk_events_school'),
      ('grades','school_id','schools','id','dalzon_fk_grades_school'),
      ('grades','student_id','students','id','dalzon_fk_grades_student'),
      ('grades','subject_id','subjects','id','dalzon_fk_grades_subject'),
      ('attendance','school_id','schools','id','dalzon_fk_attendance_school'),
      ('attendance','student_id','students','id','dalzon_fk_attendance_student'),
      ('attendance','class_id','classes','id','dalzon_fk_attendance_class'),
      ('attendance','recorded_by','profiles','id','dalzon_fk_attendance_recorder'),
      ('payments','school_id','schools','id','dalzon_fk_payments_school'),
      ('payments','student_id','students','id','dalzon_fk_payments_student'),
      ('teacher_class_subjects','school_id','schools','id','dalzon_fk_tcs_school'),
      ('teacher_class_subjects','class_id','classes','id','dalzon_fk_tcs_class'),
      ('teacher_class_subjects','subject_id','subjects','id','dalzon_fk_tcs_subject'),
      ('teacher_class_subjects','teacher_id','teachers','id','dalzon_fk_tcs_teacher'),
      ('bulletin_class_subjects','school_id','schools','id','dalzon_fk_bcs_school'),
      ('bulletin_class_subjects','class_id','classes','id','dalzon_fk_bcs_class'),
      ('bulletin_class_subjects','subject_id','subjects','id','dalzon_fk_bcs_subject'),
      ('bulletin_student_assessments','school_id','schools','id','dalzon_fk_bsa_school'),
      ('bulletin_student_assessments','student_id','students','id','dalzon_fk_bsa_student'),
      ('bulletin_school_settings','school_id','schools','id','dalzon_fk_bss_school')
    ) AS x(child_table, child_column, parent_table, parent_column, constraint_name)
  LOOP
    IF to_regclass(format('public.%I', rel.child_table)) IS NULL
       OR to_regclass(format('public.%I', rel.parent_table)) IS NULL THEN
      CONTINUE;
    END IF;

    SELECT udt_name INTO child_type
    FROM information_schema.columns
    WHERE table_schema='public' AND table_name=rel.child_table AND column_name=rel.child_column;

    SELECT udt_name INTO parent_type
    FROM information_schema.columns
    WHERE table_schema='public' AND table_name=rel.parent_table AND column_name=rel.parent_column;

    IF child_type IS NULL OR parent_type IS NULL OR child_type <> parent_type THEN
      RAISE NOTICE 'Relation ignorée (colonne absente ou types incompatibles): %.% -> %.%',
        rel.child_table, rel.child_column, rel.parent_table, rel.parent_column;
      CONTINUE;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conrelid = to_regclass(format('public.%I', rel.child_table))
        AND conname = rel.constraint_name
    ) THEN
      BEGIN
        EXECUTE format(
          'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.%I (%I) NOT VALID',
          rel.child_table, rel.constraint_name, rel.child_column, rel.parent_table, rel.parent_column
        );
        RAISE NOTICE 'Relation ajoutée: %.% -> %.%',
          rel.child_table, rel.child_column, rel.parent_table, rel.parent_column;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Relation non ajoutée %.% -> %.% : %',
          rel.child_table, rel.child_column, rel.parent_table, rel.parent_column, SQLERRM;
      END;
    END IF;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
