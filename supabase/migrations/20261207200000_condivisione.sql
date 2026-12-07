-- =============================================================================
-- Condivisione per fonti e link pubblici.
--
-- Ogni link (tabella inviti) può limitare le fonti visibili: inviti.fonti è
-- l'elenco degli id delle fonti, null = tutte.
--
-- Due tipi di link:
--   * invito    chi lo apre scrive il suo nome ed entra come lettore con un accesso
--               anonimo di Supabase (come prima); vede solo le fonti del suo invito.
--   * pubblico  nessun account: l'app manda il token in ogni richiesta
--               (header x-glossario-link) e chi ha il link legge le fonti scelte.
--               Revocato o scaduto il link, la lettura si ferma subito per tutti.
--
-- Chi deve vedere cosa è deciso in un solo punto, glossario_fonti_lettura(),
-- usato dalle policy RLS (tabelle e immagini) e dalle funzioni di lettura.
-- Admin, service key, chiavi degli strumenti e lettori con email vedono tutto.
-- =============================================================================

alter table public.inviti
  add column if not exists tipo  text not null default 'invito' check (tipo in ('invito', 'pubblico')),
  add column if not exists fonti text[];
comment on column public.inviti.tipo  is 'invito = entra con un nome come lettore; pubblico = sola lettura senza account';
comment on column public.inviti.fonti is 'id delle fonti visibili con questo link; null = tutte';

-- -----------------------------------------------------------------------------
-- Chi vede cosa
-- -----------------------------------------------------------------------------

-- Link pubblico valido nell'header della richiesta (PostgREST e Storage lo espongono in request.headers)
create or replace function public.glossario_link_pubblico()
returns uuid language sql stable security definer
set search_path = public, extensions
as $$
  select i.id from public.inviti i
  where i.tipo = 'pubblico' and i.revocato_il is null and (i.scade_il is null or i.scade_il > now())
    and i.hash = encode(extensions.digest(
          nullif(current_setting('request.headers', true), '')::json->>'x-glossario-link', 'sha256'), 'hex')
$$;

-- Fonti leggibili da chi fa la richiesta: tutte, quelle del suo link, o nessuna ('{}')
create or replace function public.glossario_fonti_lettura()
returns text[] language plpgsql stable security definer
set search_path = public
as $$
declare p public.profili; scelte text[]; trovato boolean := false; tutte text[];
begin
  select coalesce(array_agg(id order by id), '{}') into tutte from public.fonti;
  if public.glossario_servizio() or current_setting('glossario.chiave', true) = 'si' then return tutte; end if;
  select * into p from public.profili where user_id = auth.uid();
  if p.ruolo = 'admin' then return tutte; end if;
  if p.ruolo = 'lettore' then
    if p.invito_id is null then return tutte; end if;
    select i.fonti into scelte from public.inviti i where i.id = p.invito_id;
    return case when scelte is null then tutte else array(select unnest(scelte) intersect select unnest(tutte)) end;
  end if;
  select true, i.fonti into trovato, scelte from public.inviti i where i.id = public.glossario_link_pubblico();
  if trovato then
    return case when scelte is null then tutte else array(select unnest(scelte) intersect select unnest(tutte)) end;
  end if;
  return '{}';
end $$;

-- Lancia un errore se la richiesta non ha accesso in lettura (utente, link pubblico o chiave)
create or replace function public.glossario_verifica(chiave text)
returns void language plpgsql security definer
set search_path = public, extensions
as $$
declare k public.chiavi_strumenti;
begin
  if public.glossario_lettore() or public.glossario_servizio() or public.glossario_link_pubblico() is not null then return; end if;
  if chiave is not null and length(chiave) > 10 then
    select * into k from public.chiavi_strumenti
     where hash = encode(extensions.digest(chiave, 'sha256'), 'hex') and revocata_il is null;
    if found then
      if k.ultimo_uso is null or k.ultimo_uso < now() - interval '1 hour' then
        update public.chiavi_strumenti set ultimo_uso = now() where id = k.id;
      end if;
      perform set_config('glossario.chiave', 'si', true);   -- solo per questa transazione
      return;
    end if;
  end if;
  raise exception 'Accesso negato al glossario: accedi o usa una chiave valida' using errcode = '42501';
