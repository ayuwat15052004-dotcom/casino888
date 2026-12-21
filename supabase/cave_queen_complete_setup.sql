-- CAVE QUEEN COMPLETE SETUP
-- Run this whole script in Supabase SQL Editor.
-- It preserves existing member accounts, credits, and transaction history.
-- It creates/updates only Cave Queen tables and RPC functions.
-- Prerequisites: existing c8_accounts, c8_balance_adjustments, c8_admin_audit_logs, and c8_is_admin().

create table if not exists public.c8_cave_queen_state (user_id uuid primary key references auth.users(id) on delete cascade, spins_remaining integer not null default 0 check (spins_remaining >= 0), base_bet bigint not null default 0 check (base_bet >= 0), updated_at timestamptz not null default now()); create table if not exists public.c8_cave_queen_history (id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade, request_id uuid not null, result jsonb not null, created_at timestamptz not null default now(), unique(user_id, request_id)); alter table public.c8_cave_queen_state enable row level security; alter table public.c8_cave_queen_history enable row level security; revoke all on public.c8_cave_queen_state, public.c8_cave_queen_history from anon, authenticated; create or replace function public.c8_cave_queen_get_status() returns jsonb language plpgsql security definer set search_path = '' as $$ declare v_uid uuid := auth.uid(); v_balance numeric; v_spins integer; v_bet bigint; begin if v_uid is null then raise exception 'Authentication required'; end if; select a.balance into v_balance from public.c8_accounts a where a.user_id=v_uid order by a.created_at limit 1; if not found then raise exception 'ไม่พบบัญชีหลัก'; end if; insert into public.c8_cave_queen_state(user_id) values(v_uid) on conflict(user_id) do nothing; select s.spins_remaining,s.base_bet into v_spins,v_bet from public.c8_cave_queen_state s where s.user_id=v_uid; return jsonb_build_object('coins',trunc(v_balance),'spins_remaining',v_spins,'base_bet',v_bet,'min_bet',1,'max_bet',500); end; $$; create or replace function public.c8_cave_queen_play(p_bet bigint,p_request_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$ declare v_uid uuid:=auth.uid(); v_account_id uuid; v_account_name text; v_balance numeric; v_state_spins integer; v_base_bet bigint; v_is_free boolean; v_bet bigint; v_reels smallint[]:=array[]::smallint[]; v_symbol smallint; v_scatter integer:=0; v_awarded integer:=0; v_best_mult bigint:=0; v_target smallint; v_len integer; v_mult bigint; v_payout bigint:=0; v_new_balance numeric; v_left integer; v_existing jsonb; v_result jsonb; v_roll numeric; v_row integer; v_reel integer; begin if v_uid is null then raise exception 'Authentication required'; end if; if p_request_id is null then raise exception 'Invalid request id'; end if; select a.id,a.name,a.balance into v_account_id,v_account_name,v_balance from public.c8_accounts a where a.user_id=v_uid order by a.created_at limit 1 for update; if not found then raise exception 'ไม่พบบัญชีหลัก'; end if; select h.result into v_existing from public.c8_cave_queen_history h where h.user_id=v_uid and h.request_id=p_request_id; if v_existing is not null then return v_existing || jsonb_build_object('replay',true); end if; insert into public.c8_cave_queen_state(user_id) values(v_uid) on conflict(user_id) do nothing; select s.spins_remaining,s.base_bet into v_state_spins,v_base_bet from public.c8_cave_queen_state s where s.user_id=v_uid for update; v_is_free:=v_state_spins>0; if v_is_free then v_bet:=v_base_bet; else if p_bet is null or p_bet<1 or p_bet>500 then raise exception 'เดิมพันต้องอยู่ระหว่าง 1 ถึง 500 เครดิต'; end if; if v_balance<p_bet then raise exception 'เครดิตคงเหลือไม่เพียงพอ'; end if; v_bet:=p_bet; end if; for i in 1..30 loop v_roll:=random(); if v_roll<0.045 then v_symbol:=7; v_scatter:=v_scatter+1; elsif v_roll<0.105 then v_symbol:=6; else v_symbol:=floor(random()*9)::smallint+1; end if; v_reels:=array_append(v_reels,v_symbol); end loop; if v_scatter>=4 and not v_is_free then v_awarded:=12; end if; for v_row in 0..4 loop v_target:=v_reels[v_row+1]; if v_target=6 then v_target:=null; for v_reel in 0..5 loop if v_reels[v_reel*5+v_row+1] not in (6,7) then v_target:=v_reels[v_reel*5+v_row+1]; exit; end if; end loop; end if; if v_target is null or v_target=7 then continue; end if; v_len:=0; for v_reel in 0..5 loop v_symbol:=v_reels[v_reel*5+v_row+1]; if v_symbol=v_target or v_symbol=6 then v_len:=v_len+1; else exit; end if; end loop; v_mult:=case v_len when 3 then 2 when 4 then 5 when 5 then 10 when 6 then 20 else 0 end; if v_mult>v_best_mult then v_best_mult:=v_mult; end if; end loop; v_payout:=v_bet*v_best_mult; if v_is_free then v_left:=greatest(0,v_state_spins-1); v_new_balance:=v_balance+v_payout; update public.c8_accounts set balance=v_new_balance,updated_at=now() where id=v_account_id; if v_payout>0 then insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note) values(v_uid,v_account_id,v_account_name,'increase',v_payout,v_balance,v_new_balance,'game','Cave Queen payout'); end if; update public.c8_cave_queen_state set spins_remaining=v_left,base_bet=case when v_left=0 then 0 else v_base_bet end,updated_at=now() where user_id=v_uid; else v_left:=v_awarded; v_new_balance:=v_balance-v_bet+v_payout; update public.c8_accounts set balance=v_new_balance,updated_at=now() where id=v_account_id; insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note) values(v_uid,v_account_id,v_account_name,'decrease',v_bet,v_balance,v_balance-v_bet,'game','Cave Queen bet'); if v_payout>0 then insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note) values(v_uid,v_account_id,v_account_name,'increase',v_payout,v_balance-v_bet,v_new_balance,'game','Cave Queen payout'); end if; update public.c8_cave_queen_state set spins_remaining=v_left,base_bet=case when v_awarded>0 then v_bet else 0 end,updated_at=now() where user_id=v_uid; end if; v_result:=jsonb_build_object('replay',false,'reels',to_jsonb(v_reels),'payout',v_payout,'coins_after',trunc(v_new_balance),'spins_remaining',v_left,'free_spins_awarded',v_awarded,'is_free_spin',v_is_free,'scatter_count',v_scatter,'multiplier',v_best_mult,'bet',case when v_is_free then 0 else v_bet end); insert into public.c8_cave_queen_history(user_id,request_id,result) values(v_uid,p_request_id,v_result); return v_result; end; $$; revoke all on function public.c8_cave_queen_get_status() from public,anon; revoke all on function public.c8_cave_queen_play(bigint,uuid) from public,anon; grant execute on function public.c8_cave_queen_get_status() to authenticated; grant execute on function public.c8_cave_queen_play(bigint,uuid) to authenticated;

