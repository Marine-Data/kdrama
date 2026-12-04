-- Les titres des dramas passent en anglais (titre international).
-- L'ancien titre français est gardé dans titre_fr pour que la recherche le retrouve ;
-- les émissions qui n'avaient qu'un titre en hangeul le gardent dans titre_kr.
alter table public.dramas add column if not exists titre_fr text;

create temporary table titres_en (ancien text primary key, nouveau text not null) on commit drop;
insert into titres_en values
 ('100 jours en espionne','100 Days of Deception'),
 ('Comme un rat','Mousetrap'),
 ('Connextion (2024)','Connection'),
 ('La Traque dans le sang','Bloodhounds'),
 ('La vie rêvée de M. Kim','The Dream Life of Mr. Kim'),
 ('Le Garçon du dernier rang','Notes from the Last Row'),
 ('Les Pouvoirs de l''Ombre','Moving'),
 ('Mask Singer (Corée du Sud)','King of Mask Singer'),
 ('Que ça vous serve de leçon !','Teach You a Lesson'),
 ('Sauve qui pécho !','Single''s Inferno'),
 ('Super Wings, Paré au décollage','Super Wings'),
 ('1박 2일','2 Days & 1 Night'),
 ('KBS 드라마 스페셜','KBS Drama Special'),
 ('김병만의 정글의 법칙','Law of the Jungle'),
 ('나 혼자 산다','I Live Alone'),
 ('논스톱','Nonstop'),
 ('놀라운 토요일','Amazing Saturday'),
 ('놀면 뭐하니?','Hangout with Yoo'),
 ('라디오스타','Radio Star'),
 ('무한도전','Infinite Challenge'),
 ('미운 우리 새끼','My Little Old Boy'),
 ('방구석1열','Movieroom'),
 ('아이돌 라디오','Idol Radio'),
 ('유 퀴즈 온 더 블럭','You Quiz on the Block'),
 ('유희열의 스케치북','Yu Hee-yeol''s Sketchbook'),
 ('취사병 전설이 되다','The Legend of Kitchen Soldier');

update public.dramas d set
  titre_fr = case when d.titre ~ '[가-힣]' then d.titre_fr else d.titre end,
  titre_kr = case when d.titre ~ '[가-힣]' and d.titre_kr is null then d.titre else d.titre_kr end,
  titre = t.nouveau
from titres_en t where d.titre = t.ancien;

-- Les tables qui gardent le titre en texte suivent.
update public.a_voir a set titre = t.nouveau from titres_en t where a.titre = t.ancien;
update public.rappels_episodes r set titre = t.nouveau from titres_en t where r.titre = t.ancien;
update public.tierlist_items i set element_label = t.nouveau from titres_en t where i.element_label = t.ancien;
update public.notifications_interactions n set titre = t.nouveau from titres_en t where n.titre = t.ancien;
