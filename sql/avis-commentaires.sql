-- KDRAMAtic — commentaires sur les avis (comme sur les visionnages et les envies).
-- Lecture : membres connectés. Écriture et suppression : chacun ses propres commentaires.
-- Effacés avec l'avis, ou avec le profil de leur auteur (« Supprimer mes données »).
-- À exécuter une fois dans Supabase (projet kdrama-app) : SQL Editor > New query > coller > Run.

create table if not exists public.avis_comments (
  id uuid primary key default gen_random_uuid(),
  avis_id uuid not null references public.avis(id) on delete cascade,
  user_id uuid not null references public.profils(id) on delete cascade,
  contenu text not null check (char_length(contenu) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists avis_comments_avis_id_idx on public.avis_comments (avis_id);

alter table public.avis_comments enable row level security;
revoke all on public.avis_comments from anon;

create policy "Commentaires d'avis visibles par les membres" on public.avis_comments
  for select to authenticated using (true);
create policy "Un membre commente un avis en son nom" on public.avis_comments
  for insert to authenticated with check (auth.uid() = user_id);
create policy "Un membre supprime son propre commentaire d'avis" on public.avis_comments
  for delete to authenticated using (auth.uid() = user_id);

-- Vérification : doit afficher 3.
select count(*) as regles from pg_policies where tablename = 'avis_comments';
