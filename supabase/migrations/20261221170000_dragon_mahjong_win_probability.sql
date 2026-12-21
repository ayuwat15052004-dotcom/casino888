-- Dragon Mahjong: admin-controlled, member-visible chance of a paying result.
create table if not exists public.c8_dragon_mahjong_config (
  id integer primary key check (id=1),
  win_probability numeric not null default 0.10 check (win_probability between 0 and 1),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
insert into public.c8_dragon_mahjong_config(id) values(1) on conflict(id) do nothing;
alter table public.c8_dragon_mahjong_config enable row level security;
revoke all on public.c8_dragon_mahjong_config from public,anon,authenticated;

create or replace function public.c8_dragon_mahjong_get_public_config()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('win_probability',c.win_probability)
  from public.c8_dragon_mahjong_config c where c.id=1;
$$;
revoke all on function public.c8_dragon_mahjong_get_public_config() from public,anon;
grant execute on function public.c8_dragon_mahjong_get_public_config() to authenticated;

create or replace function public.c8_admin_get_dragon_mahjong_config()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  if not coalesce(public.c8_is_admin(),false) then raise exception 'Admin access required'; end if;
  select jsonb_build_object('win_probability',c.win_probability,'updated_at',c.updated_at)
  into v from public.c8_dragon_mahjong_config c where c.id=1;
  return v;
end; $$;

create or replace function public.c8_admin_set_dragon_mahjong_config(p_win_probability numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_before jsonb; v_after jsonb; v_actor uuid:=auth.uid();
begin
  if not coalesce(public.c8_is_admin(),false) then raise exception 'Admin access required'; end if;
  if p_win_probability is null or p_win_probability<0 or p_win_probability>1 then
    raise exception 'Win probability must be between 0 and 1';
  end if;
  select to_jsonb(c) into v_before from public.c8_dragon_mahjong_config c where id=1 for update;
  update public.c8_dragon_mahjong_config
  set win_probability=p_win_probability,updated_at=now(),updated_by=v_actor where id=1;
  select to_jsonb(c) into v_after from public.c8_dragon_mahjong_config c where id=1;
  insert into public.c8_admin_audit_logs(actor_id,action,details)
  values(v_actor,'dragon_mahjong_config_updated',jsonb_build_object('before',v_before,'after',v_after));
  return v_after;
end; $$;
revoke all on function public.c8_admin_get_dragon_mahjong_config() from public,anon;
revoke all on function public.c8_admin_set_dragon_mahjong_config(numeric) from public,anon;
grant execute on function public.c8_admin_get_dragon_mahjong_config() to authenticated;
grant execute on function public.c8_admin_set_dragon_mahjong_config(numeric) to authenticated;

create or replace function public.c8_dragon_mahjong_get_status()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid:=auth.uid(); v_balance numeric; v_spins integer; v_bet bigint;
v_mult integer; v_win_probability numeric;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  select a.balance into v_balance from public.c8_accounts a
  where a.user_id=v_uid order by a.created_at limit 1;
  if not found then raise exception 'ไม่พบบัญชีหลัก'; end if;
  insert into public.c8_dragon_mahjong_state(user_id) values(v_uid) on conflict(user_id) do nothing;
  select s.spins_remaining,s.base_bet,s.free_multiplier into v_spins,v_bet,v_mult
  from public.c8_dragon_mahjong_state s where s.user_id=v_uid;
  select c.win_probability into v_win_probability from public.c8_dragon_mahjong_config c where c.id=1;
  return jsonb_build_object('coins',trunc(v_balance),'spins_remaining',v_spins,
    'base_bet',v_bet,'multiplier',v_mult,'min_bet',1,'max_bet',500,
    'win_probability',coalesce(v_win_probability,0.10));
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
  v_next_mult integer; v_win_probability numeric; v_should_win boolean;
  v_min_scatter integer; v_row_scatter integer; v_idx integer; v_swap_idx integer;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_request_id is null then raise exception 'Invalid request id'; end if;
  select c.win_probability into v_win_probability from public.c8_dragon_mahjong_config c where c.id=1;
  v_win_probability:=coalesce(v_win_probability,0.10);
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

  -- Original 5 reels x 4 rows and symbol weights.
  for i in 1..20 loop
    v_roll:=random();
    if v_roll<0.035 then v_symbol:=7; v_scatter:=v_scatter+1;
    elsif v_roll<0.085 then v_symbol:=6;
    else v_symbol:=floor(random()*5)::smallint+1;
    end if;
    v_reels:=array_append(v_reels,v_symbol);
  end loop;

  -- The configured chance applies to paid and free spins.
  v_should_win:=random()<v_win_probability;
  if v_should_win and v_scatter<=15 then
    -- Guarantee a full 5-reel paying way (even at the minimum bet of 1)
    -- while preserving all Scatter symbols.
    v_row:=0; v_min_scatter:=5;
    for v_col in 0..3 loop
      select count(*) into v_row_scatter
      from generate_series(0,4) as g(n)
      where v_reels[g.n*4+v_col+1]=7;
      if v_row_scatter<v_min_scatter then v_min_scatter:=v_row_scatter; v_row:=v_col; end if;
    end loop;
    for v_col in 0..4 loop
      v_idx:=v_col*4+v_row+1;
      if v_reels[v_idx]=7 then
        v_swap_idx:=null;
        for v_idx in 1..20 loop
          if not ((((v_idx-1)/4)::integer<5) and (((v_idx-1)%4)=v_row))
             and v_reels[v_idx]<>7 then
            v_swap_idx:=v_idx; exit;
          end if;
        end loop;
        if v_swap_idx is not null then v_reels[v_swap_idx]:=7; end if;
      end if;
      v_reels[v_col*4+v_row+1]:=1;
    end loop;
  else
    v_should_win:=false;
  end if;

  if not v_should_win then
    -- The first three reels have no common regular symbol and no Wild.
    v_reels[1]:=1; v_reels[2]:=2; v_reels[3]:=3; v_reels[4]:=7;
    v_reels[5]:=2; v_reels[6]:=4; v_reels[7]:=5; v_reels[8]:=7;
    v_reels[9]:=1; v_reels[10]:=4; v_reels[11]:=5; v_reels[12]:=7;
    -- Clear old Scatter symbols from the last two reels, then preserve only
    -- whether the original random board qualified for the 4-Scatter feature.
    for v_idx in 13..20 loop
      if v_reels[v_idx]=7 then v_reels[v_idx]:=1; end if;
    end loop;
    if v_scatter>=4 then
      v_reels[13]:=7;
      v_reels[14]:=7;
      v_reels[15]:=7;
      v_reels[16]:=7;
    else
      v_reels[13]:=1;
    end if;
  end if;

  v_scatter:=0;
  for v_idx in 1..20 loop
    if v_reels[v_idx]=7 then v_scatter:=v_scatter+1; end if;
  end loop;
  if v_scatter>=4 and not v_free then v_awarded:=12; end if;

  -- Original left-to-right 1024-way payout calculation.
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
    'is_free_spin',v_free,'scatter_count',v_scatter,'multiplier',v_mult,
    'bet',case when v_free then 0 else v_bet end,'win_probability',v_win_probability);
  insert into public.c8_dragon_mahjong_history(user_id,request_id,result) values(v_uid,p_request_id,v_result);
  return v_result;
end; $$;

revoke all on function public.c8_dragon_mahjong_get_status() from public,anon;
revoke all on function public.c8_dragon_mahjong_play(bigint,uuid) from public,anon;
grant execute on function public.c8_dragon_mahjong_get_status() to authenticated;
grant execute on function public.c8_dragon_mahjong_play(bigint,uuid) to authenticated;
notify pgrst,'reload schema';
