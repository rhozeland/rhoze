DROP POLICY IF EXISTS "Brand profiles are public" ON public.brand_profiles;
CREATE POLICY "Visitors read public brands" ON public.brand_profiles FOR SELECT TO anon
USING (
  EXISTS (SELECT 1 FROM public.releases r WHERE r.status = 'published' AND (r.user_id = brand_profiles.user_id OR public.rz_slugify(r.creator_name) = brand_profiles.slug))
  OR EXISTS (SELECT 1 FROM public.creator_directory c WHERE c.approved = true AND c.is_public = true AND c.account_kind = 'brand' AND c.user_id = brand_profiles.user_id)
);
CREATE POLICY "Accounts read own or public brands" ON public.brand_profiles FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR EXISTS (SELECT 1 FROM public.releases r WHERE r.status = 'published' AND (r.user_id = brand_profiles.user_id OR public.rz_slugify(r.creator_name) = brand_profiles.slug))
  OR EXISTS (SELECT 1 FROM public.creator_directory c WHERE c.approved = true AND c.is_public = true AND c.account_kind = 'brand' AND c.user_id = brand_profiles.user_id)
);
CREATE INDEX IF NOT EXISTS brand_profiles_user_id_idx ON public.brand_profiles (user_id);