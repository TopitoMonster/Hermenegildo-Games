-- Ajedrez «Con amigos»: tablas y reglas de acceso para Supabase.
-- Se pega entero en SQL Editor y se pulsa Run. Se puede ejecutar más de una vez.
-- El juego no tiene cuentas: quien tenga la clave pública puede ver y mover salas,
-- así que aquí solo se guardan el nombre que escribe cada jugador y las jugadas.
begin;

create table if not exists public.chess_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[2-9A-HJKMNP-Z]{5}$'),
  mode text not null check (mode in ('1v1', '4p_ffa', '4p_teams')),
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'finished')),
  time_control_ms integer not null check (time_control_ms between 0 and 86400000),
  increment_ms integer not null default 0 check (increment_ms between 0 and 600000),
  turn_color text not null check (turn_color in ('white', 'black', 'red', 'blue', 'yellow', 'green')),
  winner text check (length(winner) <= 40),
  board_state jsonb not null default '{}'
    check (jsonb_typeof(board_state) = 'object' and octet_length(board_state::text) <= 65536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chess_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.chess_rooms (id) on delete cascade,
  seat_color text not null check (seat_color in ('white', 'black', 'red', 'blue', 'yellow', 'green')),
  display_name text not null default '' check (length(display_name) <= 40),
  is_bot boolean not null default false,
  is_host boolean not null default false,
  score integer not null default 0,
  time_remaining_ms integer,
  is_eliminated boolean not null default false,
  last_seen_at timestamptz not null default now(),
  unique (room_id, seat_color)
);

create index if not exists chess_rooms_created_at on public.chess_rooms (created_at);
create index if not exists chess_rooms_updated_at on public.chess_rooms (updated_at);

-- Al crear una sala se borran las que llevan 30 días sin usarse, y hay un tope por hora
-- para que nadie llene la base de datos.
create or replace function public.chess_rooms_limpieza() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.chess_rooms where created_at > now() - interval '1 hour') >= 300 then
    raise exception 'Hay demasiadas salas nuevas. Prueba dentro de un rato.';
  end if;
  delete from public.chess_rooms where updated_at < now() - interval '30 days';
  return new;
end $$;

create or replace function public.chess_rooms_fecha() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

revoke all on function public.chess_rooms_limpieza() from public, anon, authenticated;
revoke all on function public.chess_rooms_fecha() from public, anon, authenticated;

drop trigger if exists chess_rooms_limpieza on public.chess_rooms;
create trigger chess_rooms_limpieza before insert on public.chess_rooms
  for each row execute function public.chess_rooms_limpieza();
drop trigger if exists chess_rooms_fecha on public.chess_rooms;
create trigger chess_rooms_fecha before update on public.chess_rooms
  for each row execute function public.chess_rooms_fecha();

-- Permisos: solo lo que usa el juego. Nadie puede borrar, ni cambiar el código
-- o el modo de una sala, ni pasar un jugador a otra sala.
revoke all on public.chess_rooms, public.chess_players from public, anon, authenticated;
grant usage on schema public to anon;
grant select on public.chess_rooms, public.chess_players to anon;
grant insert (code, mode, time_control_ms, increment_ms, turn_color) on public.chess_rooms to anon;
grant update (status, winner, board_state, turn_color, updated_at) on public.chess_rooms to anon;
grant insert (id, room_id, seat_color, display_name, is_bot, is_host, score,
  time_remaining_ms, is_eliminated, last_seen_at) on public.chess_players to anon;
grant update (id, display_name, is_bot, is_host, score,
  time_remaining_ms, is_eliminated, last_seen_at) on public.chess_players to anon;

alter table public.chess_rooms enable row level security;
alter table public.chess_players enable row level security;

drop policy if exists "ver salas" on public.chess_rooms;
drop policy if exists "crear salas" on public.chess_rooms;
drop policy if exists "jugar salas" on public.chess_rooms;
create policy "ver salas" on public.chess_rooms for select to anon using (true);
create policy "crear salas" on public.chess_rooms for insert to anon with check (status = 'waiting');
create policy "jugar salas" on public.chess_rooms for update to anon using (true) with check (true);

drop policy if exists "ver jugadores" on public.chess_players;
drop policy if exists "sentarse" on public.chess_players;
drop policy if exists "cambiar jugador" on public.chess_players;
create policy "ver jugadores" on public.chess_players for select to anon using (true);
create policy "sentarse" on public.chess_players for insert to anon with check (true);
create policy "cambiar jugador" on public.chess_players for update to anon using (true) with check (true);

notify pgrst, 'reload schema';
commit;
