alter table profiles add nickname text check(char_length(nickname) between 3 and 20), add xp int not null default 0;
create table achievements(user_id uuid references profiles on delete cascade,code text,unlocked_at timestamptz default now(),primary key(user_id,code));
alter table achievements enable row level security;
create policy r on achievements for select using(user_id=auth.uid());
create function set_nickname(p_name text) returns void language sql security definer set search_path=public as
$$update profiles set nickname=trim(p_name) where id=auth.uid()$$;
create function check_achievements() returns void language sql security definer set search_path=public as $$
 insert into achievements(user_id,code) select auth.uid(),v.code from (values
  ('Первый пак',(select count(*) from pack_openings where user_id=auth.uid()),1),
  ('Коллекционер: 5 персонажей',(select count(distinct character_id) from user_cards where user_id=auth.uid()),5),
  ('Первая победа',(select count(*) from battles where user_id=auth.uid() and status='won'),1),
  ('Ветеран: 25 побед',(select count(*) from battles where user_id=auth.uid() and status='won'),25)
 ) v(code,n,need) where v.n>=v.need and auth.uid() is not null on conflict do nothing $$;
revoke execute on function set_nickname(text),check_achievements() from public,anon;
grant execute on function set_nickname(text),check_achievements() to authenticated;
create function pack_xp() returns trigger language plpgsql security definer set search_path=public as
$$begin update profiles set xp=xp+10 where id=new.user_id; return new; end$$;
create trigger xp after insert on pack_openings for each row execute function pack_xp();
create or replace function reward(p_user uuid) returns int language plpgsql security definer set search_path=public as $$
begin
 perform 1 from profiles where id=p_user for update;
 if (select count(*) from battles where user_id=p_user and status='won' and created_at>=current_date)>5 then return 0; end if;
 update profiles set coins=coins+100,xp=xp+50 where id=p_user; return 100;
end$$;
