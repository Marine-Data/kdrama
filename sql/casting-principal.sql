-- Casting choisi sur la fiche : rôles principaux et seconds rôles, avec photo.
-- Les liens existants restent « principaux » (comportement d'avant).
alter table public.drama_personnes add column if not exists principal boolean not null default true;
-- Identifiant TMDB de la personne : permet de reconnaître la même actrice
-- même si son nom a été enregistré autrement (par ex. en hangul).
alter table public.personnes add column if not exists tmdb_id integer;
create index if not exists personnes_tmdb_id_idx on public.personnes (tmdb_id);
