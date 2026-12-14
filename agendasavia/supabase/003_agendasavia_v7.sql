-- =====================================================================================
-- AgendaSavia v7 · Script completo e idempotente para Supabase (proyecto bwiiyqgrvsttedalyhdw)
-- Se puede ejecutar tantas veces como haga falta: no borra datos.
--  · Conserva centros, centro_datos y centro_operativa (formato v6). La app v7 los migra sola
--    al formato nuevo (centro_docs) la primera vez que cada centro entra.
--  · Acceso gratuito permanente (is_free), lista de correos gratuitos y Master Admin.
--  · Mensajería interna centro ⇄ Master Admin, avisos globales (broadcast) e impersonación.
--  · Agenda, bloqueos, horarios ampliados, clientas y cobros en documentos JSON versionados
--    (centro_docs) con control de concurrencia, más vistas SQL de consulta.
--  · Archivo permanente de citas (as_citas_archivo): cada vez que la agenda se sincroniza, el
--    servidor guarda una copia de cada cita; las citas borradas desde la app quedan marcadas como
--    eliminadas (nunca se pierden) para poder revisarlas o recuperarlas.
--  · RLS activado en todas las tablas: el público (anon) solo accede mediante funciones RPC
--    SECURITY DEFINER que validan el token de sesión; websize130@gmail.com tiene acceso total
--    vía RPC de administración y vía políticas RLS si entra con Supabase Auth.
-- =====================================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- 1. Tablas
create table if not exists public.centros (
  id            bigserial primary key,
  slug          text unique not null,
  center_name   text not null default 'Centro',
  phone         text,
  user_email    text unique not null,
  password_hash text not null,
  plan          text,
  promo         text,
  created_at    timestamptz not null default now()
);
alter table public.centros
  add column if not exists salt        text,
  add column if not exists rq          text,
  add column if not exists rsalt       text,
  add column if not exists rhash       text,
  add column if not exists status      text not null default 'aldia',
  add column if not exists fails       int  not null default 0,
  add column if not exists lock_until  timestamptz,
  add column if not exists is_free     boolean not null default false,
  add column if not exists must_change boolean not null default false,
  add column if not exists last_seen   timestamptz;
-- Los planes válidos ahora son prueba, mensual, anual, gratis, vip (antiguo) y master:
-- se retira cualquier CHECK antiguo sobre la columna plan que no los admita.
do $$
declare r record;
begin
  for r in select conname from pg_constraint
            where conrelid = 'public.centros'::regclass and contype = 'c'
              and pg_get_constraintdef(oid) ilike '%plan%' and conname <> 'centros_plan_v7_chk' loop
    execute format('alter table public.centros drop constraint %I', r.conname);
  end loop;
  if not exists (select 1 from pg_constraint where conname = 'centros_plan_v7_chk') then
    alter table public.centros add constraint centros_plan_v7_chk
      check (plan is null or plan in ('prueba','mensual','anual','gratis','vip','master')) not valid;
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'centros_status_chk') then
    alter table public.centros add constraint centros_status_chk check (status in ('aldia','pendiente','bloqueado'));
  end if;
end $$;

-- Formato v6 (se conserva intacto como respaldo y origen de la migración)
create table if not exists public.centro_datos (
  slug       text primary key references public.centros(slug) on delete cascade,
  clients    jsonb default '[]'::jsonb,
  services   jsonb default '[]'::jsonb,
  pros       jsonb default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.centro_operativa (
  slug       text primary key references public.centros(slug) on delete cascade,
  ops        jsonb default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.centro_operativa
  add column if not exists day    jsonb,
  add column if not exists future jsonb default '[]'::jsonb;

-- Sesiones por token (hash sha256). impersonated_by marca las sesiones abiertas por Master Admin.
create table if not exists public.as_sesiones (
  token_hash text primary key,
  slug       text not null references public.centros(slug) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '90 days'
);
alter table public.as_sesiones add column if not exists impersonated_by text;
create index if not exists as_sesiones_slug_idx on public.as_sesiones(slug);

-- Formato v7: un documento JSON versionado por centro y tipo
--   cat = catálogo (servicios, profesionales, etiquetas, horario base y horas extra, ajustes)
--   cli = clientas (fichas, alergias, contraindicaciones, preferencias, etiquetas)
--   age = agenda (citas con varios servicios y bloqueos de 5 en 5 minutos o día completo)
--   caj = caja (cobros, pagos combinados/parciales, devoluciones, correcciones, tarjetas regalo)
create table if not exists public.centro_docs (
  slug       text not null references public.centros(slug) on delete cascade,
  kind       text not null check (kind in ('cat','cli','age','caj')),
  data       jsonb not null default '{}'::jsonb,
  rev        bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (slug, kind)
);

-- Archivo permanente de citas: una fila por cita, se rellena sola desde el documento de agenda (age).
-- No se borra nada: si la cita se elimina en la app, queda con eliminada = true y su último contenido.
create table if not exists public.as_citas_archivo (
  slug          text not null references public.centros(slug) on delete cascade,
  id            text not null,
  fecha         date,
  inicio_min    int,
  duracion_min  int,
  profesional   text,
  clienta_id    text,
  clienta       text,
  telefono      text,
  servicios     text,
  precio        numeric(10,2),
  estado        text,
  notas         text,
  data          jsonb not null default '{}'::jsonb,
  u             bigint not null default 0,
  eliminada     boolean not null default false,
  eliminada_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (slug, id)
);
create index if not exists as_citas_archivo_fecha_idx on public.as_citas_archivo(slug, fecha);

-- Compatibilidad con una versión anterior desplegada (mensajes con columnas de/texto/leido y
-- avisos con titulo/texto/nivel): se renombran a *_v6 conservando todos sus datos, se
-- renombran también sus índices para liberar los nombres y más abajo se copian al nuevo formato.
do $$
declare r record; t text; col text;
begin
  foreach t in array array['as_mensajes','as_avisos'] loop
    col := case t when 'as_mensajes' then 'from_admin' else 'title' end;
    if to_regclass('public.' || t) is not null
       and to_regclass('public.' || t || '_v6') is null
       and not exists (select 1 from information_schema.columns
                        where table_schema = 'public' and table_name = t and column_name = col) then
      execute format('alter table public.%I rename to %I', t, t || '_v6');
      for r in select i.relname from pg_index x join pg_class i on i.oid = x.indexrelid
                where x.indrelid = ('public.' || t || '_v6')::regclass loop
        execute format('alter index public.%I rename to %I', r.relname, r.relname || '_v6');
      end loop;
      execute format('revoke all on public.%I from anon, authenticated', t || '_v6');
    end if;
  end loop;
  -- Contraseña temporal de la versión anterior (temp_pw) → must_change
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'centros' and column_name = 'temp_pw') then
    execute 'update public.centros set must_change = true where temp_pw and not must_change';
  end if;
  -- Sesiones de suplantación de la versión anterior (imp = true)
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'as_sesiones' and column_name = 'imp') then
    execute 'update public.as_sesiones set impersonated_by = ''websize130@gmail.com'' where imp and impersonated_by is null';
  end if;
