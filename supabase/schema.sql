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

-- api_keys: chave pessoal para o Muse da pessoa (só hash, nunca chave pura)
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Meu Muse' check (char_length(name) between 1 and 80),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  prefix text not null check (char_length(prefix) between 4 and 16),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz,
  usage_window_start timestamptz,
  usage_count int not null default 0
);
create index if not exists api_keys_user_idx on public.api_keys (user_id, created_at desc);
alter table public.api_keys enable row level security;
drop policy if exists "api_keys_select_own" on public.api_keys;
create policy "api_keys_select_own" on public.api_keys for select using (auth.uid() = user_id);
drop policy if exists "api_keys_insert_own" on public.api_keys;
create policy "api_keys_insert_own" on public.api_keys for insert with check (auth.uid() = user_id);
drop policy if exists "api_keys_update_own" on public.api_keys;
create policy "api_keys_update_own" on public.api_keys for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "api_keys_delete_own" on public.api_keys;
create policy "api_keys_delete_own" on public.api_keys for delete using (auth.uid() = user_id);

-- Valida chave, rate limit 120/hora por chave, devolve dono. Uso interno das RPCs.
create or replace function public.tga_api_auth(p_key text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid; v_user uuid; v_start timestamptz; v_count int;
begin
  if p_key is null or p_key !~ '^tga_[A-Za-z0-9_-]{32,80}$' then raise exception 'chave invalida' using errcode='28000'; end if;
  select id, user_id, usage_window_start, usage_count into v_id, v_user, v_start, v_count
    from public.api_keys
   where key_hash = encode(sha256(convert_to(p_key,'UTF8')),'hex') and revoked_at is null;
  if v_id is null then raise exception 'chave invalida' using errcode='28000'; end if;
  if v_start is null or v_start < now() - interval '1 hour' then
    update public.api_keys set usage_window_start=now(), usage_count=1, last_used_at=now() where id=v_id;
  elsif v_count >= 120 then
    raise exception 'limite de uso da chave, tente mais tarde' using errcode='54000';
  else
    update public.api_keys set usage_count=usage_count+1, last_used_at=now() where id=v_id;
  end if;
  return v_user;
end $$;
revoke all on function public.tga_api_auth(text) from public, anon, authenticated;

create or replace function public.tga_list_workout(p_key text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid := public.tga_api_auth(p_key);
begin
  return jsonb_build_object('exercises', coalesce((select jsonb_agg(jsonb_build_object(
    'workout',workout,'position',position,'name',name,'key',key,'sets_reps',sets_reps,
    'technique',technique,'rest',rest) order by workout, position)
    from public.exercises where user_id=v_user),'[]'::jsonb));
end $$;

create or replace function public.tga_recent_history(p_key text, p_limit int default 30)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid := public.tga_api_auth(p_key);
begin
  return jsonb_build_object('logs', coalesce((select jsonb_agg(x order by x->>'date' desc, x->>'created_at' desc) from (
    select jsonb_build_object('date',date,'workout',workout,'exercise_name',exercise_name,
      'set_label',set_label,'load_kg',load_kg,'reps',reps,'created_at',created_at) x
    from public.logs where user_id=v_user order by date desc, created_at desc
    limit least(greatest(coalesce(p_limit,30),1),200)) s),'[]'::jsonb));
end $$;

create or replace function public.tga_log_set(p_key text, p_workout text, p_exercise_name text,
  p_load_kg numeric, p_reps text default null, p_set_label text default null, p_date date default current_date)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid := public.tga_api_auth(p_key); v_key text; v_id uuid;
begin
  if p_workout not in ('A','B','C','D','E','F') then raise exception 'treino invalido'; end if;
  if p_load_kg is null or p_load_kg < 0 or p_load_kg > 2000 then raise exception 'carga invalida'; end if;
  if p_date is null or p_date > current_date + 1 or p_date < current_date - 366 then raise exception 'data invalida'; end if;
  select key into v_key from public.exercises
   where user_id=v_user and workout=p_workout and lower(name)=lower(trim(p_exercise_name)) limit 1;
  if not found then raise exception 'exercicio nao encontrado neste treino'; end if;
  insert into public.logs(user_id,date,workout,exercise_name,key,set_label,load_kg,reps)
  values(v_user,p_date,p_workout,trim(p_exercise_name),v_key,
    left(nullif(trim(coalesce(p_set_label,'')),''),20),p_load_kg,
    left(nullif(trim(coalesce(p_reps,'')),''),40)) returning id into v_id;
  return jsonb_build_object('ok',true,'id',v_id,'date',p_date,'workout',p_workout,
    'exercise_name',trim(p_exercise_name),'load_kg',p_load_kg);
end $$;

revoke all on function public.tga_list_workout(text) from public;
revoke all on function public.tga_recent_history(text,int) from public;
revoke all on function public.tga_log_set(text,text,text,numeric,text,text,date) from public;
grant execute on function public.tga_list_workout(text) to anon, authenticated;
grant execute on function public.tga_recent_history(text,int) to anon, authenticated;
grant execute on function public.tga_log_set(text,text,text,numeric,text,text,date) to anon, authenticated;

-- Versões para conector: chave vai no header X-TGA-Key (cofre injeta, nunca no corpo/log)
create or replace function public.tga_header_key()
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((current_setting('request.headers', true)::jsonb ->> 'x-tga-key'), '')
$$;
revoke all on function public.tga_header_key() from public, anon, authenticated;
create or replace function public.tga_list_workout_h() returns jsonb
language sql security definer set search_path = public, pg_temp as $$
  select public.tga_list_workout(public.tga_header_key()) $$;
create or replace function public.tga_recent_history_h(p_limit int default 30) returns jsonb
language sql security definer set search_path = public, pg_temp as $$
  select public.tga_recent_history(public.tga_header_key(), p_limit) $$;
create or replace function public.tga_log_set_h(p_workout text, p_exercise_name text, p_load_kg numeric,
  p_reps text default null, p_set_label text default null, p_date date default current_date) returns jsonb
language sql security definer set search_path = public, pg_temp as $$
  select public.tga_log_set(public.tga_header_key(), p_workout, p_exercise_name, p_load_kg, p_reps, p_set_label, p_date) $$;
revoke all on function public.tga_list_workout_h() from public;
revoke all on function public.tga_recent_history_h(int) from public;
revoke all on function public.tga_log_set_h(text,text,numeric,text,text,date) from public;
grant execute on function public.tga_list_workout_h() to anon, authenticated;
grant execute on function public.tga_recent_history_h(int) to anon, authenticated;
grant execute on function public.tga_log_set_h(text,text,numeric,text,text,date) to anon, authenticated;
