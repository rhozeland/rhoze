-- Signed-in people could not read the projects they sent from /start.
-- releases only allowed published rows and team members, so a private submission came back empty.
-- This lets someone read their own row by account id, or by the email stored on the brief when the account id was never attached.
-- owner_token stays revoked. This policy is SELECT only.

drop policy if exists "Owners read own releases" on public.releases;
create policy "Owners read own releases"
  on public.releases
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (
      creator_email is not null
      and length(btrim(creator_email)) > 3
      and lower(creator_email) = lower(coalesce((select auth.jwt() ->> 'email'), ''))
      and length(coalesce((select auth.jwt() ->> 'email'), '')) > 3
    )
  );

-- Briefs live on intake_requests and only store an email, not an account id.
-- The previous read rule required a linked release already owned by the account, so an email-only brief stayed invisible.
grant select (id, contact_name, contact_email, message, status, release_id, created_at, cart)
  on public.intake_requests to authenticated;

drop policy if exists "Submitters read own intake" on public.intake_requests;
create policy "Submitters read own intake"
  on public.intake_requests
  for select
  to authenticated
  using (
    contact_email is not null
    and length(btrim(contact_email)) > 3
    and lower(contact_email) = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    and length(coalesce((select auth.jwt() ->> 'email'), '')) > 3
  );

create index if not exists releases_creator_email_lower_idx on public.releases (lower(creator_email));
create index if not exists intake_requests_contact_email_lower_idx on public.intake_requests (lower(contact_email));
