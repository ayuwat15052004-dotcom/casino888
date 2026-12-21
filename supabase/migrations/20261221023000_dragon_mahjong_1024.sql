-- Dragon Mahjong 1024: separate game state/history, shared CASINO888 member balance.
create table if not exists public.c8_dragon_mahjong_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  spins_remaining integer not null default 0 check (spins_remaining >= 0),
  base_bet bigint not null default 0 check (base_bet >= 0),
  free_multiplier integer not null default 1 check (free_multiplier in (1,2,3,5)),
  updated_at timestamptz not null default now()
);
create table if not exists public.c8_dragon_mahjong_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  unique(user_id, request_id)
);
alter table public.c8_dragon_mahjong_state enable row level security;
alter table public.c8_dragon_mahjong_history enable row level security;
revoke all on public.c8_dragon_mahjong_state, public.c8_dragon_mahjong_history from anon, authenticated;

create or replace function public.c8_dragon_mahjong_get_status()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_balance numeric; v_spins integer; v_bet bigint; v_mult integer;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  select a.balance into v_balance from public.c8_accounts a where a.user_id=v_uid order by a.created_at limit 1;
  if not found then raise exception 'ไม่พบบัญชีหลัก'; end if;
  insert into public.c8_dragon_mahjong_state(user_id) values(v_uid) on conflict(user_id) do nothing;
  select s.spins_remaining,s.base_bet,s.free_multiplier into v_spins,v_bet,v_mult
    from public.c8_dragon_mahjong_state s where s.user_id=v_uid;
  return jsonb_build_object('coins',trunc(v_balance),'spins_remaining',v_spins,'base_bet',v_bet,'multiplier',v_mult,'min_bet',1,'max_bet',500);
end; $$;

