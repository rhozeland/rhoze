drop policy if exists content_day_media_read on storage.objects;
create policy content_day_media_read on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'content-day-media'
    and (
      public.content_day_is_team()
      or owner = (select auth.uid())
    )
  );