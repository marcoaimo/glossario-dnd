-- =============================================================================
-- Glossario D&D in italiano — schema
--
-- Il database è la fonte della verità. Tre modi di leggerlo:
--   * admin      utente Supabase con profili.ruolo = 'admin': legge e modifica tutto
--   * lettore    utente Supabase con profili.ruolo = 'lettore': sola lettura (giocatori)
--   * strumento  nessun login, una chiave di sola lettura passata alle funzioni glossario_*
--                (pensata per Kindle e altri strumenti dove il login è scomodo)
-- Gli utenti anonimi senza chiave non vedono nulla.
-- =============================================================================

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- unaccent() non è IMMUTABLE: serve un involucro per indici e confronti
create or replace function public.senza_accenti(t text)
returns text language sql immutable parallel safe strict
set search_path = extensions, public
as $$ select lower(extensions.unaccent('extensions.unaccent'::regdictionary, t)) $$;

-- -----------------------------------------------------------------------------
-- Tabelle
-- -----------------------------------------------------------------------------

create table public.tipi (
  id        text primary key check (id ~ '^[a-z][a-z0-9-]*$'),
  nome      text not null,                 -- singolare: "Incantesimo"
  plurale   text not null,                 -- per i filtri: "Incantesimi"
  ordine    int  not null default 100
);
comment on table public.tipi is 'Tipi di voce (condizione, incantesimo, mostro, sezione…). Modificabile dall''admin.';

create table public.fonti (
  id           text primary key check (id ~ '^[a-z0-9][a-z0-9-]*$'),
  titolo       text not null,              -- titolo originale
  titolo_it    text,
  tipo         text not null default 'rulebook' check (tipo in ('rulebook','supplement','adventure','srd','homebrew','note')),
  ruleset      text not null default '2024' check (ruleset in ('2014','2024')),
  url          text,
  livello      text,                       -- solo avventure
  estratta_il  date,
  note         text,
  ordine       int not null default 100,
  creata_il    timestamptz not null default now()
);
comment on table public.fonti is 'Manuali, avventure e altre fonti. Id corto minuscolo, usato come prefisso degli id delle voci.';

create table public.voci (
  id            text primary key check (id ~ '^[a-z0-9][a-z0-9-]*\.[a-z0-9][a-z0-9.-]*$'),
  fonte_id      text not null references public.fonti(id) on update cascade on delete restrict,
  tipo          text not null references public.tipi(id) on update cascade on delete restrict,
  titolo        text not null,             -- italiano
  titolo_en     text,
  alias         text[] not null default '{}',
  tag           text[] not null default '{}',
  testo         text not null default '',  -- Markdown italiano
  testo_en      text,                      -- Markdown originale
  stato         text not null default 'tradotta' check (stato in ('estratta','tradotta','rivista')),
  padre_id      text references public.voci(id) on update cascade on delete set null deferrable initially deferred,
  ordine        int,                       -- ordine di lettura delle sezioni
  pagina        text,
  origine       text,                      -- URL di provenienza
  dati          jsonb not null default '{}'::jsonb,  -- campi strutturati (incantesimi, mostri, oggetti…)
  ricerca       tsvector,                  -- mantenuto dal trigger
  creata_il     timestamptz not null default now(),
  aggiornata_il timestamptz not null default now(),
  aggiornata_da uuid
);
comment on column public.voci.stato is 'estratta = solo testo EN; tradotta = IT automatico; rivista = IT controllato (la pipeline non la sovrascrive)';
comment on column public.voci.dati is 'Incantesimi: livello, scuola, tempo, gittata, componenti, durata, concentrazione, rituale, classi[]. Mostri: stats. Libero per gli altri tipi.';

create index voci_ricerca_idx on public.voci using gin (ricerca);
create index voci_titolo_trgm_idx on public.voci using gin (public.senza_accenti(titolo) extensions.gin_trgm_ops);
create index voci_fonte_idx on public.voci (fonte_id, ordine);
create index voci_tipo_idx on public.voci (tipo);
create index voci_tag_idx on public.voci using gin (tag);
create index voci_alias_idx on public.voci using gin (alias);
create index voci_padre_idx on public.voci (padre_id);

