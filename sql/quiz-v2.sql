-- Quiz du jour, version 2 : des questions plus justes et plus variées.
--  * 2 questions « Quelle actrice / Quel acteur joue dans « X » ? » : mauvaises réponses du même genre
--    et de la même époque (dramas sortis à ±5 ans), jamais quelqu'un du drama.
--  * 2 questions « Qui est-ce ? » : la photo d'une actrice ou d'un acteur, quatre noms.
--  * 2 questions « Quel drama ? » : l'affiche (floutée dans l'appli), quatre titres de la même époque.
--  * Les émissions (variétés, animation…) sont exclues.

alter table public.questions add column if not exists image_url text;
alter table public.dramas add column if not exists est_emission boolean not null default false;

update public.dramas set est_emission = true where titre in (
  '1박 2일', 'Running Man', '무한도전', '미운 우리 새끼', 'Knowing Brothers', 'Mask Singer (Corée du Sud)',
  '김병만의 정글의 법칙', '나 혼자 산다', '놀라운 토요일', '놀면 뭐하니?', '라디오스타', '방구석1열', '아이돌 라디오',
  '유 퀴즈 온 더 블럭', '유희열의 스케치북', 'Sauve qui pécho !', 'Super Wings, Paré au décollage', 'KBS 드라마 스페셜');

-- Époque d'une personne : l'année moyenne de ses dramas.
create or replace function public.quiz_epoque(p_personne uuid) returns numeric
language sql stable set search_path = '' as $$
  select avg(d.annee) from public.drama_personnes dp join public.dramas d on d.id = dp.drama_id
  where dp.personne_id = p_personne and d.annee is not null;
$$;

create or replace function public.generer_quiz_du_jour(p_date date default current_date, p_nombre_questions integer default 6)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_mauvaises text[];
  v_choix text[];
  v_pos int;
  v_cree int := 0;
  v_casting int := 0; v_photo int := 0; v_affiche int := 0;
  v_epoque numeric;
  v_deja uuid[] := '{}';
begin
  if exists (select 1 from public.questions where date_quiz = p_date) then return; end if;

  -- 1) « Quelle actrice / Quel acteur joue dans … ? » : un rôle principal, trois personnes du même genre et de la même époque.
  for r in
    select d.id as drama_id, d.titre, d.annee, p.id as pid, p.nom, dp.role
    from public.dramas d
    join public.drama_personnes dp on dp.drama_id = d.id and dp.principal and dp.role in ('acteur', 'actrice')
    join public.personnes p on p.id = dp.personne_id
    where not d.est_emission and p.nom !~ '[가-힣]'
    order by random()
  loop
    exit when v_casting >= 2;
    continue when r.drama_id = any(v_deja);
    select array_agg(nom) into v_mauvaises from (
      select p.nom from public.personnes p
      where p.role = r.role and p.nom <> r.nom and p.nom !~ '[가-힣]'
        and p.id not in (select personne_id from public.drama_personnes where drama_id = r.drama_id)
        and exists (select 1 from public.drama_personnes x where x.personne_id = p.id and x.principal)
      order by (case when r.annee is null then false else abs(coalesce(public.quiz_epoque(p.id), r.annee) - r.annee) > 5 end)::int, random()
      limit 3) s;
    continue when coalesce(array_length(v_mauvaises, 1), 0) < 3;
    select array_agg(val order by random()) into v_choix from unnest(array[r.nom] || v_mauvaises) val;
    select i into v_pos from unnest(v_choix) with ordinality t(val, i) where val = r.nom;
    insert into public.questions (texte, choix1, choix2, choix3, choix4, bonne_reponse, categorie, date_quiz)
    values (case when r.role = 'actrice' then 'Quelle actrice joue dans "' else 'Quel acteur joue dans "' end || r.titre || '" ?',
      v_choix[1], v_choix[2], v_choix[3], v_choix[4], v_pos, 'casting', p_date);
    v_deja := v_deja || r.drama_id; v_casting := v_casting + 1;
  end loop;

  -- 2) « Qui est-ce ? » : une photo, trois autres noms du même genre et de la même époque.
  for r in
    select p.id as pid, p.nom, p.role, p.photo_url
    from public.personnes p
    where p.role in ('acteur', 'actrice') and p.photo_url is not null and p.nom !~ '[가-힣]'
      and exists (select 1 from public.drama_personnes x join public.dramas d on d.id = x.drama_id
                  where x.personne_id = p.id and x.principal and not d.est_emission)
    order by random()
  loop
    exit when v_photo >= 2;
    v_epoque := public.quiz_epoque(r.pid);
    select array_agg(nom) into v_mauvaises from (
      select p.nom from public.personnes p
      where p.role = r.role and p.nom <> r.nom and p.nom !~ '[가-힣]'
        and exists (select 1 from public.drama_personnes x where x.personne_id = p.id and x.principal)
      order by (case when v_epoque is null then false else abs(coalesce(public.quiz_epoque(p.id), v_epoque) - v_epoque) > 5 end)::int, random()
      limit 3) s;
    continue when coalesce(array_length(v_mauvaises, 1), 0) < 3;
    select array_agg(val order by random()) into v_choix from unnest(array[r.nom] || v_mauvaises) val;
    select i into v_pos from unnest(v_choix) with ordinality t(val, i) where val = r.nom;
    insert into public.questions (texte, choix1, choix2, choix3, choix4, bonne_reponse, categorie, date_quiz, image_url)
    values (case when r.role = 'actrice' then 'Qui est cette actrice ?' else 'Qui est cet acteur ?' end,
      v_choix[1], v_choix[2], v_choix[3], v_choix[4], v_pos, 'photo', p_date, r.photo_url);
    v_photo := v_photo + 1;
  end loop;

  -- 3) « Quel drama ? » : une affiche (floutée dans l'appli), trois autres titres de la même époque.
  for r in
    select d.id as drama_id, d.titre, d.annee, d.poster_url from public.dramas d
    where not d.est_emission and d.poster_url is not null and d.titre !~ '[가-힣]' and not (d.id = any(v_deja))
    order by random()
  loop
    exit when v_affiche >= greatest(2, p_nombre_questions - v_casting - v_photo);
    select array_agg(titre) into v_mauvaises from (
      select d.titre from public.dramas d
      where d.id <> r.drama_id and not d.est_emission and d.titre !~ '[가-힣]'
      order by (case when r.annee is null or d.annee is null then false else abs(d.annee - r.annee) > 4 end)::int, random()
      limit 3) s;
    continue when coalesce(array_length(v_mauvaises, 1), 0) < 3;
    select array_agg(val order by random()) into v_choix from unnest(array[r.titre] || v_mauvaises) val;
    select i into v_pos from unnest(v_choix) with ordinality t(val, i) where val = r.titre;
    insert into public.questions (texte, choix1, choix2, choix3, choix4, bonne_reponse, categorie, date_quiz, image_url)
    values ('De quel drama est cette affiche ?', v_choix[1], v_choix[2], v_choix[3], v_choix[4], v_pos, 'affiche', p_date, r.poster_url);
    v_affiche := v_affiche + 1;
  end loop;
end $$;
revoke all on function public.generer_quiz_du_jour(date, integer) from public, anon, authenticated;
