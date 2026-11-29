// Fonction ponctuelle : déplace les photos de profil de l'espace public « kdrama-images » (dossier avatars/)
// vers l'espace privé « kdrama-avatars ». Les photos utilisées vont dans le dossier de leur propriétaire ;
// les anciennes photos qui ne servent plus vont dans « anciennes/ », illisible par les membres.
// Chaque fichier n'est effacé de l'espace public qu'après avoir été copié. Ne prend aucun paramètre ;
// supprimée après usage.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

Deno.serve(async () => {
  const journal: string[] = [];
  const { data: fichiers, error } = await admin.storage.from('kdrama-images').list('avatars', { limit: 1000 });
  if (error) return new Response(JSON.stringify({ erreur: error.message }), { status: 500 });
  const { data: profils } = await admin.from('profils').select('id, avatar_url').like('avatar_url', '%/kdrama-images/avatars/%');
  const proprietaire = new Map<string, string>();
  for (const p of profils ?? []) {
    const nom = decodeURIComponent(p.avatar_url.split('/kdrama-images/avatars/')[1].split('?')[0]);
    proprietaire.set(nom, p.id);
  }
  let deplaces = 0;
  for (const f of fichiers ?? []) {
    if (!f.id) continue; // sous-dossier
    const source = `avatars/${f.name}`;
    const id = proprietaire.get(f.name);
    const cible = id ? `${id}/${f.name}` : `anciennes/${f.name}`;
    const { data: blob, error: e1 } = await admin.storage.from('kdrama-images').download(source);
    if (e1 || !blob) { journal.push(`${source}: ${e1?.message}`); continue; }
    const { error: e2 } = await admin.storage.from('kdrama-avatars')
      .upload(cible, blob, { contentType: blob.type || 'image/jpeg', upsert: true });
    if (e2) { journal.push(`${cible}: ${e2.message}`); continue; }
    if (id) {
      const { error: e3 } = await admin.from('profils').update({ avatar_url: `prive:${cible}` }).eq('id', id);
      if (e3) { journal.push(`profil ${id}: ${e3.message}`); continue; }
    }
    const { error: e4 } = await admin.storage.from('kdrama-images').remove([source]);
    if (e4) { journal.push(`suppression ${source}: ${e4.message}`); continue; }
    deplaces++;
  }
  return new Response(JSON.stringify({ deplaces, profils: proprietaire.size, journal }),
    { headers: { 'Content-Type': 'application/json' } });
});
