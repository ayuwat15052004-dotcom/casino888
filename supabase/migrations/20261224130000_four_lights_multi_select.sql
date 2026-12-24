create or replace function public.c8_four_lights_play(p_selection text,p_bet bigint,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid(); v_account_id uuid; v_account_name text; v_balance numeric;
  v_existing jsonb; v_lights text[] := array[]::text[]; v_selections text[];
  v_roll numeric; v_symbol text; v_multiplier bigint := 0; v_payout bigint := 0;
  v_total_bet bigint; v_after numeric; v_i integer; v_result jsonb;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_request_id is null then raise exception 'Invalid request id'; end if;
  if p_selection is null or length(trim(p_selection)) = 0 then raise exception 'กรุณาเลือกสัญลักษณ์เดิมพัน'; end if;
  v_selections := string_to_array(p_selection, ',');
  if cardinality(v_selections) < 1 or cardinality(v_selections) > 11
     or cardinality(v_selections) <> (select count(distinct x) from unnest(v_selections) x)
     or exists (select 1 from unnest(v_selections) x where x not in
       ('watermelon_small','watermelon_big','apple_small','apple_big','orange_small','orange_big','bell_small','bell_big','star_small','star_big','bar'))
  then raise exception 'รายการสัญลักษณ์ไม่ถูกต้อง'; end if;
  if p_bet is null or p_bet < 1 or p_bet > 500 then raise exception 'เดิมพันต่อตัวต้องอยู่ระหว่าง 1 ถึง 500 เครดิต'; end if;
  v_total_bet := p_bet * cardinality(v_selections);
  select a.id,a.name,a.balance into v_account_id,v_account_name,v_balance
    from public.c8_accounts a where a.user_id=v_uid order by a.created_at limit 1 for update;
  if not found then raise exception 'ไม่พบบัญชีหลัก'; end if;
  select jsonb_build_object('selection',h.selection,'bet',h.bet_amount,'lights',to_jsonb(h.lights),
    'payout',h.payout,'balance_after',trunc(h.balance_after),'replay',true)
    into v_existing from public.c8_four_lights_history h where h.user_id=v_uid and h.request_id=p_request_id;
  if v_existing is not null then return v_existing; end if;
  if v_balance < v_total_bet then raise exception 'เครดิตคงเหลือไม่เพียงพอ'; end if;
  for v_i in 1..4 loop
    v_roll := random();
    if v_roll < 0.005 then v_symbol := 'bar';
    elsif v_roll < 0.205 then v_symbol := 'watermelon_small';
    elsif v_roll < 0.305 then v_symbol := 'watermelon_big';
    elsif v_roll < 0.455 then v_symbol := 'apple_small';
    elsif v_roll < 0.535 then v_symbol := 'apple_big';
    elsif v_roll < 0.685 then v_symbol := 'orange_small';
    elsif v_roll < 0.765 then v_symbol := 'orange_big';
    elsif v_roll < 0.865 then v_symbol := 'bell_small';
    elsif v_roll < 0.915 then v_symbol := 'bell_big';
    elsif v_roll < 0.975 then v_symbol := 'star_small';
    else v_symbol := 'star_big'; end if;
    v_lights := array_append(v_lights,v_symbol);
    if v_symbol = any(v_selections) then
      v_multiplier := case when v_symbol='bar' then 10 when v_symbol like '%_big' then 4 else 2 end;
      v_payout := v_payout + p_bet * v_multiplier;
    end if;
  end loop;
  v_after := v_balance - v_total_bet + v_payout;
  update public.c8_accounts set balance=v_after,updated_at=now() where id=v_account_id;
  insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note)
  values(v_uid,v_account_id,v_account_name,'decrease',v_total_bet,v_balance,v_balance-v_total_bet,'game','Four Lights multi-symbol bet');
  if v_payout > 0 then
    insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note)
    values(v_uid,v_account_id,v_account_name,'increase',v_payout,v_balance-v_total_bet,v_after,'game','Four Lights multi-symbol payout');
  end if;
  v_result := jsonb_build_object('selection',p_selection,'bet',v_total_bet,'unit_bet',p_bet,
    'lights',to_jsonb(v_lights),'payout',v_payout,'balance_after',trunc(v_after),'replay',false);
  insert into public.c8_four_lights_history(user_id,request_id,selection,bet_amount,lights,payout,balance_after)
    values(v_uid,p_request_id,p_selection,v_total_bet,v_lights,v_payout,v_after);
  return v_result;
end;
$$;
revoke all on function public.c8_four_lights_play(text,bigint,uuid) from public,anon;
grant execute on function public.c8_four_lights_play(text,bigint,uuid) to authenticated;
