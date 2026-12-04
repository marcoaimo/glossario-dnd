-- =============================================================================
-- Indice delle fonti e ordine di lettura.
--
-- Manuali e avventure sono alberi di voci (padre_id + ordine). Finora l'app
-- mostrava le voci di una fonte come elenco piatto e "Ordine di lettura"
-- mescolava i capitoli (tutte le sezioni con ordine 10, poi tutte con 20…).
--
--   * glossario_chiave_lettura: chiave di ordinamento di una voce tra le sorelle
--     (ordine, poi titolo, poi id; senza ordine in fondo)
--   * glossario_lettura(fonte): tutte le voci della fonte in ordine di lettura
--     (visita in profondità dell'albero), con livello e percorso
--   * glossario_percorso(id): la stessa chiave calcolata risalendo i padri
--   * glossario_indice(fonte): indice per l'app e per gli strumenti
--   * glossario_cerca: "Ordine di lettura" segue fonte e albero
--   * glossario_voce: aggiunge "percorso" (capitoli che contengono la voce);
--     precedente e successiva seguono l'ordine di lettura di tutta la fonte
-- =============================================================================

create or replace function public.glossario_chiave_lettura(ordine int, titolo text, id text)
returns text language sql immutable parallel safe
set search_path = public, extensions
as $$ select lpad(coalesce(ordine, 2147483647)::text, 10, '0') || ' ' || coalesce(public.senza_accenti(titolo), '') || ' ' || id $$;

-- Radici: voci senza padre o con il padre in un'altra fonte.
-- radice_ordinata = la radice ha un ordine: fa parte della lettura del manuale.
-- Le radici senza ordine (voci sciolte del glossario) restano fuori dalla navigazione.
create or replace function public.glossario_lettura(fonte text)
returns table (id text, padre_id text, livello int, percorso text[], radice_ordinata boolean)
language sql stable
set search_path = public, extensions
as $$
  with recursive albero as (
    select v.id, v.padre_id, 1 as livello,
           array[public.glossario_chiave_lettura(v.ordine, v.titolo, v.id)] as percorso,
           v.ordine is not null as radice_ordinata
    from public.voci v
    where v.fonte_id = fonte
      and (v.padre_id is null or not exists (select 1 from public.voci p where p.id = v.padre_id and p.fonte_id = fonte))
    union all
    select c.id, c.padre_id, a.livello + 1,
           a.percorso || public.glossario_chiave_lettura(c.ordine, c.titolo, c.id),
           a.radice_ordinata
    from public.voci c join albero a on c.padre_id = a.id
    where c.fonte_id = fonte and a.livello < 20
  )
  select id, padre_id, livello, percorso, radice_ordinata from albero
$$;

create or replace function public.glossario_percorso(voce_id text)
returns text[] language sql stable
set search_path = public, extensions
as $$
  with recursive su as (
    select v.id, v.padre_id, v.fonte_id, 0 as passo, public.glossario_chiave_lettura(v.ordine, v.titolo, v.id) as chiave
    from public.voci v where v.id = voce_id
    union all
    select p.id, p.padre_id, p.fonte_id, su.passo + 1, public.glossario_chiave_lettura(p.ordine, p.titolo, p.id)
    from public.voci p join su on p.id = su.padre_id and p.fonte_id = su.fonte_id
    where su.passo < 20
  )
  select array_agg(chiave order by passo desc) from su
$$;

-- Indice della fonte, in ordine di lettura: [{id, titolo, titolo_en, tipo, stato, padre_id, livello, ordinata, figli}]
create or replace function public.glossario_indice(fonte text, chiave text default null)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  perform public.glossario_verifica(chiave);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', v.id, 'titolo', v.titolo, 'titolo_en', v.titolo_en, 'tipo', v.tipo, 'stato', v.stato,
             'padre_id', case when l.livello = 1 then null else v.padre_id end, 'livello', l.livello, 'ordinata', l.radice_ordinata,
             'figli', (select count(*) from public.voci c where c.padre_id = v.id and c.fonte_id = v.fonte_id))
           order by l.radice_ordinata desc, l.percorso)
    from public.glossario_lettura(fonte) l join public.voci v on v.id = l.id), '[]'::jsonb);
end $$;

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
    case when ord = 'lettura' then c.fonte_ordine end,
    case when ord = 'lettura' then c.fonte_id end,
    case when ord = 'lettura' then public.glossario_percorso(c.id) end,
    public.senza_accenti(c.titolo), c.id
  limit limite offset greatest(coalesce(scarto, 0), 0);
end $$;

create or replace function public.glossario_voce(voce_id text, chiave text default null)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare v public.voci; r jsonb; ed text; nav record;
begin
  perform public.glossario_verifica(chiave);
  select * into v from public.voci where id = voce_id;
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
      'percorso', coalesce((
         with recursive su as (
           select p.id, p.titolo, p.tipo, p.padre_id, p.fonte_id, 1 as passo from public.voci p where p.id = v.padre_id
           union all
           select p.id, p.titolo, p.tipo, p.padre_id, p.fonte_id, su.passo + 1 from public.voci p join su on p.id = su.padre_id
           where su.passo < 20)
         select jsonb_agg(jsonb_build_object('id', su.id, 'titolo', su.titolo, 'tipo', su.tipo) order by su.passo desc) from su), '[]'::jsonb),
      'precedente', (select jsonb_build_object('id', s.id, 'titolo', s.titolo, 'tipo', s.tipo) from public.voci s where s.id = nav.prima),
      'successiva', (select jsonb_build_object('id', s.id, 'titolo', s.titolo, 'tipo', s.tipo) from public.voci s where s.id = nav.dopo),
      'citata_da', coalesce((
         select jsonb_agg(jsonb_build_object('id', c.id, 'titolo', c.titolo, 'tipo', c.tipo) order by c.titolo)
         from public.voci c
         where c.id <> v.id and (position('[[' || v.id || ']]' in c.testo) > 0 or position('[[' || v.id || '|' in c.testo) > 0
               or (v.origine is not null and position('](' || v.origine || ')' in c.testo) > 0))), '[]'::jsonb)
    ) into r;
  return r;
end $$;

revoke execute on function public.glossario_lettura(text), public.glossario_percorso(text) from public, anon, authenticated;
grant execute on function public.glossario_chiave_lettura(int, text, text) to anon, authenticated, service_role;
grant execute on function public.glossario_indice(text, text) to anon, authenticated, service_role;
grant execute on function public.glossario_cerca(text, jsonb, int, int, text), public.glossario_voce(text, text) to anon, authenticated, service_role;