create table public.voci_revisioni (
  id            bigint generated always as identity primary key,
  voce_id       text not null,
  operazione    text not null check (operazione in ('modifica','eliminazione')),
  prima         jsonb not null,
  modificata_il timestamptz not null default now(),
  modificata_da uuid
);
create index voci_revisioni_voce_idx on public.voci_revisioni (voce_id, modificata_il desc);
comment on table public.voci_revisioni is 'Versione precedente di ogni voce modificata o eliminata.';

create table public.termini (
  id          bigint generated always as identity primary key,
  en          text not null,
  it          text not null,
  categoria   text,                        -- condizione, abilità, incantesimo, mostro, luogo…
  ruleset     text check (ruleset in ('2014','2024')),
  verificato  boolean not null default false,  -- false = proposta da controllare sul manuale italiano
  mantieni    boolean not null default false,  -- nome proprio da lasciare in inglese
  note        text,
  unique (en, ruleset)
);
comment on table public.termini is 'Terminologia fissa EN → IT usata dalla traduzione automatica.';
create unique index termini_en_senza_ruleset on public.termini (en) where ruleset is null;

create table public.profili (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  nome       text,
  ruolo      text check (ruolo in ('admin','lettore')),  -- null = in attesa di approvazione
  creato_il  timestamptz not null default now()
);
comment on column public.profili.ruolo is 'null = nessun accesso finché un admin non assegna un ruolo';

create table public.chiavi_strumenti (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null,
  prefisso    text not null,               -- primi caratteri, per riconoscerla
  hash        text not null unique,        -- sha256 della chiave: la chiave in chiaro non viene salvata
  creata_il   timestamptz not null default now(),
  revocata_il timestamptz,
  ultimo_uso  timestamptz
);

-- -----------------------------------------------------------------------------
-- Trigger
-- -----------------------------------------------------------------------------

create or replace function public.voci_prima_di_salvare()
returns trigger language plpgsql
set search_path = public, extensions
as $$
begin
  new.ricerca :=
       setweight(to_tsvector('italian', public.senza_accenti(coalesce(new.titolo, ''))), 'A')
    || setweight(to_tsvector('simple',  public.senza_accenti(coalesce(new.titolo_en, '') || ' ' || array_to_string(new.alias, ' '))), 'A')
    || setweight(to_tsvector('simple',  public.senza_accenti(array_to_string(new.tag, ' '))), 'B')
    || setweight(to_tsvector('italian', public.senza_accenti(coalesce(new.testo, ''))), 'C')
    || setweight(to_tsvector('english', coalesce(new.testo_en, '')), 'D');
  if tg_op = 'UPDATE' then
    new.aggiornata_il := now();
    new.creata_il := old.creata_il;
  end if;
  new.aggiornata_da := coalesce(auth.uid(), new.aggiornata_da);
  return new;
end $$;

create trigger voci_prima_di_salvare
before insert or update on public.voci
for each row execute function public.voci_prima_di_salvare();

create or replace function public.voci_revisione()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and (to_jsonb(old) - 'ricerca' - 'aggiornata_il' - 'aggiornata_da') = (to_jsonb(new) - 'ricerca' - 'aggiornata_il' - 'aggiornata_da') then
    return new;
  end if;
  insert into public.voci_revisioni (voce_id, operazione, prima, modificata_da)
  values (old.id, case tg_op when 'DELETE' then 'eliminazione' else 'modifica' end, to_jsonb(old) - 'ricerca', auth.uid());
  return coalesce(new, old);
end $$;

create trigger voci_revisione
after update or delete on public.voci
for each row execute function public.voci_revisione();

