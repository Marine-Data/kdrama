-- KDRAMAtic — un même titre ne peut exister qu'en une seule fiche du catalogue commun
-- (sinon deux amies notent deux copies et ne se retrouvent jamais : cas Lovely Runner et Perfect Crown, fusionnés le 2 décembre 2026).
create unique index if not exists dramas_titre_unique on public.dramas (lower(trim(titre)));
