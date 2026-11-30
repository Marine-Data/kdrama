-- KDRAMAtic — impressions écrites pendant qu'on regarde un drama (« Ép. 7 — … »), avec likes et commentaires.
-- Visibles des membres connectés, sauf celles marquées « Rien que pour moi ».
-- Effacées avec le profil de leur auteur (« Supprimer mes données »).
-- À exécuter une fois dans Supabase (projet kdrama-app) : SQL Editor > New query > coller > Run.

create table if not exists public.impressions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profils(id) on delete cascade,
  a_voir_id uuid not null references public.a_voir(id) on delete cascade,
  episode integer check (episode >= 0),
  contenu text not null check (char_length(contenu) between 1 and 280),
  prive boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists impressions_a_voir_idx on public.impressions (a_voir_id);
create index if not exists impressions_user_idx on public.impressions (user_id);

create table if not exists public.impression_likes (
  impression_id uuid not null references public.impressions(id) on delete cascade,
  user_id uuid not null references public.profils(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (impression_id, user_id)
);

create table if not exists public.impression_comments (
  id uuid primary key default gen_random_uuid(),
  impression_id uuid not null references public.impressions(id) on delete cascade,
  user_id uuid not null references public.profils(id) on delete cascade,
  contenu text not null check (char_length(contenu) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists impression_comments_idx on public.impression_comments (impression_id);

alter table public.impressions enable row level security;
alter table public.impression_likes enable row level security;
alter table public.impression_comments enable row level security;
revoke all on public.impressions, public.impression_likes, public.impression_comments from anon;

-- Une impression privée n'est lisible que par son autrice ; likes et commentaires suivent la visibilité de l'impression.
create policy "Impressions partagées visibles des membres" on public.impressions
  for select to authenticated using (not prive or user_id = auth.uid());
create policy "Un membre écrit ses impressions" on public.impressions
  for insert to authenticated with check (auth.uid() = user_id);
create policy "Un membre supprime ses impressions" on public.impressions
  for delete to authenticated using (auth.uid() = user_id);

create policy "Likes d'impressions visibles" on public.impression_likes
  for select to authenticated using (exists (select 1 from public.impressions i where i.id = impression_id));
create policy "Un membre like en son nom" on public.impression_likes
  for insert to authenticated with check (auth.uid() = user_id and exists (select 1 from public.impressions i where i.id = impression_id));
create policy "Un membre retire son like" on public.impression_likes
  for delete to authenticated using (auth.uid() = user_id);

create policy "Commentaires d'impressions visibles" on public.impression_comments
  for select to authenticated using (exists (select 1 from public.impressions i where i.id = impression_id));
create policy "Un membre commente en son nom" on public.impression_comments
  for insert to authenticated with check (auth.uid() = user_id and exists (select 1 from public.impressions i where i.id = impression_id));
create policy "Un membre supprime son commentaire" on public.impression_comments
  for delete to authenticated using (auth.uid() = user_id);

-- Les notifications de like et de commentaire acceptent ce nouveau type.
alter table public.notifications_interactions drop constraint if exists notifications_interactions_target_kind_check;
alter table public.notifications_interactions add constraint notifications_interactions_target_kind_check
  check (target_kind = any (array['visionnage', 'a_voir', 'tendances', 'valeurs_sures', 'avis', 'tierlist', 'cadeau', 'quiz', 'ost', 'impression']));

-- Vérification : doit afficher 9.
select count(*) as regles from pg_policies where tablename in ('impressions', 'impression_likes', 'impression_comments');