-- Nuovo utente di Supabase Auth → profilo senza ruolo (nessun accesso finché l'admin non lo approva)
create or replace function public.nuovo_utente()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profili (user_id, email, nome)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)))
  on conflict (user_id) do nothing;
  return new;
end $$;

create trigger nuovo_utente
after insert on auth.users
for each row execute function public.nuovo_utente();

-- -----------------------------------------------------------------------------
-- Accesso
-- -----------------------------------------------------------------------------

create or replace function public.glossario_ruolo()
returns text language sql stable security definer
set search_path = public
as $$ select ruolo from public.profili where user_id = auth.uid() $$;

create or replace function public.glossario_admin()
returns boolean language sql stable security definer
set search_path = public
as $$ select coalesce(public.glossario_ruolo() = 'admin', false) $$;

create or replace function public.glossario_lettore()
returns boolean language sql stable security definer
set search_path = public
as $$ select public.glossario_ruolo() is not null $$;

-- Service key (pipeline) o connessione diretta al database (migrazioni, psql)
create or replace function public.glossario_servizio()
returns boolean language sql stable
as $$
  select coalesce(auth.role(), '') = 'service_role'
      or (session_user not in ('authenticator', 'anon', 'authenticated')
          and coalesce(current_setting('request.jwt.claims', true), '') in ('', '{}'))
$$;

-- Lancia un errore se né l'utente né la chiave danno accesso in lettura
create or replace function public.glossario_verifica(chiave text)
returns void language plpgsql security definer
set search_path = public, extensions
as $$
declare k public.chiavi_strumenti;
begin
  if public.glossario_lettore() or public.glossario_servizio() then return; end if;
  if chiave is not null and length(chiave) > 10 then
    select * into k from public.chiavi_strumenti
     where hash = encode(extensions.digest(chiave, 'sha256'), 'hex') and revocata_il is null;
    if found then
      if k.ultimo_uso is null or k.ultimo_uso < now() - interval '1 hour' then
        update public.chiavi_strumenti set ultimo_uso = now() where id = k.id;
      end if;
      return;
    end if;
  end if;
  raise exception 'Accesso negato al glossario: accedi o usa una chiave valida' using errcode = '42501';
end $$;

-- -----------------------------------------------------------------------------
-- Row Level Security: le tabelle sono leggibili solo da utenti con ruolo,
-- modificabili solo dagli admin. Gli strumenti passano dalle funzioni glossario_*.
-- -----------------------------------------------------------------------------

alter table public.tipi             enable row level security;
alter table public.fonti            enable row level security;
alter table public.voci             enable row level security;
alter table public.voci_revisioni   enable row level security;
alter table public.termini          enable row level security;
alter table public.profili          enable row level security;
alter table public.chiavi_strumenti enable row level security;

revoke all on public.tipi, public.fonti, public.voci, public.voci_revisioni, public.termini, public.profili, public.chiavi_strumenti from anon;

create policy "lettura" on public.tipi    for select to authenticated using (public.glossario_lettore());
create policy "admin"   on public.tipi    for all    to authenticated using (public.glossario_admin()) with check (public.glossario_admin());
create policy "lettura" on public.fonti   for select to authenticated using (public.glossario_lettore());
create policy "admin"   on public.fonti   for all    to authenticated using (public.glossario_admin()) with check (public.glossario_admin());
create policy "lettura" on public.voci    for select to authenticated using (public.glossario_lettore());
create policy "admin"   on public.voci    for all    to authenticated using (public.glossario_admin()) with check (public.glossario_admin());
create policy "lettura" on public.termini for select to authenticated using (public.glossario_lettore());
create policy "admin"   on public.termini for all    to authenticated using (public.glossario_admin()) with check (public.glossario_admin());
create policy "admin"   on public.voci_revisioni   for select to authenticated using (public.glossario_admin());
create policy "admin"   on public.chiavi_strumenti for all    to authenticated using (public.glossario_admin()) with check (public.glossario_admin());
create policy "proprio o admin" on public.profili for select to authenticated using (user_id = auth.uid() or public.glossario_admin());
create policy "admin"           on public.profili for update to authenticated using (public.glossario_admin()) with check (public.glossario_admin());
create policy "admin elimina"   on public.profili for delete to authenticated using (public.glossario_admin());

