-- HILO demo-credit game. Separate wallet: never reads or changes c8_accounts/withdrawable coins.
create table if not exists public.c8_hilo_demo_config (
  id boolean primary key default true check (id),
  enabled boolean not null default true,
  min_bet integer not null default 10 check (min_bet between 1 and 100000),
  max_bet integer not null default 1000 check (max_bet between min_bet and 100000),
  win_probability numeric not null default 0.25 check (win_probability between 0 and 1),
  updated_at timestamptz not null default now()
);
alter table public.c8_hilo_demo_config add column if not exists win_probability numeric not null default 0.25 check (win_probability between 0 and 1);
insert into public.c8_hilo_demo_config(id) values (true) on conflict (id) do nothing;

create table if not exists public.c8_hilo_demo_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points bigint not null default 10000 check (points >= 0),
  updated_at timestamptz not null default now()
);
create table if not exists public.c8_hilo_demo_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bet_type text not null,
  bet_amount integer not null check (bet_amount > 0),
  dice integer[] not null check (cardinality(dice) = 3),
  total integer not null,
  payout bigint not null default 0,
  points_before bigint not null,
  points_after bigint not null,
  created_at timestamptz not null default now()
);
alter table public.c8_hilo_demo_config enable row level security;
alter table public.c8_hilo_demo_wallets enable row level security;
alter table public.c8_hilo_demo_rounds enable row level security;
drop policy if exists c8_hilo_demo_config_read on public.c8_hilo_demo_config;
create policy c8_hilo_demo_config_read on public.c8_hilo_demo_config for select to authenticated using (true);
drop policy if exists c8_hilo_demo_wallet_read on public.c8_hilo_demo_wallets;
create policy c8_hilo_demo_wallet_read on public.c8_hilo_demo_wallets for select to authenticated using (auth.uid() = user_id);
drop policy if exists c8_hilo_demo_round_read on public.c8_hilo_demo_rounds;
create policy c8_hilo_demo_round_read on public.c8_hilo_demo_rounds for select to authenticated using (auth.uid() = user_id);
revoke all on public.c8_hilo_demo_config, public.c8_hilo_demo_wallets, public.c8_hilo_demo_rounds from anon, authenticated;
grant select on public.c8_hilo_demo_config to authenticated;
grant select on public.c8_hilo_demo_wallets, public.c8_hilo_demo_rounds to authenticated;

create or replace function public.c8_hilo_get_status()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_points bigint; v_cfg public.c8_hilo_demo_config%rowtype;
begin
 if v_uid is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
 insert into public.c8_hilo_demo_wallets(user_id) values(v_uid) on conflict(user_id) do nothing;
 select points into v_points from public.c8_hilo_demo_wallets where user_id=v_uid;
 select * into v_cfg from public.c8_hilo_demo_config where id=true;
 return jsonb_build_object('points',v_points,'enabled',v_cfg.enabled,'min_bet',v_cfg.min_bet,'max_bet',v_cfg.max_bet,'win_probability',v_cfg.win_probability);
end $$;

