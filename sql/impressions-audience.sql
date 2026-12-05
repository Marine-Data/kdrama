-- KDRAMAtic — audience des impressions, modifiable à tout moment par leur autrice :
--   'tous'    : tous les membres connectés (comme avant pour les mots non privés) ;
--   'abonnes' : seulement les personnes qui me suivent ;
--   'moi'     : rien que pour moi (l'ancien « prive »).
-- La colonne « prive » reste synchronisée pour les anciennes versions de l'appli encore en cache.
alter table public.impressions add column if not exists audience text;
update public.impressions set audience = case when prive then 'moi' else 'tous' end where audience is null;
alter table public.impressions alter column audience set not null;
alter table public.impressions drop constraint if exists impressions_audience_check;
alter table public.impressions add constraint impressions_audience_check check (audience in ('tous', 'abonnes', 'moi'));

create or replace function public.impressions_sync_audience() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.audience is null then new.audience := case when new.prive then 'moi' else 'tous' end; end if;
  elsif new.audience is distinct from old.audience then
    null;
  elsif new.prive is distinct from old.prive then
    new.audience := case when new.prive then 'moi' else 'tous' end;
  end if;
  new.prive := (new.audience = 'moi');
  return new;
end $$;
drop trigger if exists impressions_sync_audience on public.impressions;
create trigger impressions_sync_audience before insert or update on public.impressions
  for each row execute function public.impressions_sync_audience();

grant update (contenu, episode, prive, audience, a_voir_id) on public.impressions to authenticated;

drop policy if exists "Impressions partagées visibles des membres" on public.impressions;
create policy "Impressions visibles selon leur audience" on public.impressions
  for select to authenticated using (
    user_id = (select auth.uid())
    or audience = 'tous'
    or (audience = 'abonnes' and exists (
      select 1 from public.abonnements a where a.follower_id = (select auth.uid()) and a.followed_id = impressions.user_id))
  );
