-- Preserve the original reel board so the client can animate the exact winning blocks
-- before applying the cascade frames. No wallet, payout, or probability logic changes.
create or replace function public.c8_dragon_mahjong_play_cascade(p_bet bigint, p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_result jsonb;
  v_calc jsonb;
  v_uid uuid := auth.uid();
  v_bet bigint;
  v_mult numeric;
  v_delta numeric;
  v_account_id uuid;
  v_before numeric;
  v_after numeric;
  v_reels smallint[];
  v_initial_reels smallint[];
  v_i integer;
  v_links integer := 0;
  v_bonus numeric := 0;
begin
  perform public.c8_assert_game_open('dragon-mahjong');
  if v_uid is null then raise exception 'Authentication required'; end if;

  select case when s.spins_remaining > 0 then s.base_bet else p_bet end
    into v_bet
    from public.c8_dragon_mahjong_state s
   where s.user_id = v_uid
   for update;
  v_bet := coalesce(v_bet, p_bet);

  v_result := public.c8_dragon_mahjong_play(p_bet, p_request_id);
  if v_result ? 'cascade_frames' then return v_result; end if;

  v_initial_reels := array(select jsonb_array_elements_text(v_result->'reels')::smallint);
  v_mult := coalesce((v_result->>'multiplier')::numeric, 1);
  v_calc := public.c8_cascade_calculate(
    'dragon', v_initial_reels, v_bet, 1, 3, 8, 20, 0.035, 0.05, v_mult
  );
  v_reels := array(select jsonb_array_elements_text(v_calc->'reels')::smallint);

  for v_i in 1..coalesce(array_length(v_reels, 1), 0) loop
    if random() < 0.02 then
      v_reels[v_i] := 8;
      v_links := v_links + 1;
    end if;
  end loop;

  v_bonus := v_links * v_bet;
  v_delta := greatest(
    0,
    (v_calc->>'payout')::numeric - coalesce((v_result->>'payout')::numeric, 0)
  ) + v_bonus;

  select a.id, a.balance
    into v_account_id, v_before
    from public.c8_accounts a
   where a.user_id = v_uid
   order by a.created_at
   limit 1
   for update;

  v_after := v_before + v_delta;
  if v_delta > 0 then
    update public.c8_accounts set balance = v_after, updated_at = now()
     where id = v_account_id;
    insert into public.c8_balance_adjustments(
      user_id, account_id, account_name, kind, amount,
      balance_before, balance_after, source, note
    )
    select v_uid, v_account_id, a.name, 'increase', v_delta,
           v_before, v_after, 'game', 'Dragon Mahjong cascade and connector bonus'
      from public.c8_accounts a where a.id = v_account_id;
  end if;

  v_result := v_result || jsonb_build_object(
    'initial_reels', to_jsonb(v_initial_reels),
    'reels', to_jsonb(v_reels),
    'cascade_frames', v_calc->'cascade_frames',
    'cascade_count', v_calc->'cascade_count',
    'payout', (v_calc->>'payout')::numeric + v_bonus,
    'connector_count', v_links,
    'connector_bonus', v_bonus,
    'coins_after', trunc(v_after)
  );

  update public.c8_dragon_mahjong_history
     set result = v_result
   where user_id = v_uid and request_id = p_request_id;

  return v_result;
end;
$function$;
