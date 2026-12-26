alter table universes add description text not null default '', add image_url text, add enabled boolean not null default true;
alter table packs add universe_id int references universes, add character_ids int[], add starts_at timestamptz, add ends_at timestamptz;
alter table profiles add blocked boolean not null default false;
insert into storage.buckets(id,name,public) values('art','art',true) on conflict do nothing;
drop policy r on packs;
create policy r on packs for select using(enabled and coalesce(starts_at<=now(),true) and coalesce(ends_at>now(),true));
create function guard_blocked() returns trigger language plpgsql as
$$begin if old.blocked and new.coins<>old.coins then raise exception 'Аккаунт заблокирован'; end if; return new; end$$;
create trigger blocked before update on profiles for each row execute function guard_blocked();

create or replace function open_pack(p_pack int) returns int[] language plpgsql security definer set search_path=public as $$
declare pk packs; bal int; rar text; cid int; got int[]:='{}'; pool int[];
begin
 select * into pk from packs where id=p_pack and enabled and coalesce(starts_at<=now(),true) and coalesce(ends_at>now(),true);
 if not found then raise exception 'Пак недоступен'; end if;
 select coins into bal from profiles where id=auth.uid() for update;
 if bal is null or bal<pk.cost then raise exception 'Недостаточно монет'; end if;
 select array_agg(c.id) into pool from characters c join universes u on u.id=c.universe_id
  where c.published and u.enabled and (pk.universe_id is null or c.universe_id=pk.universe_id)
  and (pk.character_ids is null or c.id=any(pk.character_ids));
 for i in 1..pk.size loop
  select w.key into rar from jsonb_each_text(pk.weights) w
   where w.value::numeric>0 and exists(select 1 from characters c where c.rarity=w.key and c.id=any(pool))
   order by -ln(1-random())/w.value::numeric limit 1;
  if rar is null then raise exception 'В паке нет карт'; end if;
  select id into cid from characters where rarity=rar and id=any(pool) order by random() limit 1;
  insert into user_cards(user_id,character_id) values(auth.uid(),cid);
  got:=got||cid;
 end loop;
 update profiles set coins=coins-pk.cost where id=auth.uid();
 insert into pack_openings(user_id,pack_name,character_ids) values(auth.uid(),pk.name,got);
 return got;
end$$;

create function upgrade_card(p_card bigint) returns void language plpgsql security definer set search_path=public as $$
declare lv int;
begin
 perform 1 from profiles where id=auth.uid() for update;
 select level into lv from user_cards where id=p_card and user_id=auth.uid();
 if lv is null or lv>=10 then raise exception 'Улучшение недоступно'; end if;
 update profiles set coins=coins-lv*100 where id=auth.uid() and coins>=lv*100;
 if not found then raise exception 'Недостаточно монет'; end if;
 update user_cards set level=level+1 where id=p_card;
end$$;
revoke execute on function upgrade_card(bigint) from public,anon;
grant execute on function upgrade_card(bigint) to authenticated;