create or replace function public.c8_dragon_mahjong_play(p_bet bigint,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid:=auth.uid(); v_account_id uuid; v_account_name text; v_balance numeric;
  v_spins integer; v_base_bet bigint; v_free boolean; v_bet bigint; v_mult integer;
  v_reels smallint[]:=array[]::smallint[]; v_symbol smallint; v_scatter integer:=0;
  v_awarded integer:=0; v_left integer; v_new_balance numeric; v_existing jsonb; v_result jsonb;
  v_roll numeric; v_col integer; v_row integer; v_target integer; v_count integer;
  v_run integer; v_ways bigint; v_factor bigint; v_payout numeric:=0;
  v_next_mult integer;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_request_id is null then raise exception 'Invalid request id'; end if;
  select a.id,a.name,a.balance into v_account_id,v_account_name,v_balance
    from public.c8_accounts a where a.user_id=v_uid order by a.created_at limit 1 for update;
  if not found then raise exception 'ไม่พบบัญชีหลัก'; end if;
  select h.result into v_existing from public.c8_dragon_mahjong_history h
    where h.user_id=v_uid and h.request_id=p_request_id;
  if v_existing is not null then return v_existing || jsonb_build_object('replay',true); end if;
  insert into public.c8_dragon_mahjong_state(user_id) values(v_uid) on conflict(user_id) do nothing;
  select s.spins_remaining,s.base_bet,s.free_multiplier into v_spins,v_base_bet,v_mult
    from public.c8_dragon_mahjong_state s where s.user_id=v_uid for update;
  v_free:=v_spins>0;
  if v_free then
    v_bet:=v_base_bet; v_mult:=coalesce(v_mult,1);
  else
    if p_bet is null or p_bet<1 or p_bet>500 then raise exception 'เดิมพันต้องอยู่ระหว่าง 1 ถึง 500 เครดิต'; end if;
    if v_balance<p_bet then raise exception 'เครดิตคงเหลือไม่เพียงพอ'; end if;
    v_bet:=p_bet; v_mult:=1;
  end if;

  -- 5 reels x 4 rows. Symbols 1-5 are Mahjong tiles, 6 wild, 7 scatter.
  for i in 1..20 loop
    v_roll:=random();
    if v_roll<0.035 then v_symbol:=7; v_scatter:=v_scatter+1;
    elsif v_roll<0.085 then v_symbol:=6;
    else v_symbol:=floor(random()*5)::smallint+1;
    end if;
    v_reels:=array_append(v_reels,v_symbol);
  end loop;
  if v_scatter>=4 and not v_free then v_awarded:=12; end if;

  -- Left-to-right 1024-way wins. Wilds substitute for each regular tile.
  for v_target in 1..5 loop
    v_ways:=1; v_run:=0;
    for v_col in 0..4 loop
      v_count:=0;
      for v_row in 0..3 loop
        v_symbol:=v_reels[v_col*4+v_row+1];
        if v_symbol=v_target or v_symbol=6 then v_count:=v_count+1; end if;
      end loop;
      if v_count=0 then exit; end if;
      v_ways:=v_ways*v_count; v_run:=v_run+1;
    end loop;
    if v_run>=3 then
      v_factor:=case v_run when 3 then 1 when 4 then 3 when 5 then 8 else 0 end;
      v_payout:=v_payout+(v_bet::numeric*v_ways::numeric*v_factor::numeric*v_mult::numeric/5);
    end if;
  end loop;
  v_payout:=trunc(v_payout);
  if v_payout>9223372036854775807 then raise exception 'รางวัลเกินขีดจำกัด'; end if;

  if v_free then
    v_left:=greatest(0,v_spins-1);
    v_new_balance:=v_balance+v_payout;
    update public.c8_accounts set balance=v_new_balance,updated_at=now() where id=v_account_id;
    if v_payout>0 then
      insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note)
      values(v_uid,v_account_id,v_account_name,'increase',v_payout,v_balance,v_new_balance,'game','Dragon Mahjong payout');
    end if;
    v_next_mult:=case v_mult when 1 then 2 when 2 then 3 when 3 then 5 else 5 end;
    update public.c8_dragon_mahjong_state set spins_remaining=v_left,
      base_bet=case when v_left=0 then 0 else v_base_bet end,
      free_multiplier=case when v_left=0 then 1 else v_next_mult end,updated_at=now()
      where user_id=v_uid;
  else
    v_left:=v_awarded;
    v_new_balance:=v_balance-v_bet+v_payout;
    update public.c8_accounts set balance=v_new_balance,updated_at=now() where id=v_account_id;
    insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note)
      values(v_uid,v_account_id,v_account_name,'decrease',v_bet,v_balance,v_balance-v_bet,'game','Dragon Mahjong bet');
    if v_payout>0 then
      insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note)
        values(v_uid,v_account_id,v_account_name,'increase',v_payout,v_balance-v_bet,v_new_balance,'game','Dragon Mahjong payout');
    end if;
    update public.c8_dragon_mahjong_state set spins_remaining=v_left,
      base_bet=case when v_awarded>0 then v_bet else 0 end,
      free_multiplier=1,updated_at=now() where user_id=v_uid;
  end if;
  v_result:=jsonb_build_object('replay',false,'reels',to_jsonb(v_reels),'payout',v_payout,
    'coins_after',trunc(v_new_balance),'spins_remaining',v_left,'free_spins_awarded',v_awarded,
    'is_free_spin',v_free,'scatter_count',v_scatter,'multiplier',v_mult,'bet',case when v_free then 0 else v_bet end);
  insert into public.c8_dragon_mahjong_history(user_id,request_id,result) values(v_uid,p_request_id,v_result);
  return v_result;
end; $$;
revoke all on function public.c8_dragon_mahjong_get_status() from public,anon;
revoke all on function public.c8_dragon_mahjong_play(bigint,uuid) from public,anon;
grant execute on function public.c8_dragon_mahjong_get_status() to authenticated;
grant execute on function public.c8_dragon_mahjong_play(bigint,uuid) to authenticated;
