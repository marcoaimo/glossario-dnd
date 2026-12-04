-- =============================================================================
-- Edizioni: regole 2014 (5e) e 2024 (5.5e)
--
-- L'edizione è quella della fonte (fonti.ruleset). Da qui:
-- * glossario_cerca accetta il filtro "ruleset" e restituisce l'edizione di ogni voce;
-- * glossario_facette conta le voci per edizione;
-- * i collegamenti [[Nome]] e i link a D&D Beyond preferiscono la voce della stessa
--   edizione della voce che li contiene (Prono 2014 in un'avventura 2014);
-- * un link a D&D Beyond verso mostri, incantesimi, oggetti… trova la voce anche
--   per nome inglese (…/monsters/17045-veteran → voce «Veteran»), se non c'è una
--   voce con quell'URL come origine.
-- =============================================================================

-- Nome inglese → slug come negli URL di D&D Beyond («Healer's Kit» → healers-kit)
create or replace function public.glossario_slug(t text)
returns text language sql immutable parallel safe strict
as $$ select trim(both '-' from regexp_replace(replace(replace(public.senza_accenti(t), '''', ''), '’', ''), '[^a-z0-9]+', '-', 'g')) $$;

create index if not exists voci_titolo_en_slug_idx on public.voci (public.glossario_slug(titolo_en)) where titolo_en is not null;

drop function if exists public.glossario_risolvi_uno(text);
create or replace function public.glossario_risolvi_uno(rif text, edizione text default null)
returns table (id text, titolo text, tipo text)
language sql stable security definer
set search_path = public, extensions
as $$
  select v.id, v.titolo, v.tipo
  from public.voci v
  join public.fonti f on f.id = v.fonte_id
  where v.id = rif
     or public.senza_accenti(v.titolo) = public.senza_accenti(rif)
     or public.senza_accenti(coalesce(v.titolo_en, '')) = public.senza_accenti(rif)
     or exists (select 1 from unnest(v.alias) a where public.senza_accenti(a) = public.senza_accenti(rif))
  order by (v.id = rif) desc,
           (f.ruleset = edizione) desc nulls last,
           (public.senza_accenti(v.titolo) = public.senza_accenti(rif)) desc,
           (v.tipo in ('condizione','regola','azione')) desc,
           v.id
  limit 1
$$;

drop function if exists public.glossario_risolvi_url(text);
create or replace function public.glossario_risolvi_url(url text, edizione text default null)
returns table (id text, titolo text, tipo text)
language sql stable security definer
set search_path = public
as $$
  with esatta as (
    select v.id, v.titolo, v.tipo
    from public.voci v
    where v.origine is not null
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
    order by (f.ruleset = edizione) desc nulls last, v.id
    limit 1
  )
  select * from esatta
  union all
  select * from per_nome where not exists (select 1 from esatta)
$$;

drop function if exists public.glossario_trova(text[], text);
create or replace function public.glossario_trova(nomi text[], chiave text default null, edizione text default null)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  perform public.glossario_verifica(chiave);
  return coalesce((
    select jsonb_object_agg(n, jsonb_build_object('id', x.id, 'titolo', x.titolo, 'tipo', x.tipo))
    from unnest(nomi) n cross join lateral public.glossario_risolvi_uno(n, edizione) x), '{}'::jsonb);
end $$;

drop function if exists public.glossario_cerca(text, jsonb, int, int, text);
create or replace function public.glossario_cerca(
  q        text  default '',
  filtri   jsonb default '{}'::jsonb,
  limite   int   default 30,
  scarto   int   default 0,
  chiave   text  default null
)
returns table (
  id text, titolo text, titolo_en text, tipo text, fonte_id text, stato text,
  padre_id text, ordine int, dati jsonb, estratto text, punteggio real, totale bigint, ruleset text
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
    select v.*, f.ruleset as edizione,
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
    where (qn = '' or (tq is not null and v.ricerca @@ tq)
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
    case when ord = 'lettura' then c.ordine end nulls last,
    public.senza_accenti(c.titolo), c.id
  limit limite offset greatest(coalesce(scarto, 0), 0);
end $$;

create or replace function public.glossario_voce(voce_id text, chiave text default null)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare v public.voci; r jsonb; ed text;
begin
  perform public.glossario_verifica(chiave);
  select * into v from public.voci where id = voce_id;
  if not found then return null; end if;
  select f.ruleset into ed from public.fonti f where f.id = v.fonte_id;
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
         cross join lateral public.glossario_risolvi_uno(l.bersaglio, ed) x), '{}'::jsonb)
        || coalesce((
         select jsonb_object_agg(l.url, jsonb_build_object('id', x.id, 'titolo', x.titolo, 'tipo', x.tipo))
         from (select distinct (regexp_matches(coalesce(v.testo, '') || ' ' || coalesce(v.testo_en, ''),
                                              '\]\((https?://(?:www\.)?dndbeyond\.com/[^)\s]+)\)', 'g'))[1] as url) l
         cross join lateral public.glossario_risolvi_url(l.url, ed) x), '{}'::jsonb),
      'precedente', (select jsonb_build_object('id', s.id, 'titolo', s.titolo, 'tipo', s.tipo) from public.voci s
                     where s.fonte_id = v.fonte_id and s.padre_id is not distinct from v.padre_id and s.ordine is not null
                       and v.ordine is not null and (s.ordine, s.id) < (v.ordine, v.id)
                     order by s.ordine desc, s.id desc limit 1),
      'successiva', (select jsonb_build_object('id', s.id, 'titolo', s.titolo, 'tipo', s.tipo) from public.voci s
                     where s.fonte_id = v.fonte_id and s.padre_id is not distinct from v.padre_id and s.ordine is not null
                       and v.ordine is not null and (s.ordine, s.id) > (v.ordine, v.id)
                     order by s.ordine, s.id limit 1),
      'citata_da', coalesce((
         select jsonb_agg(jsonb_build_object('id', c.id, 'titolo', c.titolo, 'tipo', c.tipo) order by c.titolo)
         from public.voci c
         where c.id <> v.id and (position('[[' || v.id || ']]' in c.testo) > 0 or position('[[' || v.id || '|' in c.testo) > 0
               or (v.origine is not null and position('](' || v.origine || ')' in c.testo) > 0))), '[]'::jsonb)
    ) into r;
  return r;
end $$;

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
    'edizioni', coalesce((select jsonb_agg(jsonb_build_object('ruleset', x.ruleset, 'voci', x.n) order by x.ruleset)
                          from (select f.ruleset, count(v.id) n from public.fonti f left join public.voci v on v.fonte_id = f.id group by 1) x), '[]'::jsonb),
    'totale', (select count(*) from public.voci)
  );
end $$;

revoke execute on function public.glossario_risolvi_uno(text, text), public.glossario_risolvi_url(text, text) from public, anon, authenticated;
grant execute on function public.glossario_slug(text) to anon, authenticated, service_role;
grant execute on function public.glossario_cerca(text, jsonb, int, int, text), public.glossario_trova(text[], text, text)
  to anon, authenticated, service_role;
