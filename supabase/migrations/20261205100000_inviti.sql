-- =============================================================================
-- Link d'invito per i giocatori.
--
-- L'admin crea un link (Gestione → Link d'invito) e lo manda a chi gioca con lui.
-- Chi lo apre entra con un accesso anonimo di Supabase Auth, scrive il proprio nome
-- e ottiene il ruolo "lettore": nessuna email, nessuna password.
-- Il link si può limitare (scadenza, numero di usi) e revocare; l'admin può anche
-- togliere l'accesso a chi è entrato con un certo link.
--
-- Richiede gli accessi anonimi attivi nel progetto Supabase
-- (Authentication → Sign In / Providers → Allow anonymous sign-ins).
-- Un accesso anonimo senza invito non vede nulla: il profilo resta senza ruolo.
--
-- Il token in chiaro si vede solo alla creazione: nel database c'è solo l'hash.
-- =============================================================================

create table public.inviti (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null,                        -- es. «Tavolo del venerdì»
  prefisso    text not null,                        -- primi caratteri del token, per riconoscerlo
  hash        text not null unique,                 -- sha256 del token
  creato_il   timestamptz not null default now(),
  creato_da   uuid references auth.users(id) on delete set null,
  scade_il    timestamptz,                          -- null = non scade
  max_usi     int check (max_usi is null or max_usi > 0),  -- null = illimitati
  usi         int not null default 0,
  ultimo_uso  timestamptz,
  revocato_il timestamptz
);
comment on table public.inviti is 'Link d''invito: chi li apre entra come lettore con un accesso anonimo';

alter table public.profili
  add column if not exists anonimo   boolean not null default false,
  add column if not exists invito_id uuid references public.inviti(id) on delete set null;
comment on column public.profili.anonimo is 'true = entrato con un link d''invito, senza email';

alter table public.inviti enable row level security;
revoke all on public.inviti from anon;
create policy "admin" on public.inviti for all to authenticated using (public.glossario_admin()) with check (public.glossario_admin());

-- Nuovo utente: segna gli accessi anonimi (auth.users.is_anonymous)
create or replace function public.nuovo_utente()
returns trigger language plpgsql security definer
set search_path = public
as $$
declare anonimo boolean := coalesce((to_jsonb(new)->>'is_anonymous')::boolean, false);
begin
  insert into public.profili (user_id, email, nome, anonimo)
  values (new.id, new.email, coalesce(nullif(trim(new.raw_user_meta_data->>'nome'), ''), split_part(new.email, '@', 1)), anonimo)
  on conflict (user_id) do nothing;
  return new;
end $$;

-- Un utente anonimo che collega la sua email diventa un account normale
create or replace function public.utente_aggiornato()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.email is distinct from old.email or (to_jsonb(new)->>'is_anonymous') is distinct from (to_jsonb(old)->>'is_anonymous') then
    update public.profili
       set email = new.email,
           anonimo = coalesce((to_jsonb(new)->>'is_anonymous')::boolean, false)
     where user_id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists utente_aggiornato on auth.users;
create trigger utente_aggiornato
after update on auth.users
for each row execute function public.utente_aggiornato();

-- Stato di un invito, senza rivelare altro: lo usa la pagina del link prima di entrare
create or replace function public.glossario_info_invito(token text)
returns jsonb
language plpgsql stable security definer
set search_path = public, extensions
as $$
declare i public.inviti;
begin
  select * into i from public.inviti where hash = encode(extensions.digest(coalesce(token, ''), 'sha256'), 'hex');
  if not found then return jsonb_build_object('valido', false, 'motivo', 'Questo link non esiste.'); end if;
  if i.revocato_il is not null then return jsonb_build_object('valido', false, 'motivo', 'Questo link è stato revocato.'); end if;
  if i.scade_il is not null and i.scade_il < now() then return jsonb_build_object('valido', false, 'motivo', 'Questo link è scaduto.'); end if;
  if i.max_usi is not null and i.usi >= i.max_usi then return jsonb_build_object('valido', false, 'motivo', 'Questo link è già stato usato da tutti quelli previsti.'); end if;
  return jsonb_build_object('valido', true, 'nome', i.nome);
end $$;

-- Usa un invito: l'utente collegato (di solito appena entrato in modo anonimo) diventa lettore
create or replace function public.glossario_usa_invito(token text, nome text default null)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare i public.inviti; p public.profili; info jsonb;
begin
  if auth.uid() is null then raise exception 'Serve un accesso per usare l''invito' using errcode = '42501'; end if;
  info := public.glossario_info_invito(token);
  if not (info->>'valido')::boolean then raise exception '%', info->>'motivo' using errcode = '42501'; end if;
  select * into i from public.inviti where hash = encode(extensions.digest(token, 'sha256'), 'hex') for update;

  insert into public.profili (user_id) values (auth.uid()) on conflict (user_id) do nothing;
  select * into p from public.profili where user_id = auth.uid() for update;
  if p.ruolo is null then
    update public.profili
       set ruolo = 'lettore', invito_id = i.id,
           nome = coalesce(nullif(trim(glossario_usa_invito.nome), ''), p.nome)
     where user_id = auth.uid();
    update public.inviti set usi = usi + 1, ultimo_uso = now() where id = i.id;
  elsif nullif(trim(glossario_usa_invito.nome), '') is not null and p.anonimo then
    update public.profili set nome = trim(glossario_usa_invito.nome) where user_id = auth.uid();
  end if;
  return jsonb_build_object('ruolo', coalesce(p.ruolo, 'lettore'));
end $$;

-- Crea un invito. Il link in chiaro si vede solo ora.
create or replace function public.glossario_crea_invito(nome text, scade_il timestamptz default null, max_usi int default null)
returns text
language plpgsql security definer
set search_path = public, extensions
as $$
declare token text := 'inv_' || encode(extensions.gen_random_bytes(18), 'hex');
begin
  if not public.glossario_admin() then raise exception 'Solo un admin può creare inviti' using errcode = '42501'; end if;
  insert into public.inviti (nome, prefisso, hash, creato_da, scade_il, max_usi)
  values (coalesce(nullif(trim(nome), ''), 'Invito'), left(token, 10), encode(extensions.digest(token, 'sha256'), 'hex'), auth.uid(),
          glossario_crea_invito.scade_il, glossario_crea_invito.max_usi);
  return token;
end $$;

-- Toglie l'accesso a chi è entrato con un invito (i profili restano, senza ruolo)
create or replace function public.glossario_revoca_invitati(invito uuid)
returns int
language plpgsql security definer
set search_path = public
as $$
declare n int;
begin
  if not public.glossario_admin() then raise exception 'Solo un admin può togliere accessi' using errcode = '42501'; end if;
  update public.profili set ruolo = null where invito_id = invito and ruolo = 'lettore';
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.glossario_info_invito(text), public.glossario_usa_invito(text, text),
  public.glossario_crea_invito(text, timestamptz, int), public.glossario_revoca_invitati(uuid) from public;
grant execute on function public.glossario_info_invito(text) to anon, authenticated;
grant execute on function public.glossario_usa_invito(text, text), public.glossario_crea_invito(text, timestamptz, int),
  public.glossario_revoca_invitati(uuid) to authenticated;
