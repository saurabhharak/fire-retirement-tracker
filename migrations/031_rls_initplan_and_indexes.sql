-- Optional performance migration (DB-01 + §7 Optional B)
-- Apply manually via Supabase SQL Editor; do NOT auto-apply.

-- 1. Composite index matching income_svc.py ORDER BY year DESC, month DESC
CREATE INDEX IF NOT EXISTS idx_income_entries_user_year_month
  ON public.income_entries (user_id, year DESC, month DESC);

-- 2. Wrap bare auth.uid() calls in RLS policies as (select auth.uid())
--    so Postgres evaluates auth.uid() once per statement (initplan) instead of per row.
DO $$
DECLARE
  pol RECORD;
  new_qual TEXT;
  new_check TEXT;
  stmt TEXT;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        (qual IS NOT NULL AND qual ~ 'auth\.uid\(\)' AND qual !~* '\(\s*select\s+auth\.uid\(\)\s*\)')
        OR
        (with_check IS NOT NULL AND with_check ~ 'auth\.uid\(\)' AND with_check !~* '\(\s*select\s+auth\.uid\(\)\s*\)')
      )
  LOOP
    new_qual := CASE
      WHEN pol.qual IS NOT NULL
      THEN regexp_replace(pol.qual, 'auth\.uid\(\)', '(SELECT auth.uid())', 'gi')
      ELSE NULL
    END;
    new_check := CASE
      WHEN pol.with_check IS NOT NULL
      THEN regexp_replace(pol.with_check, 'auth\.uid\(\)', '(SELECT auth.uid())', 'gi')
      ELSE NULL
    END;

    stmt := format('ALTER POLICY %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    IF new_qual IS NOT NULL THEN
      stmt := stmt || format(' USING (%s)', new_qual);
    END IF;
    IF new_check IS NOT NULL THEN
      stmt := stmt || format(' WITH CHECK (%s)', new_check);
    END IF;
    EXECUTE stmt;
  END LOOP;
END $$;
