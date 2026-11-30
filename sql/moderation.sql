-- KDRAMAtic — signaler, bloquer, modérer (mesures de priorité 1 de l'analyse d'impact).
-- À exécuter une fois dans Supabase (projet kdrama-app) : SQL Editor > New query > coller > Run.

-- ---------- Blocages ----------
create table if not exists public.blocages (
  bloqueur_id uuid not null references public.profils(id) on delete cascade,
  bloque_id uuid not null references public.profils(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (bloqueur_id, bloque_id),
  check (bloqueur_id <> bloque_id)
);
alter table public.blocages enable row level security;
revoke all on public.blocages from anon;
create policy "Chacun voit ses blocages" on public.blocages for select to authenticated using (bloqueur_id = auth.uid());
create policy "Chacun bloque en son nom" on public.blocages for insert to authenticated with check (bloqueur_id = auth.uid());
create policy "Chacun débloque en son nom" on public.blocages for delete to authenticated using (bloqueur_id = auth.uid());

-- Suis-je bloqué·e par cette personne ? (sans révéler la liste de ses blocages)
create or replace function public.kdrama_suis_bloque_par(cible uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select cible is not null and exists (select 1 from public.blocages where bloqueur_id = cible and bloque_id = auth.uid());
$$;

-- Propriétaire d'un contenu commentable.
create or replace function public.kdrama_proprio(kind text, cible uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select case kind
    when 'visionnage' then (select user_id from public.mes_visionnages where id = cible)
    when 'a_voir' then (select user_id from public.mes_a_voir where id = cible)
    when 'avis' then (select user_id from public.avis where id = cible)
    when 'impression' then (select user_id from public.impressions where id = cible)
    when 'tierlist' then (select user_id from public.tierlists where id = cible)
    when 'cadeau' then (select user_id from public.collection_acteurs where id = cible)
    when 'quiz' then (select user_id from public.scores_quiz where id = cible)
    when 'ost' then (select user_id from public.scores_ost where id = cible)
  end;
$$;

-- Bloquer retire aussi les abonnements dans les deux sens.
create or replace function public.kdrama_bloquer(cible uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or cible = auth.uid() then raise exception 'Action impossible.'; end if;
  insert into public.blocages (bloqueur_id, bloque_id) values (auth.uid(), cible) on conflict do nothing;
  delete from public.abonnements where (follower_id = auth.uid() and followed_id = cible) or (follower_id = cible and followed_id = auth.uid());
end $$;
revoke execute on function public.kdrama_bloquer(uuid) from public, anon;
grant execute on function public.kdrama_bloquer(uuid), public.kdrama_suis_bloque_par(uuid), public.kdrama_proprio(text, uuid) to authenticated;

-- Une personne bloquée ne peut plus me suivre, me suggérer un drama, me notifier ni commenter mes contenus.
create policy "Bloqué : pas d'abonnement" on public.abonnements as restrictive for insert to authenticated with check (not public.kdrama_suis_bloque_par(followed_id));
create policy "Bloqué : pas de suggestion" on public.suggestions_a_voir as restrictive for insert to authenticated with check (not public.kdrama_suis_bloque_par(to_user_id));
create policy "Bloqué : pas de notification" on public.notifications_interactions as restrictive for insert to authenticated with check (not public.kdrama_suis_bloque_par(to_user_id));
create policy "Bloqué : pas de notification d'abonnement" on public.notifications_abonnements as restrictive for insert to authenticated with check (not public.kdrama_suis_bloque_par(followed_id));
create policy "Bloqué : pas de commentaire" on public.mes_visionnages_comments as restrictive for insert to authenticated with check (not public.kdrama_suis_bloque_par(public.kdrama_proprio('visionnage', visionnage_id)));
create policy "Bloqué : pas de commentaire" on public.mes_a_voir_comments as restrictive for insert to authenticated with check (not public.kdrama_suis_bloque_par(public.kdrama_proprio('a_voir', mes_a_voir_id)));
create policy "Bloqué : pas de commentaire" on public.avis_comments as restrictive for insert to authenticated with check (not public.kdrama_suis_bloque_par(public.kdrama_proprio('avis', avis_id)));
create policy "Bloqué : pas de commentaire" on public.impression_comments as restrictive for insert to authenticated with check (not public.kdrama_suis_bloque_par(public.kdrama_proprio('impression', impression_id)));
create policy "Bloqué : pas de commentaire" on public.tierlist_comments as restrictive for insert to authenticated with check (not public.kdrama_suis_bloque_par(public.kdrama_proprio('tierlist', tierlist_id)));
create policy "Bloqué : pas de commentaire" on public.cadeau_comments as restrictive for insert to authenticated with check (not public.kdrama_suis_bloque_par(public.kdrama_proprio('cadeau', cadeau_id)));
create policy "Bloqué : pas de commentaire" on public.jeux_comments as restrictive for insert to authenticated with check (not public.kdrama_suis_bloque_par(public.kdrama_proprio(target_kind, target_id)));
create policy "Bloqué : pas de commentaire" on public.tendances_comments as restrictive for insert to authenticated with check (not public.kdrama_suis_bloque_par(profil_id));
create policy "Bloqué : pas de commentaire" on public.valeurs_sures_comments as restrictive for insert to authenticated with check (not public.kdrama_suis_bloque_par(profil_id));

-- ---------- Signalements ----------
create table if not exists public.signalements (
  id uuid primary key default gen_random_uuid(),
  auteur_id uuid references public.profils(id) on delete set null,
  cible_kind text not null check (cible_kind in ('profil', 'avis', 'impression', 'tierlist',
    'commentaire:visionnage', 'commentaire:a_voir', 'commentaire:avis', 'commentaire:impression', 'commentaire:tierlist',
    'commentaire:cadeau', 'commentaire:quiz', 'commentaire:ost', 'commentaire:tendances', 'commentaire:valeurs_sures')),
  cible_id uuid not null,
  cible_user_id uuid not null references public.profils(id) on delete cascade,
  extrait text check (char_length(extrait) <= 300),
  motif text not null check (char_length(motif) between 1 and 200),
  traite boolean not null default false,
  decision text,
  created_at timestamptz not null default now()
);
alter table public.signalements enable row level security;
revoke all on public.signalements from anon;
create policy "Un membre signale en son nom" on public.signalements for insert to authenticated with check (auteur_id = auth.uid() and cible_user_id <> auth.uid());
create policy "Ses signalements, ou tous pour l'administration" on public.signalements for select to authenticated using (auteur_id = auth.uid() or public.kdrama_est_admin());

-- Modération par l'administration : retirer le contenu signalé, ou classer sans suite.
create or replace function public.kdrama_moderer(p_signalement uuid, p_retirer boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.signalements;
begin
  if not public.kdrama_est_admin() then raise exception 'Réservé à l''administration.'; end if;
  select * into s from public.signalements where id = p_signalement;
  if not found then raise exception 'Signalement introuvable.'; end if;
  if p_retirer then
    case s.cible_kind
      when 'profil' then update public.profils set bio = null, avatar_url = null where id = s.cible_id;
      when 'avis' then delete from public.avis where id = s.cible_id;
      when 'impression' then delete from public.impressions where id = s.cible_id;
      when 'tierlist' then delete from public.tierlists where id = s.cible_id;
      when 'commentaire:visionnage' then delete from public.mes_visionnages_comments where id = s.cible_id;
      when 'commentaire:a_voir' then delete from public.mes_a_voir_comments where id = s.cible_id;
      when 'commentaire:avis' then delete from public.avis_comments where id = s.cible_id;
      when 'commentaire:impression' then delete from public.impression_comments where id = s.cible_id;
      when 'commentaire:tierlist' then delete from public.tierlist_comments where id = s.cible_id;
      when 'commentaire:cadeau' then delete from public.cadeau_comments where id = s.cible_id;
      when 'commentaire:quiz', 'commentaire:ost' then delete from public.jeux_comments where id = s.cible_id;
      when 'commentaire:tendances' then delete from public.tendances_comments where id = s.cible_id;
      when 'commentaire:valeurs_sures' then delete from public.valeurs_sures_comments where id = s.cible_id;
    end case;
  end if;
  update public.signalements set traite = true, decision = case when p_retirer then 'retiré' else 'classé sans suite' end
    where cible_kind = s.cible_kind and cible_id = s.cible_id;
end $$;
revoke execute on function public.kdrama_moderer(uuid, boolean) from public, anon;
grant execute on function public.kdrama_moderer(uuid, boolean), public.kdrama_est_admin() to authenticated;

-- Vérification : doit afficher 13 (règles restrictives) puis 2 (règles des signalements).
select count(*) as regles_blocage from pg_policies where policyname like 'Bloqué%';
select count(*) as regles_signalements from pg_policies where tablename = 'signalements';