-- Cave Queen transparent, admin-configurable game parameters.
create table if not exists public.c8_cave_queen_config (
  id integer primary key default 1 check (id = 1),
  scatter_probability numeric not null default 0.045 check (scatter_probability >= 0 and scatter_probability <= 0.25),
  wild_probability numeric not null default 0.06 check (wild_probability >= 0 and wild_probability <= 0.25),
  mult_3 bigint not null default 2 check (mult_3 between 0 and 1000),
  mult_4 bigint not null default 5 check (mult_4 between 0 and 1000),
  mult_5 bigint not null default 10 check (mult_5 between 0 and 1000),
  mult_6 bigint not null default 20 check (mult_6 between 0 and 1000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
insert into public.c8_cave_queen_config(id) values (1) on conflict(id) do nothing;
alter table public.c8_cave_queen_config enable row level security;
revoke all on public.c8_cave_queen_config from anon, authenticated;


create or replace function public.c8_cave_queen_get_public_config()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'scatter_probability',scatter_probability,
    'wild_probability',wild_probability,
    'mult_3',mult_3,'mult_4',mult_4,'mult_5',mult_5,'mult_6',mult_6
  ) from public.c8_cave_queen_config where id=1;
$$;
revoke all on function public.c8_cave_queen_get_public_config() from public,anon;
grant execute on function public.c8_cave_queen_get_public_config() to authenticated;

create or replace function public.c8_admin_get_cave_queen_config()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  if not coalesce(public.c8_is_admin(), false) then raise exception 'Admin access required'; end if;
  select jsonb_build_object(
    'scatter_probability',scatter_probability,
    'wild_probability',wild_probability,
    'mult_3',mult_3,'mult_4',mult_4,'mult_5',mult_5,'mult_6',mult_6,
    'updated_at',updated_at
  ) into v from public.c8_cave_queen_config where id=1;
  return v;
end; $$;

create or replace function public.c8_admin_set_cave_queen_config(
  p_scatter_probability numeric,p_wild_probability numeric,
  p_mult_3 bigint,p_mult_4 bigint,p_mult_5 bigint,p_mult_6 bigint
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_before jsonb; v_after jsonb; v_actor uuid := auth.uid();
begin
  if not coalesce(public.c8_is_admin(), false) then raise exception 'Admin access required'; end if;
  if p_scatter_probability is null or p_wild_probability is null
     or p_scatter_probability < 0 or p_scatter_probability > 0.25
     or p_wild_probability < 0 or p_wild_probability > 0.25
     or p_scatter_probability + p_wild_probability > 0.50
     or p_mult_3 not between 0 and 1000 or p_mult_4 not between 0 and 1000
     or p_mult_5 not between 0 and 1000 or p_mult_6 not between 0 and 1000 then
    raise exception 'Invalid game configuration';
  end if;
  select to_jsonb(c) into v_before from public.c8_cave_queen_config c where id=1 for update;
  update public.c8_cave_queen_config set
    scatter_probability=p_scatter_probability,wild_probability=p_wild_probability,
    mult_3=p_mult_3,mult_4=p_mult_4,mult_5=p_mult_5,mult_6=p_mult_6,
    updated_at=now(),updated_by=v_actor where id=1;
  select to_jsonb(c) into v_after from public.c8_cave_queen_config c where id=1;
  insert into public.c8_admin_audit_logs(actor_id,action,details)
  values(v_actor,'cave_queen_config_updated',jsonb_build_object('before',v_before,'after',v_after));
  return v_after;
end; $$;

revoke all on function public.c8_admin_get_cave_queen_config() from public,anon;
revoke all on function public.c8_admin_set_cave_queen_config(numeric,numeric,bigint,bigint,bigint,bigint) from public,anon;
grant execute on function public.c8_admin_get_cave_queen_config() to authenticated;
grant execute on function public.c8_admin_set_cave_queen_config(numeric,numeric,bigint,bigint,bigint,bigint) to authenticated;

create or replace function public.c8_cave_queen_play(p_bet bigint,p_request_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$ declare v_uid uuid:=auth.uid(); v_account_id uuid; v_account_name text; v_balance numeric; v_state_spins integer; v_base_bet bigint; v_is_free boolean; v_bet bigint; v_reels smallint[]:=array[]::smallint[]; v_symbol smallint; v_scatter integer:=0; v_awarded integer:=0; v_best_mult bigint:=0; v_target smallint; v_len integer; v_mult bigint; v_payout bigint:=0; v_new_balance numeric; v_left integer; v_existing jsonb; v_result jsonb; v_roll numeric; v_row integer; v_reel integer; v_scatter_probability numeric; v_wild_probability numeric; v_mult_3 bigint; v_mult_4 bigint; v_mult_5 bigint; v_mult_6 bigint; begin if v_uid is null then raise exception 'Authentication required'; end if; if p_request_id is null then raise exception 'Invalid request id'; end if; select c.scatter_probability,c.wild_probability,c.mult_3,c.mult_4,c.mult_5,c.mult_6 into v_scatter_probability,v_wild_probability,v_mult_3,v_mult_4,v_mult_5,v_mult_6 from public.c8_cave_queen_config c where c.id=1; if not found then raise exception 'Game configuration is missing'; end if; select a.id,a.name,a.balance into v_account_id,v_account_name,v_balance from public.c8_accounts a where a.user_id=v_uid order by a.created_at limit 1 for update; if not found then raise exception 'ไม่พบบัญชีหลัก'; end if; select h.result into v_existing from public.c8_cave_queen_history h where h.user_id=v_uid and h.request_id=p_request_id; if v_existing is not null then return v_existing || jsonb_build_object('replay',true); end if; insert into public.c8_cave_queen_state(user_id) values(v_uid) on conflict(user_id) do nothing; select s.spins_remaining,s.base_bet into v_state_spins,v_base_bet from public.c8_cave_queen_state s where s.user_id=v_uid for update; v_is_free:=v_state_spins>0; if v_is_free then v_bet:=v_base_bet; else if p_bet is null or p_bet<1 or p_bet>500 then raise exception 'เดิมพันต้องอยู่ระหว่าง 1 ถึง 500 เครดิต'; end if; if v_balance<p_bet then raise exception 'เครดิตคงเหลือไม่เพียงพอ'; end if; v_bet:=p_bet; end if; for i in 1..30 loop v_roll:=random(); if v_roll<v_scatter_probability then v_symbol:=7; v_scatter:=v_scatter+1; elsif v_roll<(v_scatter_probability+v_wild_probability) then v_symbol:=6; else v_symbol:=case floor(random()*7)::integer when 0 then 1 when 1 then 2 when 2 then 3 when 3 then 4 when 4 then 5 when 5 then 8 else 9 end; end if; v_reels:=array_append(v_reels,v_symbol); end loop; if v_scatter>=4 and not v_is_free then v_awarded:=12; end if; for v_row in 0..4 loop v_target:=v_reels[v_row+1]; if v_target=6 then v_target:=null; for v_reel in 0..5 loop if v_reels[v_reel*5+v_row+1] not in (6,7) then v_target:=v_reels[v_reel*5+v_row+1]; exit; end if; end loop; end if; if v_target is null or v_target=7 then continue; end if; v_len:=0; for v_reel in 0..5 loop v_symbol:=v_reels[v_reel*5+v_row+1]; if v_symbol=v_target or v_symbol=6 then v_len:=v_len+1; else exit; end if; end loop; v_mult:=case v_len when 3 then v_mult_3 when 4 then v_mult_4 when 5 then v_mult_5 when 6 then v_mult_6 else 0 end; if v_mult>v_best_mult then v_best_mult:=v_mult; end if; end loop; v_payout:=v_bet*v_best_mult; if v_is_free then v_left:=greatest(0,v_state_spins-1); v_new_balance:=v_balance+v_payout; update public.c8_accounts set balance=v_new_balance,updated_at=now() where id=v_account_id; if v_payout>0 then insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note) values(v_uid,v_account_id,v_account_name,'increase',v_payout,v_balance,v_new_balance,'game','Cave Queen payout'); end if; update public.c8_cave_queen_state set spins_remaining=v_left,base_bet=case when v_left=0 then 0 else v_base_bet end,updated_at=now() where user_id=v_uid; else v_left:=v_awarded; v_new_balance:=v_balance-v_bet+v_payout; update public.c8_accounts set balance=v_new_balance,updated_at=now() where id=v_account_id; insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note) values(v_uid,v_account_id,v_account_name,'decrease',v_bet,v_balance,v_balance-v_bet,'game','Cave Queen bet'); if v_payout>0 then insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note) values(v_uid,v_account_id,v_account_name,'increase',v_payout,v_balance-v_bet,v_new_balance,'game','Cave Queen payout'); end if; update public.c8_cave_queen_state set spins_remaining=v_left,base_bet=case when v_awarded>0 then v_bet else 0 end,updated_at=now() where user_id=v_uid; end if; v_result:=jsonb_build_object('replay',false,'reels',to_jsonb(v_reels),'payout',v_payout,'coins_after',trunc(v_new_balance),'spins_remaining',v_left,'free_spins_awarded',v_awarded,'is_free_spin',v_is_free,'scatter_count',v_scatter,'multiplier',v_best_mult,'bet',case when v_is_free then 0 else v_bet end); insert into public.c8_cave_queen_history(user_id,request_id,result) values(v_uid,p_request_id,v_result); return v_result; end; $$; 
