-- Ensure the per-game state row exists; the member balance remains in c8_accounts.
create table if not exists public.c8_dragon_mahjong_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  spins_remaining integer not null default 0 check (spins_remaining >= 0),
  base_bet bigint not null default 0 check (base_bet >= 0),
  free_multiplier integer not null default 1 check (free_multiplier in (1,2,3,5)),
  updated_at timestamptz not null default now()
);
alter table public.c8_dragon_mahjong_state enable row level security;
revoke all on public.c8_dragon_mahjong_state from anon, authenticated;

-- Repair Dragon Mahjong account status RPC.
-- Reads the SAME c8_accounts.balance used by the member home and Cave Queen.
create or replace function public.c8_dragon_mahjong_get_status()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_balance numeric;
  v_spins integer;
  v_bet bigint;
  v_mult integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select a.balance
    into v_balance
    from public.c8_accounts a
   where a.user_id = v_uid
   order by a.created_at
   limit 1;

  if not found then
    raise exception 'ไม่พบบัญชีหลัก';
  end if;

  insert into public.c8_dragon_mahjong_state(user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  select s.spins_remaining, s.base_bet, s.free_multiplier
    into v_spins, v_bet, v_mult
    from public.c8_dragon_mahjong_state s
   where s.user_id = v_uid;

  return jsonb_build_object(
    'coins', trunc(v_balance),
    'spins_remaining', v_spins,
    'base_bet', v_bet,
    'multiplier', v_mult,
    'min_bet', 1,
    'max_bet', 500
  );
end;
$$;

revoke all on function public.c8_dragon_mahjong_get_status() from public, anon;
grant execute on function public.c8_dragon_mahjong_get_status() to authenticated;
notify pgrst, 'reload schema';
