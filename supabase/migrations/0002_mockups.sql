-- Fotos realistas: el diseño del cliente puesto con IA sobre las fotos de producto de Cuddlo.
create table if not exists public.mockups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  design_id uuid not null references public.designs(id) on delete cascade,
  variant_key text not null,
  status text not null default 'pending' check (status in ('pending','done','failed')),
  image_url text,
  error text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists mockups_design_key on public.mockups (design_id, variant_key);
create index if not exists mockups_user_created on public.mockups (user_id, created_at);
create index if not exists mockups_created on public.mockups (created_at);
alter table public.mockups enable row level security;
create policy "mockups: ver los propios" on public.mockups for select using (auth.uid() = user_id);

-- Devuelve {cached: url} si ya existe, o {id: uuid} con la reserva hecha. Lanza LIMIT_* si no hay cupo.
create or replace function public.claim_mockup(
  p_user uuid, p_design uuid, p_key text, p_user_daily int, p_global_daily int
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_url text; v_id uuid;
begin
  if not exists (select 1 from designs where id = p_design and user_id = p_user and status = 'done') then
    raise exception 'NO_DESIGN';
  end if;
  select image_url into v_url from mockups
    where design_id = p_design and variant_key = p_key and status = 'done'
    order by created_at desc limit 1;
  if v_url is not null then return jsonb_build_object('cached', v_url); end if;

  perform pg_advisory_xact_lock(hashtext('claim_mockup'));
  if (select count(*) from mockups where user_id = p_user and status <> 'failed'
        and created_at > now() - interval '24 hours') >= p_user_daily then
    raise exception 'LIMIT_USER';
  end if;
  if (select count(*) from mockups where status <> 'failed'
        and created_at > now() - interval '24 hours') >= p_global_daily then
    raise exception 'LIMIT_GLOBAL';
  end if;
  insert into mockups (user_id, design_id, variant_key) values (p_user, p_design, p_key) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;
revoke all on function public.claim_mockup(uuid, uuid, text, int, int) from public, anon, authenticated;
