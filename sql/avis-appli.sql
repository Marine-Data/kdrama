-- « Un avis ? » : une membre envoie une remarque sur l'appli, avec l'écran où elle se trouvait.
-- Seule l'administration lit les avis ; l'autrice voit les siens. Effacés avec le profil (RGPD).
create table if not exists public.avis_appli (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profils(id) on delete cascade,
  ecran text check (char_length(ecran) <= 80),
  message text not null check (char_length(btrim(message)) between 1 and 1000),
  appareil text check (char_length(appareil) <= 200),
  lu boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.avis_appli enable row level security;
revoke all on public.avis_appli from anon, authenticated;
grant select, insert on public.avis_appli to authenticated;
grant update (lu) on public.avis_appli to authenticated;
drop policy if exists "Une membre envoie un avis en son nom" on public.avis_appli;
create policy "Une membre envoie un avis en son nom" on public.avis_appli for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "Ses avis, ou tous pour l'administration" on public.avis_appli;
create policy "Ses avis, ou tous pour l'administration" on public.avis_appli for select to authenticated using (user_id = auth.uid() or public.kdrama_est_admin());
drop policy if exists "L'administration marque un avis comme lu" on public.avis_appli;
create policy "L'administration marque un avis comme lu" on public.avis_appli for update to authenticated using (public.kdrama_est_admin()) with check (public.kdrama_est_admin());

-- Notification à l'administration (fonction send-push, cas « avis_appli »).
drop trigger if exists trg_push_avis_appli on public.avis_appli;
create trigger trg_push_avis_appli after insert on public.avis_appli
  for each row execute function public.trigger_send_push();
