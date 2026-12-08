-- Storage: product images (public read) and order documents (private).
-- Objects are stored under "<business_id>/..." and only members of that business can write them.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 5242880, array['image/png','image/jpeg','image/webp']),
  ('order-documents', 'order-documents', false, 10485760, array['image/png','image/jpeg','image/webp','application/pdf','text/plain','audio/mpeg','audio/mp4','audio/ogg','audio/webm','audio/wav'])
on conflict (id) do nothing;

create policy "product images are public" on storage.objects for select
  using (bucket_id = 'product-images');
create policy "members upload product images" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "members update product images" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "members delete product images" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_member(((storage.foldername(name))[1])::uuid));

create policy "members read order documents" on storage.objects for select to authenticated
  using (bucket_id = 'order-documents' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "members upload order documents" on storage.objects for insert to authenticated
  with check (bucket_id = 'order-documents' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "members delete order documents" on storage.objects for delete to authenticated
  using (bucket_id = 'order-documents' and public.is_member(((storage.foldername(name))[1])::uuid));