end $$;

-- -----------------------------------------------------------------------------
-- RLS: tabelle e immagini leggibili solo per le fonti consentite
-- (anche dal ruolo anon, per i link pubblici)
-- -----------------------------------------------------------------------------

grant select on public.tipi, public.fonti, public.voci, public.termini to anon;

drop policy if exists "lettura" on public.tipi;
drop policy if exists "lettura" on public.fonti;
drop policy if exists "lettura" on public.voci;
drop policy if exists "lettura" on public.termini;
create policy "lettura" on public.tipi    for select to anon, authenticated using ((select cardinality(public.glossario_fonti_lettura())) > 0);
create policy "lettura" on public.termini for select to anon, authenticated using ((select cardinality(public.glossario_fonti_lettura())) > 0);
create policy "lettura" on public.fonti   for select to anon, authenticated using (id = any ((select public.glossario_fonti_lettura())::text[]));
create policy "lettura" on public.voci    for select to anon, authenticated using (fonte_id = any ((select public.glossario_fonti_lettura())::text[]));

drop policy if exists "glossario: lettura immagini" on storage.objects;
create policy "glossario: lettura immagini" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'immagini' and split_part(name, '/', 1) = any ((select public.glossario_fonti_lettura())::text[]));

-- -----------------------------------------------------------------------------
-- Funzioni di lettura: stesse di prima, filtrate sulle fonti consentite
-- -----------------------------------------------------------------------------

create or replace function public.glossario_cerca(q text default '', filtri jsonb default '{}', limite int default 30, scarto int default 0, chiave text default null)
returns table(id text, titolo text, titolo_en text, tipo text, fonte_id text, stato text, padre_id text, ordine int, dati jsonb, estratto text, punteggio real, totale bigint, ruleset text)
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  tq   tsquery := public.glossario_tsquery(q);
  qn   text    := trim(public.senza_accenti(coalesce(q, '')));
  ord  text    := coalesce(filtri->>'ordine', case when qn = '' then 'alfabetico' else 'rilevanza' end);
  vis  text[];
begin
  perform public.glossario_verifica(chiave);
  vis := public.glossario_fonti_lettura();
  limite := least(greatest(coalesce(limite, 30), 1), 200);
  return query
  with candidati as (
    select v.*, f.ruleset as edizione, f.ordine as fonte_ordine,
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
    join public.fonti f on f.id = v.fonte_id
    where v.fonte_id = any(vis)
      and (qn = '' or (tq is not null and v.ricerca @@ tq)
           or extensions.similarity(public.senza_accenti(v.titolo), qn) > 0.45
           or exists (select 1 from unnest(v.alias) a where public.senza_accenti(a) = qn))
      and (filtri->>'tipo'   is null or v.tipo     = filtri->>'tipo')
      and (filtri->>'fonte'  is null or v.fonte_id = filtri->>'fonte')
      and (filtri->>'ruleset' is null or f.ruleset = filtri->>'ruleset')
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
         count(*) over (),
         c.edizione
  from candidati c
  order by
    case when ord = 'rilevanza' then c.punti end desc nulls last,
    case when ord = 'lettura' then c.fonte_ordine end,
    case when ord = 'lettura' then c.fonte_id end,
    case when ord = 'lettura' then public.glossario_percorso(c.id) end,
    public.senza_accenti(c.titolo), c.id
  limit limite offset greatest(coalesce(scarto, 0), 0);
end $$;

create or replace function public.glossario_facette(chiave text default null)
returns jsonb language plpgsql security definer
set search_path = public
as $$
declare vis text[];
begin
  perform public.glossario_verifica(chiave);
  vis := public.glossario_fonti_lettura();
  return jsonb_build_object(
    'tipi',  coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome, 'plurale', t.plurale,
                         'voci', (select count(*) from public.voci v where v.tipo = t.id and v.fonte_id = any(vis))) order by t.ordine, t.plurale)
                       from public.tipi t), '[]'::jsonb),
    'fonti', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'titolo', f.titolo, 'titolo_it', f.titolo_it, 'tipo', f.tipo, 'ruleset', f.ruleset,
                         'voci', (select count(*) from public.voci v where v.fonte_id = f.id)) order by f.ordine, f.titolo)
                       from public.fonti f where f.id = any(vis)), '[]'::jsonb),
    'tag',   coalesce((select jsonb_agg(jsonb_build_object('tag', t, 'voci', n) order by t)
                       from (select unnest(tag) t, count(*) n from public.voci where fonte_id = any(vis) group by 1) x), '[]'::jsonb),
    'edizioni', coalesce((select jsonb_agg(jsonb_build_object('ruleset', x.ruleset, 'voci', x.n) order by x.ruleset)
                          from (select f.ruleset, count(v.id) n from public.fonti f left join public.voci v on v.fonte_id = f.id
                                where f.id = any(vis) group by 1) x), '[]'::jsonb),
    'totale', (select count(*) from public.voci where fonte_id = any(vis))
  );
