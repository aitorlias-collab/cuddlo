-- Un aviso por tope y por día: el servidor inserta aquí antes de mandar el email,
-- así aunque lleguen muchas peticiones a la vez solo sale un correo.
create table if not exists public.avisos_tope (
  tipo       text not null,
  dia        date not null,
  created_at timestamptz not null default now(),
  primary key (tipo, dia)
);
alter table public.avisos_tope enable row level security;
-- Sin políticas: solo la service role (servidor) puede leer y escribir.