create or replace function public.c8_hilo_play(p_bet integer, p_bet_type text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 v_uid uuid := auth.uid(); v_cfg public.c8_hilo_demo_config%rowtype;
 v_dice integer[]; v_total integer; v_triple boolean; v_win boolean := false;
 v_multiplier integer := 0; v_payout bigint := 0; v_before bigint; v_after bigint; v_target_win boolean; v_attempt integer := 0;
begin
 if v_uid is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
 if p_bet is null or p_bet <= 0 then raise exception 'จำนวนเดิมพันไม่ถูกต้อง'; end if;
 if p_bet_type not in ('high','low','odd','even','triple','sum4','sum5','sum6','sum7','sum8','sum9','sum10','sum11','sum12','sum13','sum14','sum15','sum16','sum17') then raise exception 'ประเภทเดิมพันไม่ถูกต้อง'; end if;
 select * into v_cfg from public.c8_hilo_demo_config where id=true;
 if not found or not v_cfg.enabled then raise exception 'เกมปิดให้บริการชั่วคราว'; end if;
 if p_bet < v_cfg.min_bet or p_bet > v_cfg.max_bet then raise exception 'เดิมพันต้องอยู่ระหว่าง % ถึง % แต้ม',v_cfg.min_bet,v_cfg.max_bet; end if;
 insert into public.c8_hilo_demo_wallets(user_id) values(v_uid) on conflict(user_id) do nothing;
 select points into v_before from public.c8_hilo_demo_wallets where user_id=v_uid for update;
 if v_before < p_bet then raise exception 'แต้มเกมไม่เพียงพอ'; end if;
 v_target_win := random() < v_cfg.win_probability;
 loop
   v_attempt := v_attempt + 1;
   v_dice := array[1+floor(random()*6)::integer,1+floor(random()*6)::integer,1+floor(random()*6)::integer];
   v_total := v_dice[1]+v_dice[2]+v_dice[3];
   v_triple := v_dice[1]=v_dice[2] and v_dice[2]=v_dice[3];
   v_win := false; v_multiplier := 0;
   if p_bet_type='triple' then v_win:=v_triple; v_multiplier:=30;
   elsif not v_triple and p_bet_type='high' then v_win:=v_total between 11 and 17; v_multiplier:=2;
   elsif not v_triple and p_bet_type='low' then v_win:=v_total between 4 and 10; v_multiplier:=2;
   elsif not v_triple and p_bet_type='odd' then v_win:=mod(v_total,2)=1; v_multiplier:=2;
   elsif not v_triple and p_bet_type='even' then v_win:=mod(v_total,2)=0; v_multiplier:=2;
   elsif left(p_bet_type,3)='sum' then v_win:=not v_triple and v_total=substring(p_bet_type,4)::integer; v_multiplier:=case v_total when 4 then 50 when 5 then 18 when 6 then 14 when 7 then 12 when 8 then 8 when 9 then 6 when 10 then 6 when 11 then 6 when 12 then 6 when 13 then 8 when 14 then 12 when 15 then 14 when 16 then 18 when 17 then 50 else 0 end;
   end if;
   exit when v_win = v_target_win or v_attempt >= 1000;
 end loop;
 if v_win then v_payout:=p_bet::bigint*v_multiplier; end if;
 v_after:=v_before-p_bet+v_payout;
 update public.c8_hilo_demo_wallets set points=v_after,updated_at=now() where user_id=v_uid;
 insert into public.c8_hilo_demo_rounds(user_id,bet_type,bet_amount,dice,total,payout,points_before,points_after)
 values(v_uid,p_bet_type,p_bet,v_dice,v_total,v_payout,v_before,v_after);
 return jsonb_build_object('dice',v_dice,'total',v_total,'triple',v_triple,'won',v_win,'payout',v_payout,'points_after',v_after,'bet_type',p_bet_type);
end $$;

create or replace function public.c8_hilo_list_history()
returns setof jsonb language sql security definer set search_path = '' as $$
 select jsonb_build_object('id',id,'bet_type',bet_type,'bet_amount',bet_amount,'dice',dice,'total',total,'payout',payout,'points_after',points_after,'created_at',created_at)
 from public.c8_hilo_demo_rounds where user_id=auth.uid() order by created_at desc limit 20;
$$;

create or replace function public.c8_admin_get_hilo_config()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v public.c8_hilo_demo_config%rowtype;
begin
 if not public.c8_is_admin() then raise exception 'ไม่มีสิทธิ์ผู้ดูแล'; end if;
 select * into v from public.c8_hilo_demo_config where id=true;
 return jsonb_build_object('enabled',v.enabled,'min_bet',v.min_bet,'max_bet',v.max_bet,'win_probability',v.win_probability);
end $$;
create or replace function public.c8_admin_set_hilo_config(p_enabled boolean,p_min_bet integer,p_max_bet integer,p_win_probability numeric)
returns void language plpgsql security definer set search_path = '' as $$
begin
 if not public.c8_is_admin() then raise exception 'ไม่มีสิทธิ์ผู้ดูแล'; end if;
 if p_min_bet<1 or p_max_bet<p_min_bet or p_max_bet>100000 or p_win_probability<0 or p_win_probability>1 then raise exception 'ค่าตั้งค่าไม่ถูกต้อง'; end if;
 update public.c8_hilo_demo_config set enabled=p_enabled,min_bet=p_min_bet,max_bet=p_max_bet,win_probability=p_win_probability,updated_at=now() where id=true;
end $$;
revoke all on function public.c8_hilo_get_status(), public.c8_hilo_play(integer,text), public.c8_hilo_list_history(), public.c8_admin_get_hilo_config(), public.c8_admin_set_hilo_config(boolean,integer,integer,numeric) from public, anon;
grant execute on function public.c8_hilo_get_status(), public.c8_hilo_play(integer,text), public.c8_hilo_list_history() to authenticated;
grant execute on function public.c8_admin_get_hilo_config(), public.c8_admin_set_hilo_config(boolean,integer,integer) to authenticated;