end $$;

create or replace function public.glossario_indice(fonte text, chiave text default null)
returns jsonb language plpgsql security definer
set search_path = public, extensions
as $$
begin
  perform public.glossario_verifica(chiave);
  if not (fonte = any(public.glossario_fonti_lettura())) then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', v.id, 'titolo', v.titolo, 'titolo_en', v.titolo_en, 'tipo', v.tipo, 'stato', v.stato,
             'padre_id', case when l.livello = 1 then null else v.padre_id end, 'livello', l.livello, 'ordinata', l.radice_ordinata,
             'figli', (select count(*) from public.voci c where c.padre_id = v.id and c.fonte_id = v.fonte_id))
           order by l.radice_ordinata desc, l.percorso)
    from public.glossario_lettura(fonte) l join public.voci v on v.id = l.id), '[]'::jsonb);
end $$;

create or replace function public.glossario_risolvi_uno(rif text, edizione text default null)
returns table(id text, titolo text, tipo text)
language sql stable security definer
set search_path = public, extensions
as $$
  select v.id, v.titolo, v.tipo
  from public.voci v
  join public.fonti f on f.id = v.fonte_id
  where v.fonte_id = any ((select public.glossario_fonti_lettura())::text[])
    and (v.id = rif
     or public.senza_accenti(v.titolo) = public.senza_accenti(rif)
     or public.senza_accenti(coalesce(v.titolo_en, '')) = public.senza_accenti(rif)
     or exists (select 1 from unnest(v.alias) a where public.senza_accenti(a) = public.senza_accenti(rif)))
  order by (v.id = rif) desc,
           (f.ruleset = edizione) desc nulls last,
           (public.senza_accenti(v.titolo) = public.senza_accenti(rif)) desc,
           (v.tipo in ('condizione','regola','azione')) desc,
           v.id
  limit 1
$$;

create or replace function public.glossario_risolvi_url(url text, edizione text default null)
returns table(id text, titolo text, tipo text)
language sql stable security definer
set search_path = public
as $$
  with esatta as (
    select v.id, v.titolo, v.tipo
    from public.voci v
    where v.origine is not null
      and v.fonte_id = any ((select public.glossario_fonti_lettura())::text[])
      and (public.glossario_url(v.origine) = public.glossario_url(url)
           or (position('#' in url) = 0 and split_part(public.glossario_url(v.origine), '#', 1) = public.glossario_url(url)))
    order by (public.glossario_url(v.origine) = public.glossario_url(url)) desc, v.padre_id is not null, v.ordine nulls last, v.id
    limit 1
  ), per_nome as (
    -- …/monsters/17045-veteran, …/spells/2003-arcane-lock, …/magic-items/4788-wand-of-binding
    select v.id, v.titolo, v.tipo
    from (select (regexp_match(url, 'dndbeyond\.com/(monsters|spells|magic-items|equipment|feats|backgrounds|classes|species|races)/\d+-([a-z0-9-]+)')) m) p
    join public.voci v on p.m is not null and public.glossario_slug(v.titolo_en) = p.m[2]
     and v.tipo = case p.m[1] when 'monsters' then 'mostro' when 'spells' then 'incantesimo' when 'magic-items' then 'oggetto-magico'
                              when 'equipment' then 'oggetto' when 'feats' then 'talento' when 'backgrounds' then 'background'
                              when 'classes' then 'classe' else 'specie' end
    join public.fonti f on f.id = v.fonte_id
    where v.fonte_id = any ((select public.glossario_fonti_lettura())::text[])
    order by (f.ruleset = edizione) desc nulls last, v.id
    limit 1
  )
  select * from esatta
  union all
  select * from per_nome where not exists (select 1 from esatta)
