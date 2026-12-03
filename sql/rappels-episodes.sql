-- Rappels de nouvel épisode.
-- drama_diffusion : dates de diffusion (TMDB) des dramas en cours, mises à jour par l'appli à l'ouverture.
-- Chaque jour, kdrama_rappels_episodes() prévient (notification sur le téléphone) les personnes à jour
-- (elles ont vu l'épisode précédent) qu'un nouvel épisode est sorti. Une seule fois par épisode.
create table if not exists public.drama_diffusion (
  drama_id uuid primary key references public.dramas(id) on delete cascade,
  tmdb_id integer,
  dernier_ep integer, dernier_ep_date date,
  prochain_ep integer, prochain_ep_date date,
  termine boolean not null default false,
  maj timestamptz not null default now()
);
alter table public.drama_diffusion enable row level security;
drop policy if exists "Diffusions lisibles par les membres" on public.drama_diffusion;
create policy "Diffusions lisibles par les membres" on public.drama_diffusion for select to authenticated using (true);
drop policy if exists "Diffusions mises à jour par les membres" on public.drama_diffusion;
create policy "Diffusions mises à jour par les membres" on public.drama_diffusion for insert to authenticated with check (true);
drop policy if exists "Diffusions corrigées par les membres" on public.drama_diffusion;
create policy "Diffusions corrigées par les membres" on public.drama_diffusion for update to authenticated using (true) with check (true);
revoke all on public.drama_diffusion from anon;
grant select, insert, update on public.drama_diffusion to authenticated;

create table if not exists public.rappels_episodes (
  user_id uuid not null references auth.users(id) on delete cascade,
  drama_id uuid not null references public.dramas(id) on delete cascade,
  episode integer not null,
  titre text,
  cree_le timestamptz not null default now(),
  primary key (user_id, drama_id, episode)
);
alter table public.rappels_episodes enable row level security;
drop policy if exists "Mes rappels" on public.rappels_episodes;
create policy "Mes rappels" on public.rappels_episodes for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.rappels_episodes from anon, authenticated;
grant select on public.rappels_episodes to authenticated;

drop trigger if exists trg_push_rappels_episodes on public.rappels_episodes;
create trigger trg_push_rappels_episodes after insert on public.rappels_episodes
  for each row execute function public.trigger_send_push();

create or replace function public.kdrama_rappels_episodes() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with dispo as (
    select f.drama_id, d.titre,
      greatest(case when f.dernier_ep_date <= current_date then f.dernier_ep end,
               case when f.prochain_ep_date <= current_date then f.prochain_ep end) as ep
    from drama_diffusion f join dramas d on d.id = f.drama_id
  ), a_prevenir as (
    select m.user_id, x.drama_id, x.ep, x.titre
    from dispo x
    join a_voir a on lower(trim(a.titre)) = lower(trim(x.titre))
    join mes_a_voir m on m.a_voir_id = a.id
    where x.ep is not null and m.episode_en_cours = x.ep - 1
  ), ins as (
    insert into rappels_episodes (user_id, drama_id, episode, titre)
    select user_id, drama_id, ep, titre from a_prevenir
    on conflict do nothing returning 1
  )
  select count(*) into n from ins;
  return n;
end $$;
revoke all on function public.kdrama_rappels_episodes() from public, anon, authenticated;

-- Tous les jours à 15 h (heure de Paris en hiver), après la diffusion coréenne du soir.
select cron.unschedule('kdrama-rappels-episodes') where exists (select 1 from cron.job where jobname = 'kdrama-rappels-episodes');
select cron.schedule('kdrama-rappels-episodes', '0 14 * * *', 'select public.kdrama_rappels_episodes();');
