-- Private bucket for tour photos. Files live at <user_id>/<photo_id>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marathon-photos', 'marathon-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "marathon photos: members read" on storage.objects;
create policy "marathon photos: members read" on storage.objects
  for select to authenticated
  using (bucket_id = 'marathon-photos' and marathon.is_member());

drop policy if exists "marathon photos: insert own folder" on storage.objects;
create policy "marathon photos: insert own folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'marathon-photos' and marathon.is_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "marathon photos: update own folder" on storage.objects;
create policy "marathon photos: update own folder" on storage.objects
  for update to authenticated
  using (bucket_id = 'marathon-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'marathon-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "marathon photos: delete own folder" on storage.objects;
create policy "marathon photos: delete own folder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'marathon-photos' and (storage.foldername(name))[1] = auth.uid()::text);