$$;

create or replace function public.glossario_voce(voce_id text, chiave text default null)
returns jsonb language plpgsql security definer
set search_path = public, extensions
as $$
declare v public.voci; r jsonb; ed text; nav record; vis text[];
begin
  perform public.glossario_verifica(chiave);
  vis := public.glossario_fonti_lettura();
  select * into v from public.voci where id = voce_id and fonte_id = any(vis);
  if not found then return null; end if;
  select f.ruleset into ed from public.fonti f where f.id = v.fonte_id;
  -- sezione precedente e successiva nell'ordine di lettura dell'intera fonte (anche tra capitoli diversi)
  select x.prima, x.dopo into nav from (
    select l.id, lag(l.id) over w as prima, lead(l.id) over w as dopo
    from public.glossario_lettura(v.fonte_id) l where l.radice_ordinata window w as (order by l.percorso)) x
  where x.id = v.id;
  select to_jsonb(v) - 'ricerca'
    || jsonb_build_object(
      'fonte', (select to_jsonb(f) from public.fonti f where f.id = v.fonte_id),
      'tipo_nome', (select t.nome from public.tipi t where t.id = v.tipo),
      'padre', (select jsonb_build_object('id', p.id, 'titolo', p.titolo) from public.voci p where p.id = v.padre_id and p.fonte_id = any(vis)),
      'figli', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'titolo', c.titolo, 'tipo', c.tipo) order by c.ordine nulls last, c.titolo)
                         from public.voci c where c.padre_id = v.id and c.fonte_id = any(vis)), '[]'::jsonb),
      'collegamenti', coalesce((
         select jsonb_object_agg(l.bersaglio, jsonb_build_object('id', x.id, 'titolo', x.titolo, 'tipo', x.tipo))
         from (select distinct (regexp_matches(coalesce(v.testo, '') || ' ' || coalesce(v.testo_en, ''), '\[\[([^\]|]+)', 'g'))[1] as bersaglio) l
         cross join lateral public.glossario_risolvi_uno(l.bersaglio, ed) x), '{}'::jsonb)
        || coalesce((
         select jsonb_object_agg(l.url, jsonb_build_object('id', x.id, 'titolo', x.titolo, 'tipo', x.tipo))
         from (select distinct (regexp_matches(coalesce(v.testo, '') || ' ' || coalesce(v.testo_en, ''),
                                              '\]\((https?://(?:www\.)?dndbeyond\.com/[^)\s]+)\)', 'g'))[1] as url) l
         cross join lateral public.glossario_risolvi_url(l.url, ed) x), '{}'::jsonb),
      'percorso', coalesce((
         with recursive su as (
           select p.id, p.titolo, p.tipo, p.padre_id, p.fonte_id, 1 as passo from public.voci p where p.id = v.padre_id and p.fonte_id = any(vis)
           union all
           select p.id, p.titolo, p.tipo, p.padre_id, p.fonte_id, su.passo + 1 from public.voci p join su on p.id = su.padre_id
           where su.passo < 20 and p.fonte_id = any(vis))
         select jsonb_agg(jsonb_build_object('id', su.id, 'titolo', su.titolo, 'tipo', su.tipo) order by su.passo desc) from su), '[]'::jsonb),
      'precedente', (select jsonb_build_object('id', s.id, 'titolo', s.titolo, 'tipo', s.tipo) from public.voci s where s.id = nav.prima),
      'successiva', (select jsonb_build_object('id', s.id, 'titolo', s.titolo, 'tipo', s.tipo) from public.voci s where s.id = nav.dopo),
      'citata_da', coalesce((
         select jsonb_agg(jsonb_build_object('id', c.id, 'titolo', c.titolo, 'tipo', c.tipo) order by c.titolo)
         from public.voci c
         where c.id <> v.id and c.fonte_id = any(vis)
           and (position('[[' || v.id || ']]' in c.testo) > 0 or position('[[' || v.id || '|' in c.testo) > 0
               or (v.origine is not null and position('](' || v.origine || ')' in c.testo) > 0))), '[]'::jsonb)
    ) into r;
  return r;
