drop function if exists public.c8_admin_set_rabbit_chances(numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric);
create function public.c8_admin_set_rabbit_chances(
  p_rabbit_1_chance numeric,
  p_rabbit_2_chance numeric,
  p_rabbit_3_chance numeric,
  p_rabbit_4_chance numeric,
  p_rabbit_5_chance numeric,
  p_rabbit_6_chance numeric,
  p_rabbit_7_chance numeric,
  p_rabbit_8_chance numeric,
  p_scatter_chance numeric
)
returns table(
  scatter_chance numeric,
  rabbit_1_chance numeric,
  rabbit_2_chance numeric,
  rabbit_3_chance numeric,
  rabbit_4_chance numeric,
  rabbit_5_chance numeric,
  rabbit_6_chance numeric,
  rabbit_7_chance numeric,
  rabbit_8_chance numeric
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or public.c8_is_admin() is distinct from true then
    raise exception 'admin access required';
  end if;
  if p_scatter_chance is null or p_scatter_chance < 0 or p_scatter_chance > 100
    or p_rabbit_1_chance is null or p_rabbit_1_chance < 0 or p_rabbit_1_chance > 100
    or p_rabbit_2_chance is null or p_rabbit_2_chance < 0 or p_rabbit_2_chance > 100
    or p_rabbit_3_chance is null or p_rabbit_3_chance < 0 or p_rabbit_3_chance > 100
    or p_rabbit_4_chance is null or p_rabbit_4_chance < 0 or p_rabbit_4_chance > 100
    or p_rabbit_5_chance is null or p_rabbit_5_chance < 0 or p_rabbit_5_chance > 100
    or p_rabbit_6_chance is null or p_rabbit_6_chance < 0 or p_rabbit_6_chance > 100
    or p_rabbit_7_chance is null or p_rabbit_7_chance < 0 or p_rabbit_7_chance > 100
    or p_rabbit_8_chance is null or p_rabbit_8_chance < 0 or p_rabbit_8_chance > 100 then
    raise exception 'each chance must be between 0 and 100';
  end if;
  if abs(p_scatter_chance + p_rabbit_1_chance + p_rabbit_2_chance + p_rabbit_3_chance + p_rabbit_4_chance + p_rabbit_5_chance + p_rabbit_6_chance + p_rabbit_7_chance + p_rabbit_8_chance - 100) > 0.001 then
    raise exception 'all symbol chances including Scatter must total 100';
  end if;
  return query
    update public.c8_spin_settings s
    set scatter_chance = p_scatter_chance,
        rabbit_1_chance = p_rabbit_1_chance,
        rabbit_2_chance = p_rabbit_2_chance,
        rabbit_3_chance = p_rabbit_3_chance,
        rabbit_4_chance = p_rabbit_4_chance,
        rabbit_5_chance = p_rabbit_5_chance,
        rabbit_6_chance = p_rabbit_6_chance,
        rabbit_7_chance = p_rabbit_7_chance,
        rabbit_8_chance = p_rabbit_8_chance,
        updated_by = auth.uid(),
        updated_at = now()
    where s.id is true
    returning s.scatter_chance, s.rabbit_1_chance, s.rabbit_2_chance, s.rabbit_3_chance, s.rabbit_4_chance, s.rabbit_5_chance, s.rabbit_6_chance, s.rabbit_7_chance, s.rabbit_8_chance;
  if not found then
    raise exception 'spin settings row not found';
  end if;
end;
$$;
revoke all on function public.c8_admin_set_rabbit_chances(numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric) from public, anon;
grant execute on function public.c8_admin_set_rabbit_chances(numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric) to authenticated;
notify pgrst, 'reload schema';