-- -----------------------------------------------------------------------------
-- API di lettura (utenti con ruolo oppure chiave strumento)
-- Chiamata REST: POST /rest/v1/rpc/glossario_cerca  {"q":"prono","chiave":"gls_…"}
-- -----------------------------------------------------------------------------

-- "palla fuo" → 'pall':* & 'fuo':*  (prefissi, stemming italiano, senza accenti)
create or replace function public.glossario_tsquery(q text)
returns tsquery language sql immutable
set search_path = public, extensions
as $$
  select case when count(*) = 0 then null
         else to_tsquery('italian', string_agg(quote_literal(p) || ':*', ' & ')) end
  from regexp_split_to_table(public.senza_accenti(coalesce(q, '')), '[^a-z0-9]+') as p
  where p <> ''
$$;

create or replace function public.glossario_cerca(
  q        text  default '',
  filtri   jsonb default '{}'::jsonb,
  limite   int   default 30,
  scarto   int   default 0,
  chiave   text  default null
)
returns table (
  id text, titolo text, titolo_en text, tipo text, fonte_id text, stato text,
  padre_id text, ordine int, dati jsonb, estratto text, punteggio real, totale bigint
)
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  tq   tsquery := public.glossario_tsquery(q);
  qn   text    := trim(public.senza_accenti(coalesce(q, '')));
  ord  text    := coalesce(filtri->>'ordine', case when qn = '' then 'alfabetico' else 'rilevanza' end);
begin
  perform public.glossario_verifica(chiave);
  limite := least(greatest(coalesce(limite, 30), 1), 200);
  return query
  with candidati as (
    select v.*,
      (case
         when public.senza_accenti(v.titolo) = qn then 100
         when public.senza_accenti(coalesce(v.titolo_en, '')) = qn then 90
         when exists (select 1 from unnest(v.alias) a where public.senza_accenti(a) = qn) then 85
         when public.senza_accenti(v.titolo) like qn || '%' then 60
         when public.senza_accenti(v.titolo) like '%' || qn || '%' then 40
         else 0 end
       + case when tq is not null then ts_rank_cd(v.ricerca, tq) * 20 else 0 end
       + case when qn <> '' then extensions.similarity(public.senza_accenti(v.titolo), qn) * 10 else 0 end
      )::real as punti
    from public.voci v
    where (qn = '' or (tq is not null and v.ricerca @@ tq)
           or extensions.similarity(public.senza_accenti(v.titolo), qn) > 0.45
           or exists (select 1 from unnest(v.alias) a where public.senza_accenti(a) = qn))
      and (filtri->>'tipo'   is null or v.tipo     = filtri->>'tipo')
      and (filtri->>'fonte'  is null or v.fonte_id = filtri->>'fonte')
      and (filtri->>'stato'  is null or v.stato    = filtri->>'stato')
      and (filtri->>'padre'  is null or v.padre_id = filtri->>'padre')
      and (filtri->>'tag'    is null or v.tag @> array[filtri->>'tag'])
      and (filtri->>'livello' is null or v.dati->>'livello' = filtri->>'livello')
      and (filtri->>'scuola' is null or v.dati->>'scuola' = filtri->>'scuola')
      and (filtri->>'classe' is null or v.dati->'classi' ? (filtri->>'classe'))
      and (coalesce((filtri->>'concentrazione')::boolean, false) = false or (v.dati->>'concentrazione')::boolean)
      and (coalesce((filtri->>'rituale')::boolean, false) = false or (v.dati->>'rituale')::boolean)
      and (coalesce((filtri->>'solo_titolo')::boolean, false) = false or qn = ''
           or public.senza_accenti(v.titolo) like '%' || qn || '%'
           or exists (select 1 from unnest(v.alias) a where public.senza_accenti(a) like '%' || qn || '%'))
  )
  select c.id, c.titolo, c.titolo_en, c.tipo, c.fonte_id, c.stato, c.padre_id, c.ordine, c.dati,
         case when tq is not null and c.ricerca @@ tq
              then ts_headline('italian', c.testo, tq, 'MaxFragments=1,MaxWords=28,MinWords=10,StartSel=**,StopSel=**')
              else left(c.testo, 220) end,
         c.punti,
         count(*) over ()
  from candidati c
  order by
    case when ord = 'rilevanza' then c.punti end desc nulls last,
    case when ord = 'lettura' then c.ordine end nulls last,
    public.senza_accenti(c.titolo), c.id
  limit limite offset greatest(coalesce(scarto, 0), 0);