end $$;

-- -----------------------------------------------------------------------------
-- Link: creazione, informazioni, uso
-- -----------------------------------------------------------------------------

drop function if exists public.glossario_crea_invito(text, timestamptz, int);
create or replace function public.glossario_crea_invito(nome text, scade_il timestamptz default null, max_usi int default null,
                                                        tipo text default 'invito', fonti text[] default null)
returns text
language plpgsql security definer
set search_path = public, extensions
as $$
declare token text;
begin
  if not public.glossario_admin() then raise exception 'Solo un admin può creare link' using errcode = '42501'; end if;
  if coalesce(tipo, 'invito') not in ('invito', 'pubblico') then raise exception 'Tipo di link non valido: %', tipo; end if;
  if fonti is not null and cardinality(fonti) = 0 then raise exception 'Scegli almeno una fonte da condividere'; end if;
  token := case when tipo = 'pubblico' then 'pub_' else 'inv_' end || encode(extensions.gen_random_bytes(18), 'hex');
  insert into public.inviti (nome, prefisso, hash, creato_da, scade_il, max_usi, tipo, fonti)
  values (coalesce(nullif(trim(nome), ''), case when tipo = 'pubblico' then 'Link pubblico' else 'Invito' end),
          left(token, 10), encode(extensions.digest(token, 'sha256'), 'hex'), auth.uid(),
          glossario_crea_invito.scade_il,
          case when tipo = 'pubblico' then null else glossario_crea_invito.max_usi end,
          coalesce(tipo, 'invito'),
          (select array_agg(distinct f) from unnest(glossario_crea_invito.fonti) f));
  return token;
end $$;

-- Stato di un link, senza rivelare altro: lo usa la pagina del link prima di entrare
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
  if i.tipo = 'invito' and i.max_usi is not null and i.usi >= i.max_usi then
    return jsonb_build_object('valido', false, 'motivo', 'Questo link è già stato usato da tutti quelli previsti.');
  end if;
  return jsonb_build_object('valido', true, 'nome', i.nome, 'tipo', i.tipo, 'scade_il', i.scade_il,
    'fonti', case when i.fonti is null then null else coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'titolo', coalesce(f.titolo_it, f.titolo)) order by f.ordine, f.titolo)
      from public.fonti f where f.id = any(i.fonti)), '[]'::jsonb) end);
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
  if info->>'tipo' = 'pubblico' then raise exception 'Questo è un link pubblico: si apre senza entrare' using errcode = '42501'; end if;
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

-- Apertura di un link pubblico: conta le visite (al massimo una ogni 10 minuti per apertura dell'app)
create or replace function public.glossario_visita_link(token text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare info jsonb := public.glossario_info_invito(token);
begin
  if (info->>'valido')::boolean and info->>'tipo' = 'pubblico' then
    update public.inviti set usi = usi + 1, ultimo_uso = now()
     where hash = encode(extensions.digest(token, 'sha256'), 'hex')
       and (ultimo_uso is null or ultimo_uso < now() - interval '10 minutes');
  end if;
  return info;
end $$;

revoke execute on function public.glossario_link_pubblico(), public.glossario_fonti_lettura(),
  public.glossario_crea_invito(text, timestamptz, int, text, text[]), public.glossario_visita_link(text) from public;
grant execute on function public.glossario_link_pubblico(), public.glossario_fonti_lettura(), public.glossario_visita_link(text) to anon, authenticated;
grant execute on function public.glossario_crea_invito(text, timestamptz, int, text, text[]) to authenticated;
-- le funzioni di lettura ora servono anche ai link pubblici (ruolo anon)
grant execute on function public.glossario_cerca(text, jsonb, int, int, text), public.glossario_facette(text),
  public.glossario_indice(text, text), public.glossario_voce(text, text), public.glossario_lessico(text, text),
  public.glossario_trova(text[], text, text), public.glossario_risolvi_uno(text, text), public.glossario_risolvi_url(text, text),
  public.glossario_verifica(text), public.glossario_lettore(), public.glossario_ruolo(), public.glossario_admin(),
  public.glossario_lettura(text), public.glossario_percorso(text), public.glossario_chiave_lettura(int, text, text)
  to anon;
