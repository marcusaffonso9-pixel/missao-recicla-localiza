-- ============================================================================
-- Schema Supabase — Missão Recicla: Localiza Urbanismo (CicloTrash)
-- Cole e execute no SQL Editor do seu projeto gratuito no Supabase.
-- Segurança: a senha de admin fica APENAS em hash bcrypt no schema `private`
-- (inacessível pela API pública); NUNCA existe no JavaScript do cliente.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- 1. Tabela de partidas / pontuações
create table if not exists public.game_sessions (
  id bigint generated always as identity primary key,
  player_name text not null,
  player_key text not null,
  area text not null,
  hero text not null check (hero in ('ze_coleta', 'maria_latinha')),
  score integer not null default 0,
  items_collected integer not null default 0,
  golden_cans integer not null default 0,
  boss_defeated boolean not null default false,
  quiz_correct integer not null default 0,
  quiz_total integer not null default 0,
  stars integer not null default 0,
  hearts_remaining integer not null default 0,
  total_time_sec integer not null default 0,
  photo_url text,
  created_at timestamptz not null default now()
);

alter table public.game_sessions add column if not exists golden_cans integer not null default 0;
alter table public.game_sessions add column if not exists stars integer not null default 0;
alter table public.game_sessions add column if not exists hearts_remaining integer not null default 0;
alter table public.game_sessions add column if not exists total_time_sec integer not null default 0;
alter table public.game_sessions add column if not exists photo_url text;

create index if not exists idx_game_sessions_score on public.game_sessions (score desc);
create index if not exists idx_game_sessions_player_key on public.game_sessions (player_key);

-- 2. Tabela de respostas do quiz (diagnóstico de cultura para a apresentação)
create table if not exists public.quiz_answers (
  id bigint generated always as identity primary key,
  question_id integer not null,
  correct boolean not null,
  player_name text not null,
  area text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_quiz_answers_question_id on public.quiz_answers (question_id);

-- 3. Row Level Security (leitura e inserção públicas pelo anon key; delete/reset apenas via RPC)
alter table public.game_sessions enable row level security;
alter table public.quiz_answers enable row level security;

drop policy if exists "public_read_sessions" on public.game_sessions;
create policy "public_read_sessions" on public.game_sessions
  for select using (true);

drop policy if exists "public_insert_sessions" on public.game_sessions;
create policy "public_insert_sessions" on public.game_sessions
  for insert with check (
    length(trim(player_name)) >= 2
    and score >= 0
    and score <= 50000
  );

drop policy if exists "public_read_quiz" on public.quiz_answers;
create policy "public_read_quiz" on public.quiz_answers
  for select using (true);

drop policy if exists "public_insert_quiz" on public.quiz_answers;
create policy "public_insert_quiz" on public.quiz_answers
  for insert with check (question_id between 1 and 50);

-- 4. Armazenamento seguro da senha administrativa (hash bcrypt no schema privado)
-- IMPORTANTE: Troque 'DEFINA_SUA_SENHA_FORTE_AQUI' pela sua senha secreta ANTES de executar!
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.admin_secrets (
  key text primary key,
  pass_hash text not null,
  updated_at timestamptz not null default now()
);
revoke all on table private.admin_secrets from public, anon, authenticated;

insert into private.admin_secrets (key, pass_hash)
values ('ranking_admin', extensions.crypt('DEFINA_SUA_SENHA_FORTE_AQUI', extensions.gen_salt('bf', 10)))
on conflict (key) do update
set pass_hash = excluded.pass_hash,
    updated_at = now();

-- 5. RPC server-side para validar acesso ao Painel Admin (sem senha no código público)
create or replace function public.verify_admin_passcode(passcode text)
returns boolean
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  stored_hash text;
begin
  select pass_hash into stored_hash
  from private.admin_secrets
  where key = 'ranking_admin';

  if stored_hash is null or passcode is null or length(trim(passcode)) = 0 then
    return false;
  end if;

  return crypt(passcode, stored_hash) = stored_hash;
end;
$$;

grant execute on function public.verify_admin_passcode(text) to anon, authenticated;

-- 6. RPC server-side protegida para zerar o ranking antes da semana oficial
create or replace function public.reset_game_ranking(passcode text)
returns jsonb
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  is_valid boolean;
begin
  select public.verify_admin_passcode(passcode) into is_valid;
  if not coalesce(is_valid, false) then
    raise exception 'Senha administrativa inválida';
  end if;

  truncate table public.game_sessions, public.quiz_answers restart identity;
  return jsonb_build_object('ok', true, 'message', 'Ranking e estatísticas zerados com sucesso');
end;
$$;

grant execute on function public.reset_game_ranking(text) to anon, authenticated;
