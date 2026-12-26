create table abilities(id bigserial primary key,character_id int not null references characters on delete cascade,
 code text not null,cooldown int not null default 2 check(cooldown between 0 and 9),enabled boolean not null default true,created_at timestamptz default now());
create table teams(user_id uuid primary key references profiles on delete cascade,card_ids bigint[] not null);
create table battles(id bigserial primary key,user_id uuid not null references profiles on delete cascade,
 state jsonb not null,status text not null default 'active',version int not null default 0,created_at timestamptz default now());
alter table abilities enable row level security; -- без политик: только сервер
alter table teams enable row level security;
alter table battles enable row level security;
create policy r on teams for select using(user_id=auth.uid());
create policy r on battles for select using(user_id=auth.uid());
-- награда: не более 5 побед в сутки
create function reward(p_user uuid) returns int language plpgsql security definer set search_path=public as $$
begin
 perform 1 from profiles where id=p_user for update;
 if (select count(*) from battles where user_id=p_user and status='won' and created_at>=current_date)>5 then return 0; end if;
 update profiles set coins=coins+100 where id=p_user; return 100;
end$$;
revoke execute on function reward(uuid) from public,anon,authenticated;

insert into abilities(character_id,code,cooldown)
select c.id,'async function execute(context, api) { '||v.code||' }',v.cd from characters c join (values
('Дозорный Брем','await api.applyEffect(context.ally, {type:"guard", duration:2});',2),
('Механик Юна','await api.heal(context.ally, 25);',2),
('Лучница Сайра','await api.damage(context.target, context.self.atk*0.8); await api.damage(context.target, context.self.atk*0.8);',2),
('Пилот Орсо','await api.damage(context.target, 30); await api.applyEffect(context.target, {type:"stun", duration:1});',3),
('Королева Углей','await api.damage(context.target, 40); await api.applyEffect(context.target, {type:"defDown", duration:2, value:12});',3),
('Навигатор Эхо','for (const e of context.enemies) await api.damage(e, 30);',3),
('Безымянный','await api.applyEffect(context.self, {type:"counter", duration:2});',3)) v(name,code,cd) on v.name=c.name;
update characters set ability_text='Бьёт по всем врагам' where name='Навигатор Эхо';
