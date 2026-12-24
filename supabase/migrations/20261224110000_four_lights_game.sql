create table if not exists public.c8_four_lights_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  selection text not null,
  bet_amount bigint not null check (bet_amount > 0),
  lights text[] not null,
  payout bigint not null default 0 check (payout >= 0),
  balance_after numeric not null,
  created_at timestamptz not null default now(),
  unique(user_id, request_id)
);
alter table public.c8_four_lights_history enable row level security;
revoke all on public.c8_four_lights_history from anon, authenticated;

create or replace function public.c8_four_lights_get_status()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_balance numeric;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  select a.balance into v_balance from public.c8_accounts a where a.user_id=v_uid order by a.created_at limit 1;
  if not found then raise exception 'ไม่พบบัญชีหลัก'; end if;
  return jsonb_build_object('balance',trunc(v_balance),'min_bet',1,'max_bet',500);
end;
$$;

create or replace function public.c8_four_lights_play(p_selection text,p_bet bigint,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid(); v_account_id uuid; v_account_name text; v_balance numeric;
  v_existing jsonb; v_lights text[] := array[]::text[]; v_roll numeric; v_symbol text;
  v_multiplier bigint := 0; v_payout bigint := 0; v_after numeric; v_i integer; v_result jsonb;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_request_id is null then raise exception 'Invalid request id'; end if;
  if p_selection not in ('watermelon_small','watermelon_big','apple_small','apple_big','orange_small','orange_big','bell_small','bell_big','star_small','star_big','bar') then raise exception 'กรุณาเลือกสัญลักษณ์เดิมพัน'; end if;
  if p_bet is null or p_bet < 1 or p_bet > 500 then raise exception 'เดิมพันต้องอยู่ระหว่าง 1 ถึง 500 เครดิต'; end if;
  select a.id,a.name,a.balance into v_account_id,v_account_name,v_balance from public.c8_accounts a where a.user_id=v_uid order by a.created_at limit 1 for update;
  if not found then raise exception 'ไม่พบบัญชีหลัก'; end if;
  select jsonb_build_object('selection',h.selection,'bet',h.bet_amount,'lights',to_jsonb(h.lights),'payout',h.payout,'balance_after',trunc(h.balance_after),'replay',true) into v_existing from public.c8_four_lights_history h where h.user_id=v_uid and h.request_id=p_request_id;
  if v_existing is not null then return v_existing; end if;
  if v_balance < p_bet then raise exception 'เครดิตคงเหลือไม่เพียงพอ'; end if;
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
  end loop;
  if p_selection = any(v_lights) then
    v_multiplier := case when p_selection='bar' then 10 when p_selection like '%_big' then 4 else 2 end;
    v_payout := p_bet * v_multiplier;
  end if;
  v_after := v_balance - p_bet + v_payout;
  update public.c8_accounts set balance=v_after,updated_at=now() where id=v_account_id;
  insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note)
  values(v_uid,v_account_id,v_account_name,'decrease',p_bet,v_balance,v_balance-p_bet,'game','Four Lights bet');
  if v_payout > 0 then
    insert into public.c8_balance_adjustments(user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note)
    values(v_uid,v_account_id,v_account_name,'increase',v_payout,v_balance-p_bet,v_after,'game','Four Lights payout');
  end if;
  v_result := jsonb_build_object('selection',p_selection,'bet',p_bet,'lights',to_jsonb(v_lights),'payout',v_payout,'multiplier',v_multiplier,'balance_after',trunc(v_after),'replay',false);
  insert into public.c8_four_lights_history(user_id,request_id,selection,bet_amount,lights,payout,balance_after) values(v_uid,p_request_id,p_selection,p_bet,v_lights,v_payout,v_after);
  return v_result;
end;
$$;
revoke all on function public.c8_four_lights_get_status() from public,anon;
revoke all on function public.c8_four_lights_play(text,bigint,uuid) from public,anon;
grant execute on function public.c8_four_lights_get_status() to authenticated;
grant execute on function public.c8_four_lights_play(text,bigint,uuid) to authenticated;