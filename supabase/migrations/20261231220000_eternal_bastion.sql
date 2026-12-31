-- Eternal Bastion: contas e progresso dos jogadores, isolados do Agenda Emi.
-- Só acrescenta: nenhum objeto existente é alterado.
create schema eternal_bastion;
revoke all on schema eternal_bastion from public;

-- Papel sem login usado pela Edge Function em toda transação (SET LOCAL ROLE).
-- Não recebe nada fora deste schema, então nem um defeito na função alcança os dados da clínica.
create role eternal_bastion_app nologin noinherit;
grant eternal_bastion_app to current_user with inherit false, set true;
grant usage on schema eternal_bastion to eternal_bastion_app;

create table eternal_bastion.players (
  id uuid primary key default gen_random_uuid(),
  nick text not null check (char_length(nick) between 3 and 16),
  nick_key text not null unique,
  pass_salt text not null,
  pass_hash text not null,
  recovery_hash text not null,
  created_at timestamptz not null default now()
);

create table eternal_bastion.sessions (
  token_hash text primary key,
  player_id uuid not null references eternal_bastion.players (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '180 days'
);
create index sessions_player_idx on eternal_bastion.sessions (player_id);

create table eternal_bastion.saves (
  player_id uuid primary key references eternal_bastion.players (id) on delete cascade,
  rev integer not null,
  data text not null check (octet_length(data) <= 400000),
  updated_at timestamptz not null default now(),
  window_at timestamptz not null default now(),
  window_n integer not null default 1
);

-- Tentativas de entrada e cadastro, para limitar abuso. O endereço de rede só entra como hash.
create table eternal_bastion.attempts (
  id bigint generated always as identity primary key,
  key text not null,
  at timestamptz not null default now()
);
create index attempts_key_idx on eternal_bastion.attempts (key, at);

grant select, insert, update, delete on all tables in schema eternal_bastion to eternal_bastion_app;

alter table eternal_bastion.players enable row level security;
alter table eternal_bastion.sessions enable row level security;
alter table eternal_bastion.saves enable row level security;
alter table eternal_bastion.attempts enable row level security;

create policy app_players on eternal_bastion.players to eternal_bastion_app using (true) with check (true);
create policy app_sessions on eternal_bastion.sessions to eternal_bastion_app using (true) with check (true);
create policy app_attempts on eternal_bastion.attempts to eternal_bastion_app using (true) with check (true);
-- o progresso só é visível para o jogador identificado na transação
create policy app_saves on eternal_bastion.saves to eternal_bastion_app
  using (player_id = nullif(current_setting('eternal_bastion.player', true), '')::uuid)
  with check (player_id = nullif(current_setting('eternal_bastion.player', true), '')::uuid);