end $$;

-- Mensajería interna bidireccional centro ⇄ Master Admin
create table if not exists public.as_mensajes (
  id         bigserial primary key,
  slug       text not null references public.centros(slug) on delete cascade,
  from_admin boolean not null default false,
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index if not exists as_mensajes_slug_idx on public.as_mensajes(slug, created_at);

-- Avisos globales (banner para todos los centros)
create table if not exists public.as_avisos (
  id         bigserial primary key,
  title      text not null check (char_length(title) between 1 and 120),
  body       text not null default '' check (char_length(body) <= 1000),
  level      text not null default 'info' check (level in ('info','aviso','ok')),
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

-- Correos con acceso gratuito permanente (aunque aún no se hayan registrado)
create table if not exists public.as_free_emails (
  email      text primary key,
  note       text,
  created_at timestamptz not null default now()
);
insert into public.as_free_emails(email, note) values ('aurabeuty2026@gmail.com', 'Aura Beauty Studio · clienta principal')
  on conflict (email) do nothing;

-- Copia de datos de la versión anterior (solo si existen y la tabla nueva está vacía)
do $$
begin
  if to_regclass('public.as_vip_emails') is not null then
    execute $q$insert into public.as_free_emails(email, note)
               select lower(trim(email)), coalesce(nota, 'Importado de as_vip_emails') from public.as_vip_emails
                where email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
               on conflict (email) do nothing$q$;
  end if;
  if to_regclass('public.as_mensajes_v6') is not null and not exists (select 1 from public.as_mensajes) then
    execute $q$insert into public.as_mensajes(slug, from_admin, body, created_at, read_at)
               select m.slug, m.de = 'admin', left(m.texto, 2000), m.created_at,
                      case when m.leido then m.created_at end
                 from public.as_mensajes_v6 m join public.centros c on c.slug = m.slug
                where char_length(m.texto) >= 1 order by m.id$q$;
  end if;
  if to_regclass('public.as_avisos_v6') is not null and not exists (select 1 from public.as_avisos) then
    execute $q$insert into public.as_avisos(title, body, level, active, created_at, expires_at)
               select left(coalesce(nullif(trim(a.titulo), ''), 'Aviso'), 120), left(a.texto, 1000),
                      case a.nivel when 'alerta' then 'aviso' when 'aviso' then 'aviso' else 'info' end,
                      a.activo, a.created_at, a.expira_en
                 from public.as_avisos_v6 a order by a.id$q$;
  end if;
end $$;

-- La versión anterior forzaba plan 'vip' al insertar; ahora as_register decide (gratis / prueba / master)
drop trigger if exists as_centros_free_bi on public.centros;

-- Datos: cuentas gratuitas existentes
update public.centros set is_free = true, plan = 'gratis', promo = null
 where (plan = 'vip' or user_email in (select email from public.as_free_emails)) and not is_free;
update public.centros set is_free = true where user_email = 'websize130@gmail.com' and not is_free;

-- ---------------------------------------------------------------- 2. RLS
alter table public.centros          enable row level security;
alter table public.centro_datos     enable row level security;
alter table public.centro_operativa enable row level security;
alter table public.as_sesiones      enable row level security;
alter table public.centro_docs      enable row level security;
alter table public.as_mensajes      enable row level security;
alter table public.as_avisos        enable row level security;
alter table public.as_free_emails   enable row level security;
alter table public.as_citas_archivo enable row level security;

-- ¿El usuario de Supabase Auth es el Master Admin?
--   Exige que el JWT sea del correo maestro Y que ese correo esté confirmado en auth.users,
--   para que nadie obtenga permisos globales registrándose en Auth con el correo sin verificarlo.
create or replace function public._as_jwt_master() returns boolean
language plpgsql stable security definer set search_path = public, auth as $$
declare c jsonb := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb);
begin
  if lower(coalesce(c ->> 'email', '')) <> 'websize130@gmail.com' or to_regclass('auth.users') is null then
    return false;
  end if;
  return exists (select 1 from auth.users u
                  where u.id::text = c ->> 'sub' and lower(u.email) = 'websize130@gmail.com'
                    and u.email_confirmed_at is not null);
end $$;

do $$
declare t text;
begin
  foreach t in array array['centros','centro_datos','centro_operativa','as_sesiones','centro_docs','as_mensajes','as_avisos','as_free_emails','as_citas_archivo'] loop
    execute format('drop policy if exists as_master_all on public.%I', t);
    execute format('create policy as_master_all on public.%I for all to authenticated using (public._as_jwt_master()) with check (public._as_jwt_master())', t);
  end loop;
end $$;
-- Sin políticas para anon: el acceso anónimo directo a las tablas queda denegado.
revoke all on public.centros, public.centro_datos, public.centro_operativa, public.as_sesiones,
              public.centro_docs, public.as_mensajes, public.as_avisos, public.as_free_emails,
              public.as_citas_archivo from anon;

-- ---------------------------------------------------------------- 3. Funciones internas
-- Funciones RPC de la versión anterior: se eliminan (todas sus sobrecargas) porque cambian de
-- firma o ya no se usan; las que siguen existiendo se recrean justo debajo.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as f from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.proname = any (array[
              '_as_account','_as_admin','_as_arr','_as_auth','_as_json','_as_new_token','_as_centros_free_bi',
              '_as_imp_token','_as_log','_as_proj_datos','_as_proj_oper','_as_tok_imp',
              'as_account_status','as_admin_impersonate','as_admin_list','as_admin_msg_send','as_admin_reset_password',
              'as_admin_set_free','as_admin_set_status','as_change_password','as_change_plan','as_load','as_login',
              'as_msg_list','as_msg_send','as_promo_uses','as_register','as_save','as_update_account','as_user_salt',
              'as_ack_inbox','as_admin_aviso_clear','as_admin_aviso_set','as_admin_free_email','as_admin_msg_list',
              'as_admin_msg_threads','as_admin_stats','as_handle_vip_signup','as_poll','as_recover','as_rq',
              'as_set_recovery','as_wipe'])
              and not exists (select 1 from pg_trigger t where t.tgfoid = p.oid)
              and not exists (select 1 from pg_depend d where d.refobjid = p.oid
                                 and d.classid = 'pg_rewrite'::regclass) loop
    execute 'drop function ' || r.f;
  end loop;
end $$;
create or replace function public._as_json(v jsonb, d jsonb) returns jsonb
language sql immutable as $$ select case when v is null or v = 'null'::jsonb then d else v end $$;

create or replace function public._as_arr(v jsonb) returns jsonb
language sql immutable as $$ select case when jsonb_typeof(v) = 'array' then v else '[]'::jsonb end $$;

create or replace function public._as_num(t text) returns numeric
language sql immutable as $$ select case when t ~ '^-?[0-9]+(\.[0-9]+)?$' then t::numeric end $$;

create or replace function public._as_alive(e jsonb) returns boolean
language sql immutable as $$ select coalesce(e->>'del', '') not in ('1', 'true') $$;

-- Fecha 'YYYY-MM-DD' segura: devuelve null si no es válida (nunca lanza error)
create or replace function public._as_date(t text) returns date
language plpgsql immutable as $$
begin
  if t is null or t !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return t::date;
exception when others then return null;
end $$;

-- Copia las citas de un documento de agenda al archivo permanente.
--  · Inserta las nuevas y actualiza las que han cambiado (solo si la versión recibida es igual o más nueva).
--  · Las borradas en la app (del = 1) se marcan como eliminadas conservando su último contenido.
--  · Las que no vienen en el documento no se tocan: el archivo nunca pierde citas.
create or replace function public._as_archivar_citas(p_slug text, p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare pr jsonb;
begin
  select coalesce(jsonb_object_agg(p->>'id', p->>'name'), '{}'::jsonb) into pr
    from centro_docs d, jsonb_array_elements(_as_arr(d.data->'pros')) p
   where d.slug = p_slug and d.kind = 'cat' and coalesce(p->>'id', '') <> '' and coalesce(p->>'name', '') <> '';

  insert into as_citas_archivo as a (slug, id, fecha, inicio_min, duracion_min, profesional, clienta_id, clienta, telefono,
                                     servicios, precio, estado, notas, data, u, eliminada, eliminada_at, updated_at)
  select p_slug, e->>'id', _as_date(e->>'date'), _as_num(e->>'start')::int, _as_num(e->>'dur')::int,
         coalesce(pr->>(e->>'pro'), nullif(e->>'pro', '')), nullif(e->>'cid', ''), left(e->>'cname', 120), left(e->>'tel', 30),
         left((select string_agg(i->>'name', ' + ') from jsonb_array_elements(_as_arr(e->'items')) i), 500),
         _as_num(e->>'price'), coalesce(nullif(e->>'estado', ''), 'confirmada'), left(e->>'notes', 2000),
         e, coalesce(_as_num(e->>'u'), 0)::bigint, false, null, now()
    from (select distinct on (x->>'id') x as e
            from jsonb_array_elements(_as_arr(p_data->'citas')) x
           where jsonb_typeof(x) = 'object' and coalesce(x->>'id', '') <> '' and _as_alive(x)
           order by x->>'id', coalesce(_as_num(x->>'u'), 0) desc) s
  on conflict (slug, id) do update set
         fecha = excluded.fecha, inicio_min = excluded.inicio_min, duracion_min = excluded.duracion_min,
         profesional = excluded.profesional, clienta_id = excluded.clienta_id, clienta = excluded.clienta,
         telefono = excluded.telefono, servicios = excluded.servicios, precio = excluded.precio, estado = excluded.estado,
         notas = excluded.notas, data = excluded.data, u = excluded.u, eliminada = false, eliminada_at = null, updated_at = now()
   where a.u <= excluded.u and (a.data is distinct from excluded.data or a.eliminada);

  update as_citas_archivo a set eliminada = true, eliminada_at = now(), u = s.u, updated_at = now()
    from (select x->>'id' as id, max(coalesce(_as_num(x->>'u'), 0))::bigint as u
            from jsonb_array_elements(_as_arr(p_data->'citas')) x
           where jsonb_typeof(x) = 'object' and coalesce(x->>'id', '') <> '' and not _as_alive(x)
           group by 1) s
   where a.slug = p_slug and a.id = s.id and not a.eliminada and a.u <= s.u;
end $$;

-- Disparador: cada vez que se guarda la agenda de un centro, se actualiza su archivo de citas.
-- Si algo fallara al archivar, la agenda se guarda igualmente (solo se registra un aviso).
create or replace function public._as_archivar_citas_trg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'age' then
    begin
      perform _as_archivar_citas(new.slug, new.data);
    exception when others then
      raise warning 'as_citas_archivo: %', sqlerrm;
    end;
  end if;
  return new;
end $$;
drop trigger if exists as_citas_archivo_trg on public.centro_docs;
create trigger as_citas_archivo_trg after insert or update of data on public.centro_docs
  for each row execute function public._as_archivar_citas_trg();

-- Rellena el archivo con las agendas que ya existan
select public._as_archivar_citas(slug, data) from public.centro_docs where kind = 'age';

create or replace function public._as_new_token(p_slug text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare t text := encode(gen_random_bytes(24), 'hex');
begin
  delete from as_sesiones where slug = p_slug and expires_at < now();
  insert into as_sesiones(token_hash, slug) values (encode(digest(t, 'sha256'), 'hex'), p_slug);
  return t;
end $$;

-- Devuelve 'own' (sesión propia), 'imp' (Master Admin viendo como el centro) o null (no válida)
create or replace function public._as_sess(p_slug text, p_token text) returns text
language sql stable security definer set search_path = public, extensions as $$
  select case when impersonated_by is null then 'own' else 'imp' end
    from as_sesiones
   where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
     and slug = p_slug and expires_at > now()
   limit 1;
$$;

create or replace function public._as_auth(p_slug text, p_token text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select public._as_sess(p_slug, p_token) is not null;
$$;

create or replace function public._as_admin(p_token text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from as_sesiones s join centros c on c.slug = s.slug
                 where s.token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
                   and s.expires_at > now() and s.impersonated_by is null
                   and c.user_email = 'websize130@gmail.com');
$$;

create or replace function public._as_account(c public.centros) returns jsonb
language sql stable as $$
  select jsonb_build_object('slug', c.slug, 'center', c.center_name, 'phone', coalesce(c.phone, ''),
    'user', c.user_email, 'plan', c.plan, 'promo', c.promo, 'created', c.created_at, 'status', c.status,
    'is_free', c.is_free, 'must_change', c.must_change);
$$;

-- ---------------------------------------------------------------- 4. Cuentas
-- Registro: nombre del centro, correo, teléfono y contraseña. Gratis automático si el correo está en as_free_emails.
create or replace function public.as_register(p_slug text, p_exact boolean, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  u    text := lower(trim(coalesce(p->>'user', '')));
  pl   text := coalesce(p->>'plan', '');
  pr   text := upper(trim(coalesce(p->>'promo', '')));
  free boolean := false;
  base text; s text; n int := 2;
begin
  if u !~ '^[a-z0-9._@+-]{3,60}$' then return jsonb_build_object('error', 'bad_user'); end if;
  if coalesce(p->>'hash', '') = '' or coalesce(p->>'salt', '') = '' then return jsonb_build_object('error', 'bad_password'); end if;
  if u = 'websize130@gmail.com' then pl := 'master'; pr := null; free := true;
  else
    if u !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('error', 'bad_email'); end if;
    if coalesce(trim(p->>'phone'), '') !~ '[0-9]{6,}' then return jsonb_build_object('error', 'bad_phone'); end if;
    if exists (select 1 from as_free_emails where email = u) then pl := 'gratis'; pr := null; free := true;
    elsif pl in ('mensual', 'anual') then
      if not (pr = 'BIENVENIDA30' and pl = 'mensual') then pr := null; end if;
    else pl := 'prueba'; pr := null;
    end if;
  end if;
  if exists (select 1 from centros where user_email = u) then return jsonb_build_object('error', 'user_taken'); end if;
  base := trim(both '-' from regexp_replace(lower(coalesce(p_slug, '')), '[^a-z0-9-]+', '-', 'g'));
  base := left(coalesce(nullif(base, ''), 'centro'), 60);
  s := base;
  while exists (select 1 from centros where slug = s) loop
    if p_exact then return jsonb_build_object('error', 'slug_taken'); end if;
    s := base || '-' || n; n := n + 1;
  end loop;
  insert into centros(slug, center_name, phone, user_email, password_hash, salt, plan, promo, status, is_free, created_at, last_seen)
  values (s, left(coalesce(nullif(trim(p->>'center'), ''), 'Centro'), 60), left(nullif(trim(coalesce(p->>'phone', '')), ''), 20), u,
          crypt(p->>'hash', gen_salt('bf')), p->>'salt', pl, pr, 'aldia', free, now(), now());
  return jsonb_build_object('ok', true, 'slug', s, 'token', _as_new_token(s), 'is_free', free, 'plan', pl);
exception when unique_violation then
  return jsonb_build_object('error', 'user_taken');
end $$;

create or replace function public.as_user_salt(p_user text) returns text
language sql stable security definer set search_path = public as $$
  select salt from centros where user_email = lower(trim(coalesce(p_user, '')));
$$;

create or replace function public.as_login(p_user text, p_hash text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare c centros;
begin
  select * into c from centros where user_email = lower(trim(coalesce(p_user, ''))) for update;
  if not found then return jsonb_build_object('error', 'invalid'); end if;
  if c.lock_until is not null and c.lock_until > now() then
    return jsonb_build_object('error', 'locked', 'secs', ceil(extract(epoch from c.lock_until - now())));
  end if;
  if c.password_hash = crypt(coalesce(p_hash, ''), c.password_hash) then
    update centros set fails = 0, lock_until = null, last_seen = now() where id = c.id;
    return jsonb_build_object('ok', true, 'token', _as_new_token(c.slug), 'account', _as_account(c));
  end if;
  update centros set fails = case when c.fails + 1 >= 5 then 0 else c.fails + 1 end,
                     lock_until = case when c.fails + 1 >= 5 then now() + interval '30 seconds' else null end
   where id = c.id;
  return jsonb_build_object('error', 'invalid');
end $$;

create or replace function public.as_logout(p_slug text, p_token text) returns jsonb
language sql security definer set search_path = public, extensions as $$
  delete from as_sesiones where slug = p_slug and token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  select jsonb_build_object('ok', true);
$$;

create or replace function public.as_change_password(p_slug text, p_token text, p_salt text, p_hash text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  if _as_sess(p_slug, p_token) is distinct from 'own' then return jsonb_build_object('error', 'unauthorized'); end if;
  if coalesce(p_salt, '') = '' or coalesce(p_hash, '') = '' then return jsonb_build_object('error', 'bad_password'); end if;
  update centros set salt = p_salt, password_hash = crypt(p_hash, gen_salt('bf')), must_change = false where slug = p_slug;
  delete from as_sesiones where slug = p_slug and token_hash <> encode(digest(p_token, 'sha256'), 'hex') and impersonated_by is null;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.as_update_account(p_slug text, p_token text, p_center text, p_phone text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _as_auth(p_slug, p_token) then return jsonb_build_object('error', 'unauthorized'); end if;
  update centros set center_name = left(coalesce(nullif(trim(p_center), ''), center_name), 60),
                     phone = left(nullif(trim(coalesce(p_phone, '')), ''), 20)
   where slug = p_slug;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.as_change_plan(p_slug text, p_token text, p_plan text, p_promo text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _as_auth(p_slug, p_token) then return jsonb_build_object('error', 'unauthorized'); end if;
  if p_plan not in ('mensual', 'anual') then return jsonb_build_object('error', 'bad_plan'); end if;
  update centros set plan = p_plan,
         promo = case when promo is null and p_plan = 'mensual' and upper(coalesce(p_promo, '')) = 'BIENVENIDA30' then 'BIENVENIDA30' else promo end
   where slug = p_slug and not is_free and plan is distinct from 'master';
  return jsonb_build_object('ok', true);
end $$;

-- Estado de la cuenta + mensajes sin leer + avisos globales activos (se consulta en cada sincronización)
create or replace function public.as_me(p_slug text, p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s text := _as_sess(p_slug, p_token); c centros;
begin
  if s is null then return jsonb_build_object('error', 'unauthorized'); end if;
  if s = 'own' then update centros set last_seen = now() where slug = p_slug and (last_seen is null or last_seen < now() - interval '2 minutes'); end if;
  select * into c from centros where slug = p_slug;
  return _as_account(c) || jsonb_build_object(
    'imp', s = 'imp',
    'unread', (select count(*) from as_mensajes where slug = p_slug and from_admin and read_at is null),
    'avisos', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'body', body, 'level', level, 'created', created_at) order by created_at desc)
                          from as_avisos where active and (expires_at is null or expires_at > now())), '[]'::jsonb));
end $$;

create or replace function public.as_account_status(p_slug text, p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not _as_auth(p_slug, p_token) then return jsonb_build_object('error', 'unauthorized'); end if;
  return (select jsonb_build_object('status', status, 'plan', plan, 'promo', promo, 'is_free', is_free) from centros where slug = p_slug);
end $$;

create or replace function public.as_promo_uses(p_codes text[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(promo, n), '{}'::jsonb)
    from (select promo, count(*) n from centros where promo = any(coalesce(p_codes, '{}')) group by promo) t;
$$;

-- ---------------------------------------------------------------- 5. Datos v7 (documentos versionados)
-- Descarga los documentos cuya revisión es más nueva que la que ya tiene el dispositivo.
create or replace function public.as_doc_pull(p_slug text, p_token text, p_revs jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s text := _as_sess(p_slug, p_token);
begin
  if s is null then return jsonb_build_object('error', 'unauthorized'); end if;
  if s = 'own' and (select status from centros where slug = p_slug) = 'bloqueado' then return jsonb_build_object('error', 'blocked'); end if;
  return jsonb_build_object(
    'docs', coalesce((select jsonb_object_agg(kind, jsonb_build_object('data', data, 'rev', rev))
                        from centro_docs where slug = p_slug
                         and rev > coalesce(_as_num(coalesce(p_revs, '{}'::jsonb)->>kind), 0)), '{}'::jsonb),
    'revs', coalesce((select jsonb_object_agg(kind, rev) from centro_docs where slug = p_slug), '{}'::jsonb),
    'legacy', exists (select 1 from centro_datos where slug = p_slug) or exists (select 1 from centro_operativa where slug = p_slug));
end $$;

-- Sube un documento. Si otro dispositivo lo cambió antes (p_base distinto), devuelve conflicto con la versión del
-- servidor para que el dispositivo fusione los cambios elemento a elemento y vuelva a subirlo: no se pierde nada.
create or replace function public.as_doc_push(p_slug text, p_token text, p_kind text, p_data jsonb, p_base bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s text := _as_sess(p_slug, p_token); cur centro_docs; r bigint;
begin
  if s is null then return jsonb_build_object('error', 'unauthorized'); end if;
  if s = 'own' and (select status from centros where slug = p_slug) = 'bloqueado' then return jsonb_build_object('error', 'blocked'); end if;
  if p_kind not in ('cat', 'cli', 'age', 'caj') then return jsonb_build_object('error', 'bad_kind'); end if;
  if jsonb_typeof(p_data) <> 'object' then return jsonb_build_object('error', 'bad_data'); end if;
  if octet_length(p_data::text) > 8000000 then return jsonb_build_object('error', 'too_big'); end if;
  select * into cur from centro_docs where slug = p_slug and kind = p_kind for update;
  if found then
    if cur.rev <> coalesce(p_base, 0) then
      return jsonb_build_object('conflict', true, 'data', cur.data, 'rev', cur.rev);
    end if;
    update centro_docs set data = p_data, rev = cur.rev + 1, updated_at = clock_timestamp()
     where slug = p_slug and kind = p_kind returning rev into r;
  else
    if coalesce(p_base, 0) <> 0 then return jsonb_build_object('conflict', true, 'data', '{}'::jsonb, 'rev', 0); end if;
    insert into centro_docs(slug, kind, data, rev) values (p_slug, p_kind, p_data, 1) returning rev into r;
  end if;
  return jsonb_build_object('ok', true, 'rev', r);
end $$;

-- Lectura del formato v6 (solo para migrar)
create or replace function public.as_load(p_slug text, p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d jsonb; o jsonb;
begin
  if not _as_auth(p_slug, p_token) then return jsonb_build_object('error', 'unauthorized'); end if;
  select jsonb_build_object('data', jsonb_build_object('c', clients, 's', services, 'p', pros), 'ts', updated_at::text)
    into d from centro_datos where slug = p_slug;
  select jsonb_build_object('data', jsonb_build_object('ops', ops, 'day', day, 'future', coalesce(future, '[]'::jsonb)), 'ts', updated_at::text)
    into o from centro_operativa where slug = p_slug;
  return jsonb_build_object('datos', d, 'operativa', o, 'inbox', '[]'::jsonb);
end $$;

-- Compatibilidad: dispositivos con la versión 6 abierta siguen pudiendo guardar en las tablas antiguas.
create or replace function public.as_save(p_slug text, p_token text, p_kind text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t timestamptz;
begin
  if not _as_auth(p_slug, p_token) then return jsonb_build_object('error', 'unauthorized'); end if;
  if (select status from centros where slug = p_slug) = 'bloqueado' then return jsonb_build_object('error', 'blocked'); end if;
  if p_kind = 'datos' then
    insert into centro_datos(slug, clients, services, pros, updated_at)
    values (p_slug, _as_json(p_data->'c', '[]'), _as_json(p_data->'s', '[]'), _as_json(p_data->'p', '[]'), clock_timestamp())
    on conflict (slug) do update set clients = excluded.clients, services = excluded.services, pros = excluded.pros, updated_at = excluded.updated_at
    returning updated_at into t;
  elsif p_kind = 'operativa' then
    insert into centro_operativa(slug, ops, day, future, updated_at)
    values (p_slug, _as_json(p_data->'ops', '{}'), _as_json(p_data->'day', null), _as_json(p_data->'future', '[]'), clock_timestamp())
    on conflict (slug) do update set ops = excluded.ops, day = excluded.day, future = excluded.future, updated_at = excluded.updated_at
    returning updated_at into t;
  else
    return jsonb_build_object('error', 'bad_kind');
  end if;
  return jsonb_build_object('ok', true, 'ts', t::text);
end $$;

-- Archivo de citas del centro (para revisarlas y recuperar las que falten en el dispositivo)
create or replace function public.as_citas_archivo(p_slug text, p_token text, p_desde date, p_hasta date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s text := _as_sess(p_slug, p_token);
begin
  if s is null then return jsonb_build_object('error', 'unauthorized'); end if;
  if s = 'own' and (select status from centros where slug = p_slug) = 'bloqueado' then return jsonb_build_object('error', 'blocked'); end if;
  return jsonb_build_object('ok', true,
    'total', (select count(*) from as_citas_archivo where slug = p_slug and not eliminada),
    'citas', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'data', x.data, 'eliminada', x.eliminada,
                                                          'eliminada_at', x.eliminada_at, 'at', x.updated_at) order by x.fecha, x.inicio_min)
                         from (select * from as_citas_archivo
                                where slug = p_slug and (p_desde is null or fecha >= p_desde) and (p_hasta is null or fecha <= p_hasta)
                                order by fecha desc nulls last, inicio_min limit 5000) x), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------- 6. Mensajería (lado del centro)
create or replace function public.as_msg_list(p_slug text, p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s text := _as_sess(p_slug, p_token); out jsonb;
begin
  if s is null then return jsonb_build_object('error', 'unauthorized'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'admin', from_admin, 'body', body, 'at', created_at, 'read', read_at) order by created_at), '[]'::jsonb)
    into out from (select * from as_mensajes where slug = p_slug order by created_at desc limit 300) m;
  if s = 'own' then update as_mensajes set read_at = now() where slug = p_slug and from_admin and read_at is null; end if;
  return jsonb_build_object('ok', true, 'msgs', out);
end $$;

create or replace function public.as_msg_send(p_slug text, p_token text, p_body text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s text := _as_sess(p_slug, p_token);
begin
  if s is null then return jsonb_build_object('error', 'unauthorized'); end if;
  if char_length(trim(coalesce(p_body, ''))) not between 1 and 2000 then return jsonb_build_object('error', 'bad_body'); end if;
  if (select count(*) from as_mensajes where slug = p_slug and not from_admin and created_at > now() - interval '1 minute') >= 10 then
    return jsonb_build_object('error', 'rate');
  end if;
  insert into as_mensajes(slug, from_admin, body) values (p_slug, s = 'imp', trim(p_body));
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- 7. Master Admin (websize130@gmail.com)
create or replace function public.as_admin_list(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not _as_admin(p_token) then return jsonb_build_object('error', 'forbidden'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'slug', c.slug, 'center', c.center_name, 'user', c.user_email, 'phone', coalesce(c.phone, ''),
      'plan', c.plan, 'promo', c.promo, 'created', c.created_at, 'status', c.status, 'is_free', c.is_free,
      'must_change', c.must_change, 'last_seen', c.last_seen,
      'unread', (select count(*) from as_mensajes m where m.slug = c.slug and not m.from_admin and m.read_at is null),
      'last_msg', (select max(created_at) from as_mensajes m where m.slug = c.slug),
      'n_cli', (select count(*) from centro_docs d, jsonb_array_elements(_as_arr(d.data->'list')) e
                 where d.slug = c.slug and d.kind = 'cli' and _as_alive(e)),
      'n_citas', (select count(*) from centro_docs d, jsonb_array_elements(_as_arr(d.data->'citas')) e
                   where d.slug = c.slug and d.kind = 'age' and _as_alive(e)),
      'n_citas30', (select count(*) from centro_docs d, jsonb_array_elements(_as_arr(d.data->'citas')) e
                     where d.slug = c.slug and d.kind = 'age' and _as_alive(e)
                       and coalesce(e->>'date', '') >= to_char(now() - interval '30 days', 'YYYY-MM-DD')
                       and coalesce(e->>'date', '') <= to_char(now(), 'YYYY-MM-DD')),
      'docs_at', (select max(updated_at) from centro_docs d where d.slug = c.slug),
      'v7', exists (select 1 from centro_docs d where d.slug = c.slug))
      order by c.created_at desc)
    from centros c where c.user_email <> 'websize130@gmail.com'), '[]'::jsonb);
end $$;

create or replace function public.as_admin_set_status(p_token text, p_slug text, p_status text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _as_admin(p_token) then return jsonb_build_object('error', 'forbidden'); end if;
  if p_status not in ('aldia', 'pendiente', 'bloqueado') then return jsonb_build_object('error', 'bad_status'); end if;
  update centros set status = p_status where slug = p_slug and user_email <> 'websize130@gmail.com';
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.as_admin_set_free(p_token text, p_slug text, p_free boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _as_admin(p_token) then return jsonb_build_object('error', 'forbidden'); end if;
  update centros set is_free = coalesce(p_free, false),
         plan = case when coalesce(p_free, false) then 'gratis'
                     when plan in ('gratis', 'vip') then 'prueba' else plan end,
         promo = case when coalesce(p_free, false) then null else promo end,
         status = case when coalesce(p_free, false) and status = 'pendiente' then 'aldia' else status end
   where slug = p_slug and user_email <> 'websize130@gmail.com';
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- Contraseña temporal: el panel genera la contraseña y su hash en el navegador; el servidor solo guarda bcrypt(hash).
create or replace function public.as_admin_reset_password(p_token text, p_slug text, p_salt text, p_hash text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not _as_admin(p_token) then return jsonb_build_object('error', 'forbidden'); end if;
  if coalesce(p_salt, '') = '' or coalesce(p_hash, '') = '' then return jsonb_build_object('error', 'bad_password'); end if;
  update centros set salt = p_salt, password_hash = crypt(p_hash, gen_salt('bf')), must_change = true, fails = 0, lock_until = null
   where slug = p_slug and user_email <> 'websize130@gmail.com';
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  delete from as_sesiones where slug = p_slug and impersonated_by is null;
  return jsonb_build_object('ok', true);
end $$;

-- "Ver como [Centro]": sesión temporal (4 h) marcada como impersonación
create or replace function public.as_admin_impersonate(p_token text, p_slug text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare t text := encode(gen_random_bytes(24), 'hex'); c centros;
begin
  if not _as_admin(p_token) then return jsonb_build_object('error', 'forbidden'); end if;
  select * into c from centros where slug = p_slug and user_email <> 'websize130@gmail.com';
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  delete from as_sesiones where slug = p_slug and impersonated_by is not null and expires_at < now();
  insert into as_sesiones(token_hash, slug, expires_at, impersonated_by)
  values (encode(digest(t, 'sha256'), 'hex'), p_slug, now() + interval '4 hours', 'websize130@gmail.com');
  return jsonb_build_object('ok', true, 'token', t, 'account', _as_account(c));
end $$;

create or replace function public.as_admin_msgs(p_token text, p_slug text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare out jsonb;
begin
  if not _as_admin(p_token) then return jsonb_build_object('error', 'forbidden'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'admin', from_admin, 'body', body, 'at', created_at, 'read', read_at) order by created_at), '[]'::jsonb)
    into out from (select * from as_mensajes where slug = p_slug order by created_at desc limit 300) m;
  update as_mensajes set read_at = now() where slug = p_slug and not from_admin and read_at is null;
  return jsonb_build_object('ok', true, 'msgs', out);
end $$;

create or replace function public.as_admin_msg_send(p_token text, p_slug text, p_body text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _as_admin(p_token) then return jsonb_build_object('error', 'forbidden'); end if;
  if char_length(trim(coalesce(p_body, ''))) not between 1 and 2000 then return jsonb_build_object('error', 'bad_body'); end if;
  if not exists (select 1 from centros where slug = p_slug) then return jsonb_build_object('error', 'not_found'); end if;
  insert into as_mensajes(slug, from_admin, body) values (p_slug, true, trim(p_body));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.as_admin_avisos(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not _as_admin(p_token) then return jsonb_build_object('error', 'forbidden'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'body', body, 'level', level, 'active', active,
                    'created', created_at, 'expires', expires_at) order by created_at desc) from as_avisos), '[]'::jsonb);
end $$;

create or replace function public.as_admin_aviso_save(p_token text, p_id bigint, p_title text, p_body text, p_level text, p_active boolean, p_expires timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i bigint;
begin
  if not _as_admin(p_token) then return jsonb_build_object('error', 'forbidden'); end if;
  if char_length(trim(coalesce(p_title, ''))) not between 1 and 120 then return jsonb_build_object('error', 'bad_title'); end if;
  if p_id is null then
    insert into as_avisos(title, body, level, active, expires_at)
    values (trim(p_title), left(coalesce(p_body, ''), 1000), coalesce(nullif(p_level, ''), 'info'), coalesce(p_active, true), p_expires)
    returning id into i;
  else
    update as_avisos set title = trim(p_title), body = left(coalesce(p_body, ''), 1000), level = coalesce(nullif(p_level, ''), 'info'),
           active = coalesce(p_active, true), expires_at = p_expires where id = p_id returning id into i;
    if i is null then return jsonb_build_object('error', 'not_found'); end if;
  end if;
  return jsonb_build_object('ok', true, 'id', i);
end $$;

create or replace function public.as_admin_aviso_delete(p_token text, p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _as_admin(p_token) then return jsonb_build_object('error', 'forbidden'); end if;
  delete from as_avisos where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.as_admin_free_emails(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not _as_admin(p_token) then return jsonb_build_object('error', 'forbidden'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('email', f.email, 'note', f.note, 'created', f.created_at,
                    'registered', exists (select 1 from centros c where c.user_email = f.email)) order by f.created_at) from as_free_emails f), '[]'::jsonb);
end $$;

-- Designar (p_on = true) o retirar un correo con acceso gratuito permanente; se aplica también si ya está registrado.
create or replace function public.as_admin_free_email_set(p_token text, p_email text, p_note text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(coalesce(p_email, '')));
begin
  if not _as_admin(p_token) then return jsonb_build_object('error', 'forbidden'); end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('error', 'bad_email'); end if;
  if coalesce(p_on, true) then
    insert into as_free_emails(email, note) values (e, nullif(trim(coalesce(p_note, '')), ''))
      on conflict (email) do update set note = coalesce(excluded.note, as_free_emails.note);
    update centros set is_free = true, plan = 'gratis', promo = null where user_email = e and user_email <> 'websize130@gmail.com';
  else
    delete from as_free_emails where email = e;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- 8. Vistas de consulta (para el Master en el SQL Editor)
-- security_invoker: respetan RLS; anon no puede leerlas.
create or replace view public.v_as_citas with (security_invoker = true) as
  select d.slug, e->>'id' as id, e->>'date' as fecha, _as_num(e->>'start') as inicio_min, _as_num(e->>'dur') as duracion_min,
         e->>'cname' as clienta, e->>'pro' as profesional, _as_num(e->>'price') as precio, e->>'estado' as estado, e->'items' as servicios
    from public.centro_docs d, jsonb_array_elements(public._as_arr(d.data->'citas')) e
   where d.kind = 'age' and public._as_alive(e);

create or replace view public.v_as_bloqueos with (security_invoker = true) as
  select d.slug, e->>'id' as id, e->>'date' as fecha, e->>'to' as hasta, _as_num(e->>'start') as inicio_min, _as_num(e->>'end') as fin_min,
         coalesce((e->>'allDay') in ('1', 'true'), false) as dia_completo, e->>'pro' as profesional, e->>'reason' as motivo
    from public.centro_docs d, jsonb_array_elements(public._as_arr(d.data->'blocks')) e
   where d.kind = 'age' and public._as_alive(e);

create or replace view public.v_as_horario_extra with (security_invoker = true) as
  select d.slug, e->>'date' as fecha, coalesce((e->>'on') in ('1', 'true'), false) as abierto,
         _as_num(e->>'a') as inicio_min, _as_num(e->>'b') as fin_min
    from public.centro_docs d, jsonb_array_elements(public._as_arr(d.data->'hext')) e
   where d.kind = 'cat' and public._as_alive(e);

create or replace view public.v_as_cobros with (security_invoker = true) as
  select d.slug, e->>'id' as id, e->>'date' as fecha, e->>'kind' as tipo, e->>'concept' as concepto, e->>'cname' as clienta,
         _as_num(e->>'gross') as importe_bruto, _as_num(e->>'total') as total, _as_num(e->>'paid') as pagado,
         e->>'status' as estado, coalesce((e->>'void') in ('1', 'true'), false) as anulado, e->'parts' as pagos
    from public.centro_docs d, jsonb_array_elements(public._as_arr(d.data->'pays')) e
   where d.kind = 'caj' and public._as_alive(e);

revoke all on public.v_as_citas, public.v_as_bloqueos, public.v_as_horario_extra, public.v_as_cobros from anon;

-- ---------------------------------------------------------------- 9. Permisos de las funciones
revoke all on function public._as_new_token(text), public._as_sess(text, text), public._as_auth(text, text), public._as_admin(text),
                       public._as_account(public.centros), public._as_json(jsonb, jsonb),
                       public._as_archivar_citas(text, jsonb), public._as_archivar_citas_trg()
  from public, anon, authenticated;
grant execute on function public._as_arr(jsonb), public._as_num(text), public._as_alive(jsonb), public._as_jwt_master() to anon, authenticated;

do $$
declare f text;
begin
  foreach f in array array[
    'as_register(text, boolean, jsonb)', 'as_user_salt(text)', 'as_login(text, text)', 'as_logout(text, text)',
    'as_change_password(text, text, text, text)', 'as_update_account(text, text, text, text)',
    'as_change_plan(text, text, text, text)', 'as_me(text, text)', 'as_account_status(text, text)', 'as_promo_uses(text[])',
    'as_doc_pull(text, text, jsonb)', 'as_doc_push(text, text, text, jsonb, bigint)', 'as_load(text, text)',
    'as_save(text, text, text, jsonb)', 'as_citas_archivo(text, text, date, date)',
    'as_msg_list(text, text)', 'as_msg_send(text, text, text)',
    'as_admin_list(text)', 'as_admin_set_status(text, text, text)', 'as_admin_set_free(text, text, boolean)',
    'as_admin_reset_password(text, text, text, text)', 'as_admin_impersonate(text, text)', 'as_admin_msgs(text, text)',
    'as_admin_msg_send(text, text, text)', 'as_admin_avisos(text)',
    'as_admin_aviso_save(text, bigint, text, text, text, boolean, timestamptz)', 'as_admin_aviso_delete(text, bigint)',
    'as_admin_free_emails(text)', 'as_admin_free_email_set(text, text, text, boolean)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
