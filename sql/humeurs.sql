-- Étiquettes d'humeur sur un drama vu (émouvant, drôle, tendu…), choisies en notant.
alter table public.mes_visionnages add column if not exists humeurs text[] not null default '{}';
alter table public.mes_visionnages drop constraint if exists mes_visionnages_humeurs_max;
alter table public.mes_visionnages add constraint mes_visionnages_humeurs_max check (cardinality(humeurs) <= 8);
