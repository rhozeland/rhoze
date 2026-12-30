-- Chat and board files live under the project folder. Readers may open those paths.
-- Safe to re-run. Does not send email.

drop policy if exists rz_workspace_media_read on storage.objects;
create policy rz_workspace_media_read on storage.objects for select to authenticated
using (
  bucket_id = 'rz-files'
  and (select public.rz_release_reader((storage.foldername(name))[1]::uuid))
  and (
    name like ((storage.foldername(name))[1] || '/chat-%')
    or name like ((storage.foldername(name))[1] || '/board-%')
  )
);
