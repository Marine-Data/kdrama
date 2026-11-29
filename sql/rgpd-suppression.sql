-- KDRAMAtic — « Supprimer mes données KDRAMAtic ».
-- Le compte (e-mail, mot de passe) est partagé avec d'autres applis du même projet Supabase :
-- on efface tout ce qui concerne KDRAMAtic, et on supprime le compte lui-même
-- seulement si la personne n'a de données dans aucune autre appli.
-- À exécuter une fois dans Supabase (projet kdrama-app) : SQL Editor > New query > coller > Run.

create or replace function public.kdrama_supprimer_mes_donnees() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_moi uuid := auth.uid();
  v_ailleurs boolean := false;
  r record;
begin
  if v_moi is null then raise exception 'Connecte-toi pour supprimer tes données.'; end if;

  -- Tables rattachées directement au compte.
  delete from public.collection_acteurs where user_id = v_moi;
  delete from public.suggestions_a_voir where from_user_id = v_moi or to_user_id = v_moi;
  -- Le profil : avis, listes, visionnages, tierlists, commentaires, likes, scores, quiz,
  -- abonnements, notifications et abonnements aux notifications partent en cascade.
  delete from public.profils where id = v_moi;

  -- La personne a-t-elle des données dans une autre appli du projet ?
  for r in
    select c.table_name, c.column_name from information_schema.columns c
     where c.table_schema = 'public' and c.column_name = 'user_id' and c.data_type = 'uuid'
       and c.table_name not in ('collection_acteurs', 'kdrama_admins')
  loop
    execute format('select exists (select 1 from public.%I where %I = $1)', r.table_name, r.column_name)
      into v_ailleurs using v_moi;
    exit when v_ailleurs;
  end loop;

  if v_ailleurs then
    return 'donnees_kdrama_effacees';
  end if;
  delete from auth.users where id = v_moi;
  return 'compte_supprime';
end $$;

revoke execute on function public.kdrama_supprimer_mes_donnees() from public, anon;
grant execute on function public.kdrama_supprimer_mes_donnees() to authenticated;

-- Vérification : doit afficher 1.
select count(*) as fonction_suppression from pg_proc where proname = 'kdrama_supprimer_mes_donnees';
