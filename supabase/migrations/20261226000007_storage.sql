-- =============================================================================
-- 0007 Storage buckets and policies
-- =============================================================================
-- public-media : brand logos, model images, published gallery photos (public read)
-- repair-photos: photos taken during repairs (private; staff only)
-- Uploads are restricted by MIME type and size at the bucket level; the server
-- additionally validates file signatures before uploading.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('public-media', 'public-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('repair-photos', 'repair-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy "public-media read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'public-media');

create policy "public-media admin write" on storage.objects for insert to authenticated
  with check (bucket_id = 'public-media' and public.is_admin());
create policy "public-media admin update" on storage.objects for update to authenticated
  using (bucket_id = 'public-media' and public.is_admin())
  with check (bucket_id = 'public-media' and public.is_admin());
create policy "public-media admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'public-media' and public.is_admin());

-- repair-photos objects are stored under <repair_job_id>/<file>.
create policy "repair-photos staff read" on storage.objects for select to authenticated
  using (
    bucket_id = 'repair-photos'
    and (public.is_admin() or public.is_assigned_technician(((storage.foldername(name))[1])::uuid))
  );
create policy "repair-photos staff write" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'repair-photos'
    and (public.is_admin() or public.is_assigned_technician(((storage.foldername(name))[1])::uuid))
  );
create policy "repair-photos admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'repair-photos' and public.is_admin());