end $$;

-- Voce completa, con i collegamenti [[…]] già risolti e le voci che la citano
create or replace function public.glossario_voce(voce_id text, chiave text default null)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare v public.voci; r jsonb;
begin
  perform public.glossario_verifica(chiave);
  select * into v from public.voci where id = voce_id;
  if not found then return null; end if;
  select to_jsonb(v) - 'ricerca'
    || jsonb_build_object(
      'fonte', (select to_jsonb(f) from public.fonti f where f.id = v.fonte_id),
      'tipo_nome', (select t.nome from public.tipi t where t.id = v.tipo),
      'padre', (select jsonb_build_object('id', p.id, 'titolo', p.titolo) from public.voci p where p.id = v.padre_id),
      'figli', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'titolo', c.titolo, 'tipo', c.tipo) order by c.ordine nulls last, c.titolo)
                         from public.voci c where c.padre_id = v.id), '[]'::jsonb),
      'collegamenti', coalesce((
         select jsonb_object_agg(l.bersaglio, jsonb_build_object('id', x.id, 'titolo', x.titolo, 'tipo', x.tipo))
         from (select distinct (regexp_matches(coalesce(v.testo, '') || ' ' || coalesce(v.testo_en, ''), '\[\[([^\]|]+)', 'g'))[1] as bersaglio) l
         cross join lateral public.glossario_risolvi_uno(l.bersaglio) x), '{}'::jsonb),
      'citata_da', coalesce((
         select jsonb_agg(jsonb_build_object('id', c.id, 'titolo', c.titolo, 'tipo', c.tipo) order by c.titolo)
         from public.voci c
         where c.id <> v.id and (position('[[' || v.id || ']]' in c.testo) > 0 or position('[[' || v.id || '|' in c.testo) > 0)), '[]'::jsonb)
    ) into r;
  return r;
end $$;

-- Risolve un riferimento: id esatto, poi titolo italiano, titolo inglese, alias
create or replace function public.glossario_risolvi_uno(rif text)
returns table (id text, titolo text, tipo text)
language sql stable security definer
set search_path = public, extensions
as $$
  select v.id, v.titolo, v.tipo
  from public.voci v
  where v.id = rif
     or public.senza_accenti(v.titolo) = public.senza_accenti(rif)
     or public.senza_accenti(coalesce(v.titolo_en, '')) = public.senza_accenti(rif)
     or exists (select 1 from unnest(v.alias) a where public.senza_accenti(a) = public.senza_accenti(rif))
  order by (v.id = rif) desc,
           (public.senza_accenti(v.titolo) = public.senza_accenti(rif)) desc,
           (v.tipo in ('condizione','regola','azione')) desc,
           v.id
  limit 1
$$;
revoke execute on function public.glossario_risolvi_uno(text) from anon, authenticated, public;

-- Trova più nomi in una volta (es. le condizioni della scheda): {"Prono": {...}, ...}
create or replace function public.glossario_trova(nomi text[], chiave text default null)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  perform public.glossario_verifica(chiave);
  return coalesce((
    select jsonb_object_agg(n, jsonb_build_object('id', x.id, 'titolo', x.titolo, 'tipo', x.tipo))
    from unnest(nomi) n cross join lateral public.glossario_risolvi_uno(n) x), '{}'::jsonb);
