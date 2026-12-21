-- CASINO888 simulated-credit withdrawal requests.
-- Requests reserve member credits immediately; rejection refunds them.
create table if not exists public.c8_withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.c8_accounts(id),
  bank_name text not null,
  account_name text not null,
  account_number text not null,
  amount bigint not null check (amount >= 100),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note text,
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists c8_withdrawal_requests_user_created_idx
  on public.c8_withdrawal_requests(user_id, created_at desc);
create index if not exists c8_withdrawal_requests_status_created_idx
  on public.c8_withdrawal_requests(status, created_at desc);
alter table public.c8_withdrawal_requests enable row level security;
revoke all on public.c8_withdrawal_requests from anon, authenticated;

create or replace function public.c8_member_request_withdrawal(
  p_bank_name text, p_account_name text, p_account_number text, p_amount bigint
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_account_id uuid;
  v_account_name text;
  v_balance numeric;
  v_request public.c8_withdrawal_requests%rowtype;
begin
  if v_uid is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
  if p_bank_name not in ('ธนาคารกรุงเทพ','ธนาคารกสิกรไทย','ธนาคารกรุงไทย','ธนาคารไทยพาณิชย์','ธนาคารกรุงศรีอยุธยา','ธนาคารทหารไทยธนชาต','ธนาคารออมสิน','ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร','ธนาคารซีไอเอ็มบีไทย','ธนาคารยูโอบี','ธนาคารเกียรตินาคินภัทร','ธนาคารแลนด์ แอนด์ เฮ้าส์','ธนาคารอาคารสงเคราะห์','ธนาคารอิสลามแห่งประเทศไทย')
    or length(trim(coalesce(p_account_name,''))) < 2
    or p_account_number !~ '^[0-9]{8,20}$'
    or p_amount is null or p_amount < 100 then
    raise exception 'กรุณาตรวจสอบข้อมูลถอนเงิน (ขั้นต่ำ 100)';
  end if;
  select a.id,a.name,a.balance into v_account_id,v_account_name,v_balance
  from public.c8_accounts a where a.user_id=v_uid
  order by a.created_at limit 1 for update;
  if not found then raise exception 'ไม่พบบัญชีสมาชิก'; end if;
  if v_balance < p_amount then raise exception 'ยอดเงินคงเหลือไม่เพียงพอ'; end if;

  update public.c8_accounts set balance=balance-p_amount,updated_at=now()
  where id=v_account_id;
  insert into public.c8_balance_adjustments(
    user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note
  ) values (
    v_uid,v_account_id,v_account_name,'decrease',p_amount,v_balance,v_balance-p_amount,
    'withdrawal','Withdrawal request pending'
  );
  insert into public.c8_withdrawal_requests(
    user_id,account_id,bank_name,account_name,account_number,amount
  ) values (
    v_uid,v_account_id,trim(p_bank_name),trim(p_account_name),p_account_number,p_amount
  ) returning * into v_request;
  return jsonb_build_object('id',v_request.id,'status',v_request.status,'amount',v_request.amount);
end;
$$;

create or replace function public.c8_member_list_withdrawals()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_rows jsonb;
begin
  if v_uid is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb)
  into v_rows from (
    select id,bank_name,account_name,account_number,amount,status,admin_note,created_at,decided_at
    from public.c8_withdrawal_requests where user_id=v_uid order by created_at desc limit 50
  ) x;
  return v_rows;
end;
$$;

create or replace function public.c8_admin_list_withdrawals()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_rows jsonb;
begin
  if auth.uid() is null or public.c8_is_admin() is distinct from true then
    raise exception 'admin access required';
  end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb)
  into v_rows from (
    select w.id,w.user_id,w.bank_name,w.account_name,w.account_number,w.amount,
      w.status,w.admin_note,w.created_at,w.decided_at,a.name as display_name
    from public.c8_withdrawal_requests w
    left join public.c8_accounts a on a.id=w.account_id
    order by w.created_at desc limit 200
  ) x;
  return v_rows;
end;
$$;

create or replace function public.c8_admin_decide_withdrawal(
  p_request_id uuid, p_decision text, p_admin_note text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_request public.c8_withdrawal_requests%rowtype;
  v_balance numeric;
  v_name text;
begin
  if auth.uid() is null or public.c8_is_admin() is distinct from true then
    raise exception 'admin access required';
  end if;
  if p_decision not in ('approved','rejected') then raise exception 'Invalid decision'; end if;
  select * into v_request from public.c8_withdrawal_requests
  where id=p_request_id for update;
  if not found then raise exception 'ไม่พบคำขอถอนเงิน'; end if;
  if v_request.status <> 'pending' then raise exception 'คำขอนี้ดำเนินการแล้ว'; end if;

  if p_decision='rejected' then
    select a.balance,a.name into v_balance,v_name from public.c8_accounts a
    where a.id=v_request.account_id for update;
    update public.c8_accounts set balance=balance+v_request.amount,updated_at=now()
    where id=v_request.account_id;
    insert into public.c8_balance_adjustments(
      user_id,account_id,account_name,kind,amount,balance_before,balance_after,source,note
    ) values (
      v_request.user_id,v_request.account_id,v_name,'increase',v_request.amount,
      v_balance,v_balance+v_request.amount,'withdrawal','Withdrawal request rejected - refund'
    );
  end if;
  update public.c8_withdrawal_requests
  set status=p_decision,admin_note=nullif(trim(coalesce(p_admin_note,'')),''),
      decided_by=auth.uid(),decided_at=now()
  where id=p_request_id;
  return jsonb_build_object('id',p_request_id,'status',p_decision);
end;
$$;

revoke all on function public.c8_member_request_withdrawal(text,text,text,bigint) from public,anon;
revoke all on function public.c8_member_list_withdrawals() from public,anon;
revoke all on function public.c8_admin_list_withdrawals() from public,anon;
revoke all on function public.c8_admin_decide_withdrawal(uuid,text,text) from public,anon;
grant execute on function public.c8_member_request_withdrawal(text,text,text,bigint) to authenticated;
grant execute on function public.c8_member_list_withdrawals() to authenticated;
grant execute on function public.c8_admin_list_withdrawals() to authenticated;
grant execute on function public.c8_admin_decide_withdrawal(uuid,text,text) to authenticated;
