-- KDRAMAtic — durée de conservation des notifications dans l'appli : 3 mois.
-- Chaque nuit, les notifications de plus de 3 mois sont effacées. Les abonnements, likes,
-- commentaires et suggestions eux-mêmes ne sont pas touchés.
-- À exécuter une fois dans Supabase (projet kdrama-app) : SQL Editor > New query > coller > Run.

create or replace function public.kdrama_purger_notifications() returns void
language sql security definer set search_path = '' as $$
  delete from public.notifications_abonnements where created_at < now() - interval '3 months';
  delete from public.notifications_interactions where created_at < now() - interval '3 months';
$$;

revoke execute on function public.kdrama_purger_notifications() from public, anon, authenticated;

select cron.schedule('kdrama-purger-notifications', '41 2 * * *', 'select public.kdrama_purger_notifications()');

-- Première purge tout de suite, puis vérification : doit afficher 1.
select public.kdrama_purger_notifications();
select count(*) as tache_planifiee from cron.job where jobname = 'kdrama-purger-notifications';
