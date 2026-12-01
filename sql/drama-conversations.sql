-- KDRAMAtic — conversation partagée par drama (une seule discussion par drama entre amies).
-- Lecture : membres connectés (l'appli n'affiche que les messages des amies suivies et les siens).
-- Écriture et suppression : chacune ses propres messages.
-- Effacés avec le drama, ou avec le profil de leur autrice (« Supprimer mes données »).

create table if not exists public.drama_comments (
  id uuid primary key default gen_random_uuid(),
  drama_id uuid not null references public.dramas(id) on delete cascade,
  user_id uuid not null references public.profils(id) on delete cascade,
  contenu text not null check (char_length(contenu) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists drama_comments_drama_id_idx on public.drama_comments (drama_id);

alter table public.drama_comments enable row level security;
revoke all on public.drama_comments from anon;

create policy "Conversations de drama visibles par les membres" on public.drama_comments
  for select to authenticated using (true);
create policy "Un membre écrit dans une conversation en son nom" on public.drama_comments
  for insert to authenticated with check (auth.uid() = user_id);
create policy "Un membre supprime son propre message de conversation" on public.drama_comments
  for delete to authenticated using (auth.uid() = user_id);

-- Les notifications de conversation utilisent le type « drama ».
alter table public.notifications_interactions drop constraint notifications_interactions_target_kind_check;
alter table public.notifications_interactions add constraint notifications_interactions_target_kind_check
  check (target_kind = any (array['visionnage','a_voir','tendances','valeurs_sures','avis','tierlist','cadeau','quiz','ost','impression','drama']));
