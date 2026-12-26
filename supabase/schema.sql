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

-- login_pairings: pareamento app da tela principal (PWA iOS) <-> Safari logado.
-- O PWA gera um segredo de espera (só o hash vem ao banco) e recebe um código
-- curto; a pessoa aprova o código no navegador já logado com Google; a Edge
-- Function tga-login-pairing resgata uma única vez e gera a sessão real.
-- Sem acesso direto às tabelas: só RPCs security definer.
create table if not exists public.login_pairings (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  wait_secret_hash text not null check (wait_secret_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'pending' check (status in ('pending','approved','used','expired')),
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  approved_at timestamptz,
  used_at timestamptz,
  poll_attempts int not null default 0
);
create unique index if not exists login_pairings_active_code_idx
  on public.login_pairings (code_hash) where status in ('pending','approved');
create index if not exists login_pairings_created_idx
  on public.login_pairings (created_at desc);
alter table public.login_pairings enable row level security;
revoke all on table public.login_pairings from public, anon, authenticated;

create table if not exists public.login_pairing_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null default now(),
  attempts int not null default 0
);
alter table public.login_pairing_attempts enable row level security;
revoke all on table public.login_pairing_attempts from public, anon, authenticated;

-- Criar pareamento (PWA deslogado). Código de 6 caracteres sem letras
-- ambíguas (32 símbolos, ~1 bilhão de combinações), válido por 10 minutos.
create or replace function public.tga_create_login_pairing(p_wait_secret_hash text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text; v_id uuid; v_expires timestamptz; v_try int := 0; v_recent int;
begin
  if p_wait_secret_hash is null or p_wait_secret_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'pedido invalido' using errcode='22023';
  end if;
  update public.login_pairings set status='expired'
   where status in ('pending','approved') and expires_at <= now();
  delete from public.login_pairings
   where created_at < now() - interval '1 day';
  select count(*) into v_recent from public.login_pairings
   where created_at > now() - interval '1 minute';
  if v_recent >= 60 then
    raise exception 'muitos pedidos, tente em instantes' using errcode='54000';
  end if;
  loop
    v_try := v_try + 1;
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_alphabet, 1 + (get_byte(gen_random_bytes(1),0) % 32), 1);
    end loop;
    begin
      insert into public.login_pairings(code_hash, wait_secret_hash)
      values (encode(sha256(convert_to(v_code,'UTF8')),'hex'), p_wait_secret_hash)
      returning id, expires_at into v_id, v_expires;
      exit;
    exception when unique_violation then
      if v_try >= 8 then raise; end if;
    end;
  end loop;
  return jsonb_build_object('id', v_id, 'code', v_code, 'expires_at', v_expires);
end $$;
revoke all on function public.tga_create_login_pairing(text) from public;
grant execute on function public.tga_create_login_pairing(text) to anon, authenticated;

-- Aprovar pareamento (navegador logado). Máx. 10 tentativas a cada 10 min
-- por conta; código errado/vencido/já usado recebe a mesma resposta genérica.
create or replace function public.tga_approve_login_pairing(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code,''), '[^A-Za-z0-9]', '', 'g'));
  v_row public.login_pairings%rowtype;
  v_start timestamptz; v_count int; v_email text;
begin
  if v_uid is null then
    raise exception 'entre na sua conta para aprovar' using errcode='28000';
  end if;
  insert into public.login_pairing_attempts(user_id, window_start, attempts)
  values (v_uid, now(), 1)
  on conflict (user_id) do update set
    window_start = case when public.login_pairing_attempts.window_start < now() - interval '10 minutes'
                        then now() else public.login_pairing_attempts.window_start end,
    attempts = case when public.login_pairing_attempts.window_start < now() - interval '10 minutes'
                    then 1 else public.login_pairing_attempts.attempts + 1 end
  returning window_start, attempts into v_start, v_count;
  if v_count > 10 then
    raise exception 'muitas tentativas, espere alguns minutos' using errcode='54000';
  end if;
  if v_code !~ '^[A-Z2-9]{6}$' then
    raise exception 'codigo invalido ou vencido' using errcode='22023';
  end if;
  select * into v_row from public.login_pairings
   where code_hash = encode(sha256(convert_to(v_code,'UTF8')),'hex')
     and status in ('pending','approved')
   for update;
  if not found then
    raise exception 'codigo invalido ou vencido' using errcode='22023';
  end if;
  if v_row.expires_at <= now() then
    update public.login_pairings set status='expired' where id = v_row.id;
    raise exception 'codigo invalido ou vencido' using errcode='22023';
  end if;
  if v_row.status = 'approved' and v_row.user_id is distinct from v_uid then
    raise exception 'codigo invalido ou vencido' using errcode='22023';
  end if;
  update public.login_pairings
     set status='approved', user_id=v_uid, approved_at=coalesce(approved_at, now())
   where id = v_row.id;
  select email into v_email from auth.users where id = v_uid;
  return jsonb_build_object('ok', true, 'email', v_email);
end $$;
revoke all on function public.tga_approve_login_pairing(text) from public, anon;
grant execute on function public.tga_approve_login_pairing(text) to authenticated;

-- Resgatar (só a Edge Function, via service_role): confere o segredo de
-- espera e marca como usado na mesma transação — resgate único.
create or replace function public.tga_claim_login_pairing(p_id uuid, p_wait_secret_hash text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.login_pairings%rowtype; v_email text;
begin
  if p_id is null or p_wait_secret_hash is null or p_wait_secret_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('status','invalid');
  end if;
  select * into v_row from public.login_pairings where id = p_id for update;
  if not found or v_row.wait_secret_hash <> p_wait_secret_hash then
    if found then
      update public.login_pairings set poll_attempts = poll_attempts + 1 where id = p_id;
    end if;
    return jsonb_build_object('status','invalid');
  end if;
  if v_row.status in ('pending','approved') and v_row.expires_at <= now() then
    update public.login_pairings set status='expired' where id = p_id;
    return jsonb_build_object('status','expired');
  end if;
  if v_row.status = 'pending' then
    update public.login_pairings set poll_attempts = poll_attempts + 1 where id = p_id;
    return jsonb_build_object('status','pending','expires_at',v_row.expires_at);
  end if;
  if v_row.status <> 'approved' or v_row.user_id is null then
    return jsonb_build_object('status', v_row.status);
  end if;
  select email into v_email from auth.users where id = v_row.user_id;
  if v_email is null or v_email = '' then
    return jsonb_build_object('status','no_email');
  end if;
  update public.login_pairings set status='used', used_at=now() where id = p_id;
  return jsonb_build_object('status','approved','email',v_email);
end $$;
revoke all on function public.tga_claim_login_pairing(uuid,text) from public, anon, authenticated;
grant execute on function public.tga_claim_login_pairing(uuid,text) to service_role;

-- Desfazer resgate se a geração da sessão falhar (só Edge Function).
create or replace function public.tga_unclaim_login_pairing(p_id uuid, p_wait_secret_hash text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.login_pairings set status='approved', used_at=null
   where id = p_id and wait_secret_hash = p_wait_secret_hash
     and status='used' and expires_at > now();
  return jsonb_build_object('ok', found);
end $$;
revoke all on function public.tga_unclaim_login_pairing(uuid,text) from public, anon, authenticated;
grant execute on function public.tga_unclaim_login_pairing(uuid,text) to service_role;