end $$;

-- Valori per i filtri: tipi, fonti, tag con conteggi
create or replace function public.glossario_facette(chiave text default null)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
begin
  perform public.glossario_verifica(chiave);
  return jsonb_build_object(
    'tipi',  coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome, 'plurale', t.plurale, 'voci', (select count(*) from public.voci v where v.tipo = t.id)) order by t.ordine, t.plurale) from public.tipi t), '[]'::jsonb),
    'fonti', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'titolo', f.titolo, 'titolo_it', f.titolo_it, 'tipo', f.tipo, 'ruleset', f.ruleset, 'voci', (select count(*) from public.voci v where v.fonte_id = f.id)) order by f.ordine, f.titolo) from public.fonti f), '[]'::jsonb),
    'tag',   coalesce((select jsonb_agg(jsonb_build_object('tag', t, 'voci', n) order by t) from (select unnest(tag) t, count(*) n from public.voci group by 1) x), '[]'::jsonb),
    'totale', (select count(*) from public.voci)
  );
end $$;

-- Lessico EN → IT (per gli strumenti e per la traduzione)
create or replace function public.glossario_lessico(ruleset_ text default null, chiave text default null)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
begin
  perform public.glossario_verifica(chiave);
  return coalesce((select jsonb_object_agg(t.en, t.it) from (
    select distinct on (en) en, it from public.termini
    where ruleset_ is null or ruleset is null or ruleset = ruleset_
    order by en, (ruleset is not null) desc) t), '{}'::jsonb);
end $$;

-- -----------------------------------------------------------------------------
-- API di scrittura (solo admin; la pipeline usa la service key e passa di qui)
-- -----------------------------------------------------------------------------

-- Inserisce o aggiorna voci in blocco. Le voci 'rivista' non vengono sovrascritte se non richiesto.
create or replace function public.glossario_importa(voci jsonb, sovrascrivi_riviste boolean default false)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare e jsonb; nuove int := 0; aggiornate int := 0; saltate int := 0; esiste public.voci;
begin
  if not (public.glossario_admin() or public.glossario_servizio()) then
    raise exception 'Solo un admin può importare' using errcode = '42501';
  end if;
  for e in select * from jsonb_array_elements(voci) loop
    select * into esiste from public.voci where id = e->>'id';
    if found and esiste.stato = 'rivista' and not sovrascrivi_riviste then
      saltate := saltate + 1; continue;
    end if;
    insert into public.voci (id, fonte_id, tipo, titolo, titolo_en, alias, tag, testo, testo_en, stato, padre_id, ordine, pagina, origine, dati)
    values (e->>'id', e->>'fonte_id', e->>'tipo', e->>'titolo', e->>'titolo_en',
            coalesce(array(select jsonb_array_elements_text(e->'alias')), '{}'),
            coalesce(array(select jsonb_array_elements_text(e->'tag')), '{}'),
            coalesce(e->>'testo', ''), e->>'testo_en', coalesce(e->>'stato', 'tradotta'),
            e->>'padre_id', (e->>'ordine')::int, e->>'pagina', e->>'origine', coalesce(e->'dati', '{}'::jsonb))
    on conflict (id) do update set
      fonte_id = excluded.fonte_id, tipo = excluded.tipo, titolo = excluded.titolo, titolo_en = excluded.titolo_en,
      alias = excluded.alias, tag = excluded.tag, testo = excluded.testo, testo_en = excluded.testo_en,
      stato = excluded.stato, padre_id = excluded.padre_id, ordine = excluded.ordine, pagina = excluded.pagina,
      origine = excluded.origine, dati = excluded.dati;
    if found and esiste.id is not null then aggiornate := aggiornate + 1; else nuove := nuove + 1; end if;
    esiste := null;
  end loop;
  return jsonb_build_object('nuove', nuove, 'aggiornate', aggiornate, 'saltate', saltate);
