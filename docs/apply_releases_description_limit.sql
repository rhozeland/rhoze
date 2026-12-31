-- Project description limit (2,000 characters). Run this once in the Lovable SQL editor.
-- Matches DESCRIPTION_MAX in src/lib/description-limit.ts.
-- Safe to run again. A project with no description is allowed.
-- release_save and the row access rules are not changed.

alter table public.releases drop constraint if exists releases_description_max_length;

alter table public.releases
  add constraint releases_description_max_length
  check (answers->>'description' is null or char_length(answers->>'description') <= 2000);
