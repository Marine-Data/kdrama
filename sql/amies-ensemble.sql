-- KDRAMAtic — entre amies : zéro spoiler, regarder ensemble, réactions, invitations.

-- 1. Zéro spoiler : chaque message de conversation garde l'épisode où en était son autrice.
alter table public.drama_comments add column if not exists episode integer check (episode >= 0);
alter table public.drama_comments add column if not exists fini boolean not null default false;

-- 2. Le regarder ensemble : une suggestion peut être une proposition de visionnage à deux.
alter table public.suggestions_a_voir add column if not exists ensemble boolean not null default false;

-- 3. Réactions rapides (j'ai pleuré, coup de cœur, pas d'accord) sur un message ou un visionnage.
create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profils(id) on delete cascade,
  cible_kind text not null check (cible_kind in ('drama_comment', 'visionnage')),
  cible_id uuid not null,
  reaction text not null check (reaction in ('pleure', 'coeur', 'desaccord')),
  created_at timestamptz not null default now(),
  unique (user_id, cible_kind, cible_id, reaction)
);
create index if not exists reactions_cible_idx on public.reactions (cible_kind, cible_id);
alter table public.reactions enable row level security;
revoke all on public.reactions from anon;
create policy "Réactions visibles par les membres" on public.reactions for select to authenticated using (true);
create policy "Un membre réagit en son nom" on public.reactions for insert to authenticated with check (auth.uid() = user_id);
create policy "Un membre retire sa réaction" on public.reactions for delete to authenticated using (auth.uid() = user_id);

-- 4. Invitation : la personne invitée, une fois inscrite, s'abonne à celle qui l'a invitée et inversement.
-- Seule la personne connectée peut l'appeler pour elle-même ; rien ne se fait en cas de blocage.
create or replace function public.kdrama_accepter_invitation(inviteur uuid)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare
  moi uuid := auth.uid();
begin
  if moi is null or inviteur is null or moi = inviteur then return false; end if;
  if not exists (select 1 from public.profils where id = inviteur) then return false; end if;
  if exists (select 1 from public.blocages where (bloqueur_id = inviteur and bloque_id = moi) or (bloqueur_id = moi and bloque_id = inviteur)) then
    return false;
  end if;
  insert into public.abonnements (follower_id, followed_id) values (moi, inviteur), (inviteur, moi)
    on conflict (follower_id, followed_id) do nothing;
  insert into public.notifications_abonnements (follower_id, followed_id, vue) values (moi, inviteur, false), (inviteur, moi, false)
    on conflict (follower_id, followed_id) do nothing;
  return true;
end;
$$;
revoke all on function public.kdrama_accepter_invitation(uuid) from public, anon;
grant execute on function public.kdrama_accepter_invitation(uuid) to authenticated;
