-- Permet à chaque membre de corriger ses propres impressions :
-- changer le texte, l'épisode, la visibilité, ou les rattacher à un autre drama
-- (bouton « Ce n'est pas ce drama »). Personne ne peut modifier celles des autres.
revoke update on public.impressions from anon, authenticated;
grant update (contenu, episode, prive, a_voir_id) on public.impressions to authenticated;

drop policy if exists "Un membre corrige ses impressions" on public.impressions;
create policy "Un membre corrige ses impressions" on public.impressions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