end $$;

-- Crea una chiave per uno strumento. La chiave in chiaro si vede solo ora.
create or replace function public.glossario_crea_chiave(nome text)
returns text
language plpgsql security definer
set search_path = public, extensions
as $$
declare k text := 'gls_' || encode(extensions.gen_random_bytes(24), 'hex');
begin
  if not public.glossario_admin() then raise exception 'Solo un admin può creare chiavi' using errcode = '42501'; end if;
  insert into public.chiavi_strumenti (nome, prefisso, hash)
  values (nome, left(k, 10), encode(extensions.digest(k, 'sha256'), 'hex'));
  return k;
end $$;

-- Ripristina una voce a una revisione precedente
create or replace function public.glossario_ripristina(revisione_id bigint)
returns text
language plpgsql security definer
set search_path = public
as $$
declare r public.voci_revisioni;
begin
  if not public.glossario_admin() then raise exception 'Solo un admin può ripristinare' using errcode = '42501'; end if;
  select * into r from public.voci_revisioni where id = revisione_id;
  if not found then raise exception 'Revisione inesistente'; end if;
  perform public.glossario_importa(jsonb_build_array(r.prima), true);
  return r.voce_id;
end $$;

-- Permessi sulle funzioni: le API di lettura sono chiamabili anche da anon (servono la chiave)
revoke execute on all functions in schema public from public;
grant execute on function public.senza_accenti(text), public.glossario_tsquery(text) to anon, authenticated, service_role;
grant execute on function public.glossario_cerca(text, jsonb, int, int, text), public.glossario_voce(text, text),
  public.glossario_trova(text[], text), public.glossario_facette(text), public.glossario_lessico(text, text)
  to anon, authenticated, service_role;
grant execute on function public.glossario_ruolo(), public.glossario_admin(), public.glossario_lettore()
  to authenticated, service_role;
grant execute on function public.glossario_importa(jsonb, boolean), public.glossario_crea_chiave(text),
  public.glossario_ripristina(bigint) to authenticated, service_role;
revoke execute on function public.glossario_importa(jsonb, boolean), public.glossario_crea_chiave(text),
  public.glossario_ripristina(bigint), public.glossario_servizio() from anon;

-- -----------------------------------------------------------------------------
-- Tipi iniziali
-- -----------------------------------------------------------------------------
insert into public.tipi (id, nome, plurale, ordine) values
  ('condizione',        'Condizione',          'Condizioni',               10),
  ('regola',            'Regola',              'Regole',                   20),
  ('azione',            'Azione',              'Azioni',                   30),
  ('incantesimo',       'Incantesimo',         'Incantesimi',              40),
  ('mostro',            'Mostro',              'Mostri',                   50),
  ('oggetto',           'Oggetto',             'Oggetti ed equipaggiamento', 60),
  ('oggetto-magico',    'Oggetto magico',      'Oggetti magici',           65),
  ('classe',            'Classe',              'Classi',                   70),
  ('sottoclasse',       'Sottoclasse',         'Sottoclassi',              72),
  ('privilegio',        'Privilegio',          'Privilegi di classe',      74),
  ('specie',            'Specie',              'Specie',                   76),
  ('background',        'Background',          'Background',               78),
  ('talento',           'Talento',             'Talenti',                  80),
  ('sezione',           'Sezione',             'Sezioni di manuali e avventure', 90),
  ('tipo-danno',        'Tipo di danno',       'Tipi di danno',           110),
  ('scuola-magia',      'Scuola di magia',     'Scuole di magia',         120),
  ('caratteristica',    'Caratteristica',      'Caratteristiche',         130),
  ('abilita',           'Abilità',             'Abilità',                 135),
  ('proprieta-arma',    'Proprietà delle armi','Proprietà delle armi',    140),
  ('maestria-arma',     'Maestria delle armi', 'Maestrie delle armi',     145),
  ('termine',           'Termine',             'Altri termini',           200);
