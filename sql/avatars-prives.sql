-- KDRAMAtic — photos de profil dans un espace de stockage privé.
-- Lecture : membres connectés seulement. Écriture : chacun dans son propre dossier (<id du compte>/...).
-- Les anciennes photos (espace public « kdrama-images », dossier avatars/) sont déplacées une fois
-- par la fonction ponctuelle supabase/functions/migrer-avatars.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kdrama-avatars', 'kdrama-avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Avatars lisibles par les membres connectés" on storage.objects
  for select to authenticated
  using (bucket_id = 'kdrama-avatars' and (storage.foldername(name))[1] <> 'anciennes');

create policy "Chacun gère sa propre photo de profil" on storage.objects
  for all to authenticated
  using (bucket_id = 'kdrama-avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'kdrama-avatars' and (storage.foldername(name))[1] = auth.uid()::text);
