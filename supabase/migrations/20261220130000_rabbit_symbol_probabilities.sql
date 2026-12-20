create or replace function public.c8_admin_get_spin_settings()
returns table(payout_multiplier numeric, scatter_chance numeric, rabbit_1_chance numeric, rabbit_2_chance numeric, rabbit_3_chance numeric, rabbit_4_chance numeric, rabbit_5_chance numeric, rabbit_6_chance numeric, rabbit_7_chance numeric, rabbit_8_chance numeric)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.c8_is_admin() is distinct from true then raise exception 'admin access required'; end if;
  return query select s.payout_multiplier,s.scatter_chance,s.rabbit_1_chance,s.rabbit_2_chance,s.rabbit_3_chance,s.rabbit_4_chance,s.rabbit_5_chance,s.rabbit_6_chance,s.rabbit_7_chance,s.rabbit_8_chance from public.c8_spin_settings s where s.id is true;
  if not found then raise exception 'spin settings row not found'; end if;
end; $$;
create or replace function public.c8_admin_set_rabbit_chances(p_scatter_chance numeric,p_rabbit_1_chance numeric,p_rabbit_2_chance numeric,p_rabbit_3_chance numeric,p_rabbit_4_chance numeric,p_rabbit_5_chance numeric,p_rabbit_6_chance numeric,p_rabbit_7_chance numeric,p_rabbit_8_chance numeric)
returns table(scatter_chance numeric,rabbit_1_chance numeric,rabbit_2_chance numeric,rabbit_3_chance numeric,rabbit_4_chance numeric,rabbit_5_chance numeric,rabbit_6_chance numeric,rabbit_7_chance numeric,rabbit_8_chance numeric)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.c8_is_admin() is distinct from true then raise exception 'admin access required'; end if;
  if p_scatter_chance is null or p_scatter_chance < 0 or p_scatter_chance > 100 or p_rabbit_1_chance is null or p_rabbit_1_chance < 0 or p_rabbit_1_chance > 100 or p_rabbit_2_chance is null or p_rabbit_2_chance < 0 or p_rabbit_2_chance > 100 or p_rabbit_3_chance is null or p_rabbit_3_chance < 0 or p_rabbit_3_chance > 100 or p_rabbit_4_chance is null or p_rabbit_4_chance < 0 or p_rabbit_4_chance > 100 or p_rabbit_5_chance is null or p_rabbit_5_chance < 0 or p_rabbit_5_chance > 100 or p_rabbit_6_chance is null or p_rabbit_6_chance < 0 or p_rabbit_6_chance > 100 or p_rabbit_7_chance is null or p_rabbit_7_chance < 0 or p_rabbit_7_chance > 100 or p_rabbit_8_chance is null or p_rabbit_8_chance < 0 or p_rabbit_8_chance > 100 then raise exception 'each chance must be between 0 and 100'; end if;
  if abs(p_scatter_chance+p_rabbit_1_chance+p_rabbit_2_chance+p_rabbit_3_chance+p_rabbit_4_chance+p_rabbit_5_chance+p_rabbit_6_chance+p_rabbit_7_chance+p_rabbit_8_chance-100) > 0.001 then raise exception 'all symbol chances including Scatter must total 100'; end if;
  return query update public.c8_spin_settings s set scatter_chance=p_scatter_chance,rabbit_1_chance=p_rabbit_1_chance,rabbit_2_chance=p_rabbit_2_chance,rabbit_3_chance=p_rabbit_3_chance,rabbit_4_chance=p_rabbit_4_chance,rabbit_5_chance=p_rabbit_5_chance,rabbit_6_chance=p_rabbit_6_chance,rabbit_7_chance=p_rabbit_7_chance,rabbit_8_chance=p_rabbit_8_chance,updated_by=auth.uid(),updated_at=now() where s.id is true returning s.scatter_chance,s.rabbit_1_chance,s.rabbit_2_chance,s.rabbit_3_chance,s.rabbit_4_chance,s.rabbit_5_chance,s.rabbit_6_chance,s.rabbit_7_chance,s.rabbit_8_chance;
  if not found then raise exception 'spin settings row not found'; end if;
