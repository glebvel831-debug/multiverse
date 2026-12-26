create table universes(id serial primary key,name text unique not null);
create table characters(id serial primary key,universe_id int not null references universes,name text not null,
 rarity text not null check(rarity in('common','uncommon','rare','epic','legendary','mythic','secret')),
 hp int not null,atk int not null,def int not null,spd int not null,
 ability_name text not null,ability_text text not null,image_url text,published boolean not null default true);
create table packs(id serial primary key,name text not null,cost int not null check(cost>0),
 size int not null check(size between 1 and 10),weights jsonb not null,enabled boolean not null default true);
create table profiles(id uuid primary key references auth.users on delete cascade,coins int not null default 500 check(coins>=0),last_daily date);
create table user_cards(id bigserial primary key,user_id uuid not null references profiles on delete cascade,
 character_id int not null references characters,level int not null default 1,xp int not null default 0);
create table pack_openings(id bigserial primary key,user_id uuid not null references profiles on delete cascade,
 pack_name text not null,character_ids int[] not null,created_at timestamptz not null default now());

create function new_user() returns trigger language plpgsql security definer set search_path=public as
$$begin insert into profiles(id) values(new.id);return new;end$$;
create trigger on_signup after insert on auth.users for each row execute function new_user();
insert into profiles(id) select id from auth.users;

alter table universes enable row level security;
alter table characters enable row level security;
alter table packs enable row level security;
alter table profiles enable row level security;
alter table user_cards enable row level security;
alter table pack_openings enable row level security;
-- только чтение: политик на запись нет, всё меняют функции ниже
create policy r on universes for select using(true);
create policy r on characters for select using(published or exists(select 1 from user_cards u where u.character_id=characters.id and u.user_id=auth.uid()));
create policy r on packs for select using(enabled);
create policy r on profiles for select using(id=auth.uid());
create policy r on user_cards for select using(user_id=auth.uid());
create policy r on pack_openings for select using(user_id=auth.uid());

create function open_pack(p_pack int) returns int[] language plpgsql security definer set search_path=public as $$
declare pk packs; bal int; rar text; cid int; got int[]:='{}';
begin
 select * into pk from packs where id=p_pack and enabled;
 if not found then raise exception 'Пак недоступен'; end if;
 select coins into bal from profiles where id=auth.uid() for update;
 if bal is null or bal<pk.cost then raise exception 'Недостаточно монет'; end if;
 for i in 1..pk.size loop
  select w.key into rar from jsonb_each_text(pk.weights) w
   where w.value::numeric>0 and exists(select 1 from characters c where c.rarity=w.key and c.published)
   order by -ln(1-random())/w.value::numeric limit 1;
  if rar is null then raise exception 'В паке нет карт'; end if;
  select id into cid from characters where rarity=rar and published order by random() limit 1;
  insert into user_cards(user_id,character_id) values(auth.uid(),cid);
  got:=got||cid;
 end loop;
 update profiles set coins=coins-pk.cost where id=auth.uid();
 insert into pack_openings(user_id,pack_name,character_ids) values(auth.uid(),pk.name,got);
 return got;
end$$;
create function claim_daily() returns void language plpgsql security definer set search_path=public as $$
begin
 update profiles set coins=coins+200,last_daily=current_date where id=auth.uid() and (last_daily is null or last_daily<current_date);
 if not found then raise exception 'Награда за сегодня уже получена'; end if;
end$$;
revoke execute on function open_pack(int),claim_daily() from public,anon;
grant execute on function open_pack(int),claim_daily() to authenticated;

insert into universes(name) values('Пепельный Предел'),('Орбита Веги');
insert into characters(universe_id,name,rarity,hp,atk,def,spd,ability_name,ability_text) values
(1,'Дозорный Брем','common',90,18,14,10,'Стойка','Защищает союзника на 1 ход'),
(2,'Механик Юна','uncommon',95,20,12,16,'Полевой ремонт','Восстанавливает 25 HP'),
(1,'Лучница Сайра','rare',85,30,10,22,'Двойной выстрел','Атакует дважды'),
(2,'Пилот Орсо','epic',110,32,16,20,'Импульс','Оглушает на 1 ход'),
(1,'Королева Углей','legendary',140,38,22,15,'Раскол брони','Снижает защиту врага на 2 хода'),
(2,'Навигатор Эхо','mythic',130,44,20,28,'Петля','Получает дополнительный ход'),
(1,'Безымянный','secret',160,48,26,24,'Отражение','Контратакует 2 хода');
insert into packs(name,cost,size,weights) values
('Standard Pack',100,3,'{"common":60,"uncommon":25,"rare":10,"epic":4,"legendary":0.9,"mythic":0.09,"secret":0.01}'),
('Rare Pack',250,3,'{"uncommon":50,"rare":35,"epic":12,"legendary":2.7,"mythic":0.27,"secret":0.03}'),
('Legendary Pack',800,3,'{"epic":70,"legendary":26,"mythic":3.5,"secret":0.5}');
