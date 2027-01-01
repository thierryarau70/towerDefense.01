-- Eternal Bastion: ranking online. Só acrescenta ao schema próprio; nada do Agenda Emi é tocado.
-- NÃO aplicada no projeto remoto: testada apenas no servidor local (tests/unit/ranking.test.ts).

-- Bilhete: o servidor anota quando a partida começou. Sem ele o resultado entra como "sem confirmação".
create table eternal_bastion.tickets (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references eternal_bastion.players (id) on delete cascade,
  run jsonb not null,
  started_at timestamptz not null default now(),
  used boolean not null default false
);
create index tickets_player_idx on eternal_bastion.tickets (player_id, started_at);

create table eternal_bastion.scores (
  id bigint generated always as identity primary key,
  player_id uuid not null references eternal_bastion.players (id) on delete cascade,
  mode text not null,
  diff text not null,
  rules smallint not null,
  chapter smallint not null default 0,
  hero text not null,
  map text not null,
  seed bigint not null,
  wave integer not null check (wave between 1 and 2000),
  kills integer not null check (kills >= 0),
  bosses integer not null check (bosses >= 0),
  secs integer not null check (secs > 0),
  level integer not null check (level > 0),
  won boolean not null default false,
  -- falso quando a partida começou sem internet: fica em lista separada
  verified boolean not null,
  at timestamptz not null default now()
);
create index scores_list_idx on eternal_bastion.scores (mode, diff, rules, verified, at);
create index scores_player_idx on eternal_bastion.scores (player_id, at);
-- o mesmo resultado enviado duas vezes (a rede caiu na resposta) conta uma vez
create unique index scores_once_idx on eternal_bastion.scores (player_id, mode, diff, seed, wave, kills, secs);

grant select, insert, update, delete on eternal_bastion.tickets, eternal_bastion.scores to eternal_bastion_app;
alter table eternal_bastion.tickets enable row level security;
alter table eternal_bastion.scores enable row level security;
-- cada um só alcança os próprios bilhetes; o placar é lido por todos e escrito só em nome de quem está na transação
create policy app_tickets on eternal_bastion.tickets to eternal_bastion_app
  using (player_id = nullif(current_setting('eternal_bastion.player', true), '')::uuid)
  with check (player_id = nullif(current_setting('eternal_bastion.player', true), '')::uuid);
create policy app_scores_read on eternal_bastion.scores for select to eternal_bastion_app using (true);
create policy app_scores_write on eternal_bastion.scores for insert to eternal_bastion_app
  with check (player_id = nullif(current_setting('eternal_bastion.player', true), '')::uuid);
create policy app_scores_trim on eternal_bastion.scores for delete to eternal_bastion_app
  using (player_id = nullif(current_setting('eternal_bastion.player', true), '')::uuid);
