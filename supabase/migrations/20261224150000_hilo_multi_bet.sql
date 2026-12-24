create or replace function public.c8_hilo_play(p_bet integer, p_bet_type text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_cfg public.c8_hilo_demo_config%rowtype;
  v_account_id uuid;
  v_types text[];
  v_type text;
  v_dice integer[];
  v_total integer;
  v_triple boolean;
  v_hit boolean;
  v_any_win boolean := false;
  v_target_win boolean;
  v_multiplier integer;
  v_payout bigint := 0;
  v_total_bet bigint;
  v_before bigint;
  v_after bigint;
  v_attempts integer := 0;
begin
  if v_uid is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
  if p_bet is null or p_bet <= 0 then raise exception 'จำนวนเดิมพันไม่ถูกต้อง'; end if;
  if p_bet_type is null then raise exception 'กรุณาเลือกเดิมพัน'; end if;

  select array_agg(trim(x))
  into v_types
  from unnest(string_to_array(replace(p_bet_type, ' ', ''), ',')) as x;

  if v_types is null or cardinality(v_types) < 1 or cardinality(v_types) > 19 then
    raise exception 'เลือกเดิมพันได้ตั้งแต่ 1 ถึง 19 ช่อง';
  end if;
  if cardinality(v_types) <> (select count(distinct x) from unnest(v_types) as x) then
    raise exception 'มีช่องเดิมพันซ้ำกัน';
  end if;
  if exists (
    select 1 from unnest(v_types) as x
    where x not in (
      'high','low','odd','even','triple',
      'sum4','sum5','sum6','sum7','sum8','sum9','sum10',
      'sum11','sum12','sum13','sum14','sum15','sum16','sum17'
    )
  ) then
    raise exception 'ประเภทเดิมพันไม่ถูกต้อง';
  end if;

  select * into v_cfg from public.c8_hilo_demo_config where id = true;
  if not found or not v_cfg.enabled then raise exception 'เกมปิดให้บริการชั่วคราว'; end if;
  if p_bet < v_cfg.min_bet or p_bet > v_cfg.max_bet then
    raise exception 'เดิมพันต่อช่องต้องอยู่ระหว่าง % ถึง % เครดิต', v_cfg.min_bet, v_cfg.max_bet;
  end if;

  v_total_bet := p_bet::bigint * cardinality(v_types);

  select a.id, trunc(a.balance)::bigint
  into v_account_id, v_before
  from public.c8_accounts a
  where a.user_id = v_uid
  order by a.created_at
  limit 1
  for update;
  if not found then raise exception 'ไม่พบบัญชีเครดิตสมาชิก'; end if;
  if v_before < v_total_bet then raise exception 'เครดิตไม่เพียงพอ ต้องใช้รวม % เครดิต', v_total_bet; end if;

  v_target_win := random() < coalesce(v_cfg.win_probability, 0.25);
  loop
    v_attempts := v_attempts + 1;
    v_dice := array[
      1 + floor(random() * 6)::integer,
      1 + floor(random() * 6)::integer,
      1 + floor(random() * 6)::integer
    ];
    v_total := v_dice[1] + v_dice[2] + v_dice[3];
    v_triple := v_dice[1] = v_dice[2] and v_dice[2] = v_dice[3];
    v_any_win := false;

    foreach v_type in array v_types loop
      v_hit := false;
      if v_type = 'triple' then
        v_hit := v_triple;
      elsif not v_triple and v_type = 'high' then
        v_hit := v_total between 11 and 17;
      elsif not v_triple and v_type = 'low' then
        v_hit := v_total between 4 and 10;
      elsif not v_triple and v_type = 'odd' then
        v_hit := mod(v_total, 2) = 1;
      elsif not v_triple and v_type = 'even' then
        v_hit := mod(v_total, 2) = 0;
      elsif not v_triple and left(v_type, 3) = 'sum' then
        v_hit := v_total = substring(v_type, 4)::integer;
      end if;
      if v_hit then v_any_win := true; end if;
    end loop;

    exit when v_any_win = v_target_win or v_attempts >= 10000;
  end loop;

  foreach v_type in array v_types loop
    v_hit := false;
    v_multiplier := 0;
    if v_type = 'triple' then
      v_hit := v_triple;
      v_multiplier := 30;
    elsif not v_triple and v_type = 'high' then
      v_hit := v_total between 11 and 17;
      v_multiplier := 2;
    elsif not v_triple and v_type = 'low' then
      v_hit := v_total between 4 and 10;
      v_multiplier := 2;
    elsif not v_triple and v_type = 'odd' then
      v_hit := mod(v_total, 2) = 1;
      v_multiplier := 2;
    elsif not v_triple and v_type = 'even' then
      v_hit := mod(v_total, 2) = 0;
      v_multiplier := 2;
    elsif not v_triple and left(v_type, 3) = 'sum' then
      v_hit := v_total = substring(v_type, 4)::integer;
      v_multiplier := case v_total
        when 4 then 50 when 5 then 18 when 6 then 14 when 7 then 12
        when 8 then 8 when 9 then 6 when 10 then 6 when 11 then 6
        when 12 then 6 when 13 then 8 when 14 then 12 when 15 then 14
        when 16 then 18 when 17 then 50 else 0
      end;
    end if;
    if v_hit then v_payout := v_payout + p_bet::bigint * v_multiplier; end if;
  end loop;

  v_after := v_before - v_total_bet + v_payout;

  update public.c8_accounts
  set balance = v_after, updated_at = now()
  where id = v_account_id;

  insert into public.c8_hilo_demo_rounds(
    user_id, bet_type, bet_amount, dice, total, payout, points_before, points_after
  ) values (
    v_uid, array_to_string(v_types, ','), v_total_bet, v_dice, v_total,
    v_payout, v_before, v_after
  );

  return jsonb_build_object(
    'dice', v_dice, 'total', v_total, 'triple', v_triple,
    'won', v_any_win, 'payout', v_payout, 'balance_after', v_after,
    'bet_type', array_to_string(v_types, ','), 'bet_types', to_jsonb(v_types),
    'bet_amount', v_total_bet, 'total_bet', v_total_bet
  );
end;
$function$;

revoke all on function public.c8_hilo_play(integer, text) from public;
grant execute on function public.c8_hilo_play(integer, text) to authenticated;