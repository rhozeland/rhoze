CREATE OR REPLACE FUNCTION public.is_release_owner(_release_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.releases r
    WHERE r.id = _release_id AND r.user_id IS NOT NULL AND r.user_id = auth.uid()
  )
$$;
REVOKE EXECUTE ON FUNCTION public.is_release_owner(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_release_owner(uuid) TO authenticated, service_role;

CREATE TABLE public.distribution_handoffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.releases(id) ON DELETE CASCADE,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  pitch text NOT NULL CHECK (char_length(btrim(pitch)) BETWEEN 1 AND 200),
  goal_cad numeric(12,2) CHECK (goal_cad IS NULL OR (goal_cad > 0 AND goal_cad <= 100000000)),
  open_for_backers boolean NOT NULL DEFAULT true,
  token_address text CHECK (token_address IS NULL OR token_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  status text NOT NULL DEFAULT 'sent' CHECK (status = 'sent'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX distribution_handoffs_project_idx ON public.distribution_handoffs (project_id, created_at DESC);
CREATE INDEX distribution_handoffs_created_by_idx ON public.distribution_handoffs (created_by);

GRANT SELECT, INSERT ON public.distribution_handoffs TO authenticated;
GRANT ALL ON public.distribution_handoffs TO service_role;

ALTER TABLE public.distribution_handoffs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner or team can view hand-offs"
ON public.distribution_handoffs FOR SELECT TO authenticated
USING (public.is_release_owner(project_id) OR public.is_team_member(auth.uid()));

CREATE POLICY "Owner or team can send to distribution"
ON public.distribution_handoffs FOR INSERT TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND status = 'sent'
  AND (public.is_release_owner(project_id) OR public.is_team_member(auth.uid()))
);