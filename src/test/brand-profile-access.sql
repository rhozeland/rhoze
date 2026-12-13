-- Read-only regression check: all results must be true.
SELECT
  EXISTS (SELECT 1 FROM pg_class WHERE oid = 'public.brand_profiles'::regclass
    AND relrowsecurity) AS brand_row_protection_enabled,
  NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
    AND tablename = 'brand_profiles' AND cmd IN ('SELECT', 'ALL')
    AND (qual IS NULL OR qual = 'true')) AS no_unrestricted_brand_reads,
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
    AND tablename = 'brand_profiles' AND roles = ARRAY['anon']::name[]
    AND cmd = 'SELECT' AND qual LIKE '%published%'
    AND qual LIKE '%approved%' AND qual LIKE '%is_public%') AS public_brands_remain_readable,
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
    AND tablename = 'brand_profiles' AND roles = ARRAY['authenticated']::name[]
    AND cmd = 'SELECT' AND qual LIKE '%user_id = ( SELECT auth.uid()%')
    AS owners_can_read_unpublished_details;