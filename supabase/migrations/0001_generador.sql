-- Generador de renders de Cuddlo
-- Tabla de diseños generados + función atómica que reserva una generación
-- respetando: límite por usuario, tope diario global y tope diario por IP.

create table if not exists public.designs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  status        text not null default 'pending' check (status in ('pending','done','failed')),
  style         text not null,
  pet_name      text,
  detail        text,
  photo_key     text,
  render_url    text,
  error         text,
  ip            text,
  created_at    timestamptz not null default now(),
  completed_at  timestamptz
);

create index if not exists designs_user_idx    on public.designs (user_id, created_at desc);
create index if not exists designs_created_idx on public.designs (created_at);

-- Renders extra concedidos a mano o tras una compra (por defecto 0).
create table if not exists public.credit_grants (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  extra      int  not null default 0,
  note       text,
  updated_at timestamptz not null default now()
);

alter table public.designs       enable row level security;
alter table public.credit_grants enable row level security;

-- El cliente solo puede LEER sus propios diseños. Todo lo que escribe pasa por el servidor.
drop policy if exists "designs: leer los míos" on public.designs;
create policy "designs: leer los míos" on public.designs
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "credits: leer los míos" on public.credit_grants;
create policy "credits: leer los míos" on public.credit_grants
  for select to authenticated using ((select auth.uid()) = user_id);

-- Reserva una generación. Devuelve el id del diseño o lanza un error con código:
--   LIMIT_USER   el usuario ya ha usado sus renders gratis
--   LIMIT_GLOBAL se ha alcanzado el tope diario de toda la web
--   LIMIT_IP     demasiadas generaciones desde la misma IP hoy
-- Los diseños 'failed' no cuentan.
create or replace function public.claim_generation(
  p_user uuid, p_style text, p_pet_name text, p_detail text, p_ip text,
  p_free_limit int, p_global_daily int, p_ip_daily int
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_used int; v_extra int; v_today int; v_ip int; v_id uuid;
begin
  -- Serializa por usuario para que dos clics a la vez no se salten el límite
  perform pg_advisory_xact_lock(hashtext(p_user::text));

  select count(*) into v_used from designs where user_id = p_user and status <> 'failed';
  select coalesce((select extra from credit_grants where user_id = p_user), 0) into v_extra;
  if v_used >= p_free_limit + v_extra then
    raise exception 'LIMIT_USER';
  end if;

  select count(*) into v_today from designs
    where status <> 'failed' and created_at > now() - interval '24 hours';
  if v_today >= p_global_daily then
    raise exception 'LIMIT_GLOBAL';
  end if;

  if p_ip is not null then
    select count(*) into v_ip from designs
      where ip = p_ip and status <> 'failed' and created_at > now() - interval '24 hours';
    if v_ip >= p_ip_daily then
      raise exception 'LIMIT_IP';
    end if;
  end if;

  insert into designs (user_id, style, pet_name, detail, ip)
    values (p_user, p_style, p_pet_name, p_detail, p_ip)
    returning id into v_id;
  return v_id;
end $$;

revoke all on function public.claim_generation(uuid,text,text,text,text,int,int,int) from public, anon, authenticated;

-- Cuántos renders le quedan a un usuario (lo usa el servidor para el contador).
create or replace function public.remaining_generations(p_user uuid, p_free_limit int)
returns int language sql security definer set search_path = public stable as $$
  select greatest(0,
    p_free_limit
    + coalesce((select extra from credit_grants where user_id = p_user), 0)
    - (select count(*)::int from designs where user_id = p_user and status <> 'failed'));
$$;

revoke all on function public.remaining_generations(uuid,int) from public, anon, authenticated;
