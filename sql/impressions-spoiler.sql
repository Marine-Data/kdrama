-- KDRAMAtic — case « ⚠️ Spoiler » : l'autrice signale elle-même qu'un mot dévoile l'intrigue.
-- Le texte est alors flouté pour toutes les autres, jusqu'à ce qu'elles touchent pour le lire.
alter table public.impressions add column if not exists spoiler boolean not null default false;
grant update (contenu, episode, prive, audience, spoiler, a_voir_id) on public.impressions to authenticated;