end; $$;
revoke all on function public.c8_admin_get_spin_settings() from public,anon;
revoke all on function public.c8_admin_set_rabbit_chances(numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric) from public,anon;
grant execute on function public.c8_admin_get_spin_settings() to authenticated;
grant execute on function public.c8_admin_set_rabbit_chances(numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric) to authenticated;
create or replace function public.c8_spin_play(p_bet bigint,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare
 v_uid uuid:=auth.uid(); v_account_id uuid; v_account_name text; v_balance numeric; v_coins bigint; v_remaining integer; v_base bigint; v_old_multiplier numeric; v_new_multiplier numeric; v_step numeric; v_winnings numeric; v_scatter_chance numeric; v_rabbit_chances numeric[]; v_cumulative numeric; v_symbol smallint; v_idx integer; v_enabled boolean; v_min bigint; v_max bigint; v_random bytea; v_roll integer; v_reels smallint[]:=array[]::smallint[]; v_scatter integer:=0; v_awarded integer:=0; v_is_free boolean:=false; v_record_bet bigint; v_payout bigint:=0; v_payout_num numeric:=0; v_new_coins bigint; v_new_balance numeric; v_existing jsonb; v_history jsonb; v_left integer;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_request_id is null or p_bet is null or p_bet<0 then raise exception 'Invalid request'; end if;
 select a.id,a.name,a.balance into v_account_id,v_account_name,v_balance from public.c8_accounts a where a.user_id=v_uid order by a.created_at limit 1 for update;
 if not found then raise exception 'ไม่พบบัญชีหลัก'; end if;
 select to_jsonb(h) into v_existing from public.c8_spin_history h where h.user_id=v_uid and h.request_id=p_request_id;
 if v_existing is not null then return jsonb_build_object('replay',true,'spin',v_existing); end if;
 select s.game_enabled,s.min_bet,s.max_bet,s.payout_multiplier,s.scatter_chance,array[s.rabbit_1_chance,s.rabbit_2_chance,s.rabbit_3_chance,s.rabbit_4_chance,s.rabbit_5_chance,s.rabbit_6_chance,s.rabbit_7_chance,s.rabbit_8_chance] into v_enabled,v_min,v_max,v_step,v_scatter_chance,v_rabbit_chances from public.c8_spin_settings s where s.id=true for share;
 if not found or not v_enabled then raise exception 'Game is disabled'; end if;
 insert into public.c8_spin_free_spins(user_id,spins_remaining,base_bet,current_multiplier,accumulated_winnings,updated_at) values(v_uid,0,0,0,0,now()) on conflict(user_id) do nothing;
 select f.spins_remaining,f.base_bet,f.current_multiplier,f.accumulated_winnings into v_remaining,v_base,v_old_multiplier,v_winnings from public.c8_spin_free_spins f where f.user_id=v_uid for update;
 v_is_free:=coalesce(v_remaining,0)>0;
 if not v_is_free then
  if p_bet<v_min or p_bet>v_max then raise exception 'Bet outside allowed range'; end if;
  if v_balance<p_bet then raise exception 'Insufficient coins'; end if;
  v_record_bet:=p_bet; v_base:=p_bet; v_old_multiplier:=0;
 else v_record_bet:=0; end if;
 for i in 0..24 loop
  v_random:=extensions.gen_random_bytes(4);
  v_roll:=(get_byte(v_random,0)*16777216+get_byte(v_random,1)*65536+get_byte(v_random,2)*256+get_byte(v_random,3))%10000;
  if v_roll<v_scatter_chance*100 then
   v_reels:=array_append(v_reels,9::smallint); v_scatter:=v_scatter+1;
  else
   v_cumulative:=v_scatter_chance; v_symbol:=null;
   for v_idx in 1..8 loop
    v_cumulative:=v_cumulative+v_rabbit_chances[v_idx];
    if v_roll<v_cumulative*100 then v_symbol:=v_idx::smallint; exit; end if;
   end loop;
   if v_symbol is null then raise exception 'Invalid rabbit symbol probability configuration'; end if;
   v_reels:=array_append(v_reels,v_symbol);
  end if;
 end loop;
 if v_scatter>=4 then v_awarded:=12; end if;
 if v_is_free then
  v_new_multiplier:=v_old_multiplier+v_step;
  if v_new_multiplier>999999999999999999.99 then raise exception 'Multiplier limit reached'; end if;
  v_payout_num:=round(v_base*v_new_multiplier);
  if v_payout_num>9223372036854775807 then raise exception 'Payout exceeds account limit'; end if;
  v_payout:=v_payout_num::bigint;
  if trunc(v_balance+v_payout)>9223372036854775807 then raise exception 'Account balance limit reached'; end if;
  v_left:=v_remaining-1+v_awarded; v_new_balance:=v_balance+v_payout;
  update public.c8_accounts set balance=v_new_balance,updated_at=now() where id=v_account_id;
  if v_payout>0 then insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note) values(v_uid,v_account_id,v_account_name,'increase',v_payout,v_balance,v_new_balance,'game','Rabbit game payout'); end if;
  update public.c8_spin_free_spins set spins_remaining=v_left,base_bet=case when v_left=0 then 0 else v_base end,current_multiplier=case when v_left=0 then 0 else v_new_multiplier end,accumulated_winnings=v_winnings+v_payout,updated_at=now() where user_id=v_uid;
 else
  v_new_multiplier:=0; v_new_balance:=v_balance-p_bet;
  v_left:=v_awarded;
  update public.c8_accounts set balance=v_new_balance,updated_at=now() where id=v_account_id;
  insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note) values(v_uid,v_account_id,v_account_name,'decrease',p_bet,v_balance,v_new_balance,'game','Rabbit game bet');
  update public.c8_spin_free_spins set spins_remaining=v_left,base_bet=case when v_awarded>0 then p_bet else 0 end,current_multiplier=0,accumulated_winnings=case when v_awarded>0 then 0 else accumulated_winnings end,updated_at=now() where user_id=v_uid;
 end if;
 v_new_coins:=trunc(v_new_balance)::bigint;
 insert into public.c8_spin_history(user_id,request_id,bet,is_free_spin,reels,payout,scatter_count,free_spins_awarded,coins_after,multiplier) values(v_uid,p_request_id,v_record_bet,v_is_free,v_reels,v_payout,v_scatter,v_awarded,v_new_coins,v_new_multiplier) returning to_jsonb(c8_spin_history.*) into v_history;
 return jsonb_build_object('replay',false,'spin',v_history,'spins_remaining',v_left,'coins',v_new_coins);
end; $function$;