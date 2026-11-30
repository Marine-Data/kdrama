-- KDRAMAtic — statut « En cours » : progression dans un drama de sa liste à voir.
-- Déjà appliqué le 30 novembre 2026 ; conservé pour référence.
alter table public.mes_a_voir add column if not exists episode_en_cours integer check (episode_en_cours >= 0);
alter table public.mes_a_voir add column if not exists episodes_total integer check (episodes_total > 0);
comment on column public.mes_a_voir.episode_en_cours is 'Dernier épisode regardé : null = pas commencé (statut « En cours » sinon).';
create policy "Un utilisateur met à jour sa propre envie" on public.mes_a_voir
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- Seules les colonnes de progression sont modifiables.
revoke update on public.mes_a_voir from authenticated;
grant update (episode_en_cours, episodes_total) on public.mes_a_voir to authenticated;
