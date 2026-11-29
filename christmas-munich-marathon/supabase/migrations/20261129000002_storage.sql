-- Private bucket for tour photos. Files live at <user_id>/<photo_id>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "photos bucket: members read" on storage.objects;
create policy "photos bucket: members read" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and public.is_member());

drop policy if exists "photos bucket: insert own folder" on storage.objects;
create policy "photos bucket: insert own folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'photos' and public.is_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "photos bucket: update own folder" on storage.objects;
create policy "photos bucket: update own folder" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "photos bucket: delete own folder" on storage.objects;
create policy "photos bucket: delete own folder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
