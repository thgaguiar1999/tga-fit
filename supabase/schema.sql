-- TGA Fit off-Muse v1 — schema Supabase (plano Free)
-- Rode este arquivo inteiro no SQL Editor do seu projeto Supabase.
-- Isolamento: Row Level Security em todas as tabelas; cada pessoa só
-- enxerga e altera as próprias linhas (auth.uid() = user_id).

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  -- v1 Free: foto como data URL JPEG redimensionada (320x320, ~dezenas de KB)
  -- direto no banco. Simples, sem bucket; migrar p/ Storage quando crescer.
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workout text not null check (workout in ('A','B','C','D','E','F')),
  position int not null default 0,
  name text not null,
  key text,
  sets_reps text,
  technique text,
  rest text,
  plan_load text,
  video_url text,
  video_author text,
  created_at timestamptz not null default now(),
  unique (user_id, workout, name)
);

create table if not exists public.logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  workout text not null check (workout in ('A','B','C','D','E','F')),
  exercise_name text not null,
  key text,
  set_label text,
  load_kg numeric not null default 0 check (load_kg >= 0),
  reps text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists exercises_user_workout_idx
  on public.exercises (user_id, workout, position);
create index if not exists logs_user_date_idx
  on public.logs (user_id, date desc);
create index if not exists logs_user_exercise_idx
  on public.logs (user_id, exercise_name, date desc);

alter table public.profiles  enable row level security;
alter table public.exercises enable row level security;
alter table public.logs      enable row level security;

-- profiles: dono lê/escreve só o próprio perfil
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = user_id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = user_id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = user_id);

-- exercises: dono total das próprias linhas
drop policy if exists "exercises_select_own" on public.exercises;
create policy "exercises_select_own" on public.exercises
  for select using (auth.uid() = user_id);
drop policy if exists "exercises_insert_own" on public.exercises;
create policy "exercises_insert_own" on public.exercises
  for insert with check (auth.uid() = user_id);
drop policy if exists "exercises_update_own" on public.exercises;
create policy "exercises_update_own" on public.exercises
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "exercises_delete_own" on public.exercises;
create policy "exercises_delete_own" on public.exercises
  for delete using (auth.uid() = user_id);

-- logs: dono total das próprias linhas
drop policy if exists "logs_select_own" on public.logs;
create policy "logs_select_own" on public.logs
  for select using (auth.uid() = user_id);
drop policy if exists "logs_insert_own" on public.logs;
create policy "logs_insert_own" on public.logs
  for insert with check (auth.uid() = user_id);
drop policy if exists "logs_update_own" on public.logs;
create policy "logs_update_own" on public.logs
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "logs_delete_own" on public.logs;
create policy "logs_delete_own" on public.logs
  for delete using (auth.uid() = user_id);

-- workout_history: versões anteriores do treino, guardadas no banco
create table if not exists public.workout_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  snapshot jsonb not null,
  label text,
  constraint workout_history_snapshot_size check (pg_column_size(snapshot) <= 262144),
  constraint workout_history_label_size check (label is null or char_length(label) <= 120)
);
create index if not exists workout_history_user_created_idx
  on public.workout_history (user_id, created_at desc);
alter table public.workout_history enable row level security;
drop policy if exists "workout_history_select_own" on public.workout_history;
create policy "workout_history_select_own" on public.workout_history
  for select using (auth.uid() = user_id);
drop policy if exists "workout_history_insert_own" on public.workout_history;
create policy "workout_history_insert_own" on public.workout_history
  for insert with check (auth.uid() = user_id);
drop policy if exists "workout_history_update_own" on public.workout_history;
create policy "workout_history_update_own" on public.workout_history
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "workout_history_delete_own" on public.workout_history;
create policy "workout_history_delete_own" on public.workout_history
  for delete using (auth.uid() = user_id);
