-- =============================================================================
-- Ricerca avanzata:
--  1. dati ordinati ricavati dal testo (oggetti magici e mostri), per filtrare
--     per rarità, sintonia, classe, livello del gruppo, GS, taglia e tipo di creatura;
--  2. ricerca per significato: un vettore (embedding) per voce, calcolato in locale
--     dallo strumento di import con multilingual-e5-small (384 dimensioni), e una
--     funzione che ordina per somiglianza con il vettore della domanda.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Dati ricavati dal testo
-- -----------------------------------------------------------------------------

-- Valore numerico di un grado di sfida («1/4» → 0.25)
create or replace function public.glossario_gs(cr text)
returns numeric language sql immutable
as $$
  select case
    when cr is null or trim(cr) = '' then null
    when trim(cr) ~ '^\d+/\d+$' then split_part(trim(cr), '/', 1)::numeric / nullif(split_part(trim(cr), '/', 2)::numeric, 0)
    when trim(cr) ~ '^\d+(\.\d+)?$' then trim(cr)::numeric
    else null end
$$;

-- Ricava dal testo (prima riga in corsivo) e dalle statistiche i dati utili ai filtri.
-- Le chiavi prodotte sostituiscono sempre quelle omonime già presenti.
create or replace function public.glossario_dati_derivati(tipo text, testo text, testo_en text, dati jsonb)
returns jsonb language plpgsql immutable
set search_path = public
as $$
declare
  riga text; it boolean := true; r jsonb := '{}'; cat text; rar text[]; cond text; classi text[]; m text[];
  t text; g numeric;
begin
  riga := substring(coalesce(testo, '') from '^\s*_([^_\n]+)_');
  if riga is null then riga := substring(coalesce(testo_en, '') from '^\s*_([^_\n]+)_'); it := false; end if;

  if tipo = 'oggetto-magico' and riga is not null then
    cat := trim(split_part(split_part(riga, ',', 1), ' (', 1));
    if not it then
      cat := case lower(cat)
        when 'wondrous item' then 'Oggetto meraviglioso' when 'weapon' then 'Arma' when 'armor' then 'Armatura'
        when 'ring' then 'Anello' when 'rod' then 'Verga' when 'staff' then 'Bastone' when 'wand' then 'Bacchetta'
        when 'potion' then 'Pozione' when 'scroll' then 'Pergamena' else initcap(cat) end;
    end if;
    r := r || jsonb_build_object('categoria', cat);

    select array_agg(distinct x order by x) into rar from (
      select case
        when mm.a[1] ~ '^(non comun|uncommon)' then 'non-comune'
        when mm.a[1] ~ '^(molto rar|very rare)' then 'molto-raro'
        when mm.a[1] ~ '^(comun|common)' then 'comune'
        when mm.a[1] ~ '^(rar|rare)' then 'raro'
        when mm.a[1] ~ '^(leggendari|legendary)' then 'leggendario'
        when mm.a[1] ~ '^(artefatt|manufatt|artifact)' then 'artefatto'
        else 'variabile' end as x
      from regexp_matches(lower(regexp_replace(riga, '\(richiede sintonia[^)]*\)|\(requires attunement[^)]*\)', '', 'gi')),
             '(non comun[ei]|molto rar[oaie]|comun[ei]|rar[oaie]\M|leggendari[oaie]|artefatt[oi]|manufatt[oi]|rarità variabile|uncommon|very rare|common|rare|legendary|artifact|rarity varies|varies)', 'g') as mm(a)) z;
    if rar is not null then r := r || jsonb_build_object('rarita', to_jsonb(rar)); end if;

    if riga ~* '(richiede sintonia|requires attunement)' then
      cond := nullif(trim(substring(riga from '(?i)(?:richiede sintonia|requires attunement)\s*((?:con|da parte di|by)[^)]*)')), '');
      select array_agg(distinct c order by c) into classi from (
        select case q.a[1]
          when 'barbarian' then 'barbaro' when 'bard' then 'bardo' when 'cleric' then 'chierico' when 'druid' then 'druido'
          when 'fighter' then 'guerriero' when 'rogue' then 'ladro' when 'wizard' then 'mago' when 'monk' then 'monaco'
          when 'paladin' then 'paladino' when 'sorcerer' then 'stregone' when 'spellcaster' then 'incantatore' else q.a[1] end as c
        from regexp_matches(lower(coalesce(cond, '')),
             '\m(barbaro|bardo|chierico|druido|guerriero|ladro|mago|monaco|paladino|ranger|stregone|warlock|incantatore|barbarian|bard|cleric|druid|fighter|rogue|wizard|monk|paladin|sorcerer|spellcaster)\M', 'g') as q(a)) z;
      r := r || jsonb_build_object('sintonia', true, 'sintonia_con', cond, 'sintonia_classi', coalesce(to_jsonb(classi), 'null'::jsonb));
    else
      r := r || jsonb_build_object('sintonia', false, 'sintonia_con', null, 'sintonia_classi', null);
    end if;
  end if;

  if tipo = 'mostro' then
    g := public.glossario_gs(dati->'stats'->>'cr');
    if g is not null then r := r || jsonb_build_object('gs', round(g, 3)::float8); end if;
    if riga is not null then
      t := lower(split_part(riga, ',', 1));
      m := regexp_match(t, '^(.*?)\s*\m(minuscol[oaie]|piccol[oaie]|medi[oaie]|grand[ei]|enorm[ei]|mastodontic[oaihe]+|tiny|small|medium|large|huge|gargantuan)\M');
      if m is not null then
        r := r || jsonb_build_object(
          'taglia', case
            when m[2] ~ '^(minuscol|tiny)' then 'minuscola' when m[2] ~ '^(piccol|small)' then 'piccola'
            when m[2] ~ '^(medi|medium)' then 'media' when m[2] ~ '^(grand|large)' then 'grande'
            when m[2] ~ '^(enorm|huge)' then 'enorme' else 'mastodontica' end,
          'tipo_creatura', nullif(trim(case
            when m[1] ~ '^sciame' then 'sciame'
            when it then m[1]
            else case trim(m[1]) when 'aberration' then 'aberrazione' when 'beast' then 'bestia' when 'celestial' then 'celestiale'
              when 'construct' then 'costrutto' when 'dragon' then 'drago' when 'elemental' then 'elementale' when 'fey' then 'folletto'
              when 'fiend' then 'immondo' when 'giant' then 'gigante' when 'humanoid' then 'umanoide' when 'monstrosity' then 'mostruosità'
              when 'ooze' then 'melma' when 'plant' then 'vegetale' when 'undead' then 'non morto' else trim(m[1]) end end), ''));
      end if;
    end if;
  end if;
  return r;
end $$;

create or replace function public.voci_dati_derivati()
returns trigger language plpgsql
set search_path = public
as $$
declare d jsonb;
begin
  if new.tipo in ('oggetto-magico', 'mostro') then
    d := public.glossario_dati_derivati(new.tipo, new.testo, new.testo_en, coalesce(new.dati, '{}'));
    new.dati := coalesce(new.dati, '{}') || d;
  end if;
  return new;
end $$;

drop trigger if exists voci_dati_derivati on public.voci;
-- i trigger BEFORE scattano in ordine alfabetico: questo viene prima di voci_prima_di_salvare
create trigger voci_dati_derivati before insert or update of tipo, testo, testo_en, dati on public.voci
  for each row execute function public.voci_dati_derivati();

-- dati per le voci già presenti, senza toccare data di modifica né storico
alter table public.voci disable trigger user;
update public.voci set dati = coalesce(dati, '{}') || public.glossario_dati_derivati(tipo, testo, testo_en, coalesce(dati, '{}'))
 where tipo in ('oggetto-magico', 'mostro');
alter table public.voci enable trigger user;

-- -----------------------------------------------------------------------------
-- 2. Vettori per la ricerca per significato
-- -----------------------------------------------------------------------------

create extension if not exists vector with schema extensions;

-- Tabella a parte: aggiornare un vettore non cambia la voce, la data di modifica o lo storico
create table if not exists public.voci_vettori (
  voce_id       text primary key references public.voci(id) on delete cascade on update cascade,
  impronta      text not null,                       -- md5 del testo da cui è stato calcolato
  modello       text not null default 'multilingual-e5-small',
  vettore       extensions.vector(384) not null,
  aggiornato_il timestamptz not null default now()
);
comment on table public.voci_vettori is 'Embedding delle voci (multilingual-e5-small, normalizzati), calcolati da tools/importa.mjs';
alter table public.voci_vettori enable row level security;
revoke all on public.voci_vettori from anon, authenticated;
-- solo la service key (tools/importa.mjs) li scrive; la lettura passa da glossario_cerca_significato

-- Filtri comuni a tutte le ricerche (anche quelli nuovi dei dati ricavati)
create or replace function public.glossario_filtra(v public.voci, f public.fonti, filtri jsonb)
returns boolean language sql stable
set search_path = public
as $$
  select
        (filtri->>'tipo'    is null or v.tipo     = filtri->>'tipo')
    and (filtri->>'fonte'   is null or v.fonte_id = filtri->>'fonte')
    and (filtri->>'ruleset' is null or f.ruleset  = filtri->>'ruleset')
    and (filtri->>'stato'   is null or v.stato    = filtri->>'stato')
    and (filtri->>'padre'   is null or v.padre_id = filtri->>'padre')
    and (filtri->>'tag'     is null or v.tag @> array[filtri->>'tag'])
    and (filtri->>'livello' is null or v.dati->>'livello' = filtri->>'livello')
    and (filtri->>'scuola'  is null or v.dati->>'scuola' = filtri->>'scuola')
    and (filtri->>'classe'  is null
         or (v.tipo <> 'oggetto-magico' and v.dati->'classi' ? (filtri->>'classe'))
         -- oggetti: senza sintonia limitata a classi, oppure con la classe (o «incantatore» per le classi che lanciano incantesimi)
         or (v.tipo = 'oggetto-magico' and (jsonb_typeof(v.dati->'sintonia_classi') is distinct from 'array'
               or v.dati->'sintonia_classi' ? lower(filtri->>'classe')
               or (v.dati->'sintonia_classi' ? 'incantatore'
                   and lower(filtri->>'classe') in ('bardo', 'chierico', 'druido', 'mago', 'paladino', 'ranger', 'stregone', 'warlock')))))
    and (coalesce((filtri->>'concentrazione')::boolean, false) = false or (v.dati->>'concentrazione')::boolean)
    and (coalesce((filtri->>'rituale')::boolean, false) = false or (v.dati->>'rituale')::boolean)
    and (filtri->>'categoria' is null or v.dati->>'categoria' = filtri->>'categoria')
    and (filtri->>'rarita'    is null or v.dati->'rarita' ? (filtri->>'rarita'))
    and (filtri->>'sintonia'  is null or (v.dati->>'sintonia')::boolean = (filtri->>'sintonia' = 'si'))
    -- rarità adatte al livello dei personaggi (tabella della rarità degli oggetti magici, DMG)
    and (filtri->>'livello_pg' is null or v.tipo <> 'oggetto-magico' or v.dati->'rarita' ?| (array['comune', 'non-comune', 'variabile']
         || case when (filtri->>'livello_pg')::int >= 5  then array['raro'] else '{}'::text[] end
         || case when (filtri->>'livello_pg')::int >= 11 then array['molto-raro'] else '{}'::text[] end
         || case when (filtri->>'livello_pg')::int >= 17 then array['leggendario'] else '{}'::text[] end))
    and (filtri->>'gs_min'  is null or (v.dati->>'gs')::numeric >= public.glossario_gs(filtri->>'gs_min'))
    and (filtri->>'gs_max'  is null or (v.dati->>'gs')::numeric <= public.glossario_gs(filtri->>'gs_max'))
    and (filtri->>'taglia'  is null or v.dati->>'taglia' = filtri->>'taglia')
    and (filtri->>'tipo_creatura' is null or v.dati->>'tipo_creatura' = filtri->>'tipo_creatura')
$$;

-- Ricerca per parole: come prima, con i filtri in glossario_filtra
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
      and public.glossario_filtra(v, f, filtri)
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
    case when ord = 'gs' then (c.dati->>'gs')::numeric end,
    case when ord = 'lettura' then c.fonte_ordine end,
    case when ord = 'lettura' then c.fonte_id end,
    case when ord = 'lettura' then public.glossario_percorso(c.id) end,
    public.senza_accenti(c.titolo), c.id
  limit limite offset greatest(coalesce(scarto, 0), 0);
end $$;

-- Ricerca per significato: ordina per somiglianza con il vettore della domanda (stesso modello, prefisso «query: »).
-- Le voci che contengono anche le parole cercate ricevono una piccola spinta.
create or replace function public.glossario_cerca_significato(vettore real[], q text default '', filtri jsonb default '{}', limite int default 30, scarto int default 0, chiave text default null)
returns table(id text, titolo text, titolo_en text, tipo text, fonte_id text, stato text, padre_id text, ordine int, dati jsonb, estratto text, punteggio real, totale bigint, ruleset text)
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  vq   extensions.vector;
  tq   tsquery := public.glossario_tsquery(q);
  vis  text[];
begin
  perform public.glossario_verifica(chiave);
  if vettore is null or cardinality(vettore) <> 384 then raise exception 'Vettore della domanda non valido (servono 384 valori)'; end if;
  vq := vettore::extensions.vector;
  vis := public.glossario_fonti_lettura();
  limite := least(greatest(coalesce(limite, 30), 1), 100);
  return query
  with candidati as (
    select v.*, f.ruleset as edizione,
      ((1 - (vv.vettore <=> vq))
       + case when tq is not null and v.ricerca @@ tq then least(ts_rank_cd(v.ricerca, tq), 0.5) * 0.1 else 0 end)::real as punti
    from public.voci_vettori vv
    join public.voci v on v.id = vv.voce_id
    join public.fonti f on f.id = v.fonte_id
    where v.fonte_id = any(vis) and public.glossario_filtra(v, f, filtri)
  ), migliori as (
    -- oltre una certa distanza i risultati sono rumore: si tengono i primi 200
    select * from candidati order by punti desc limit 200
  )
  select c.id, c.titolo, c.titolo_en, c.tipo, c.fonte_id, c.stato, c.padre_id, c.ordine, c.dati,
         left(c.testo, 220), c.punti, count(*) over (), c.edizione
  from migliori c
  order by c.punti desc, c.id
  limit limite offset greatest(coalesce(scarto, 0), 0);
end $$;

-- Quante voci hanno il vettore (per mostrare se la ricerca per significato è pronta)
create or replace function public.glossario_stato_vettori(chiave text default null)
returns jsonb language plpgsql stable security definer
set search_path = public
as $$
declare vis text[];
begin
  perform public.glossario_verifica(chiave);
  vis := public.glossario_fonti_lettura();
  return jsonb_build_object(
    'voci', (select count(*) from public.voci where fonte_id = any(vis)),
    'con_vettore', (select count(*) from public.voci_vettori vv join public.voci v on v.id = vv.voce_id where v.fonte_id = any(vis)),
    'modello', (select max(modello) from public.voci_vettori));
end $$;

-- Valori disponibili per i nuovi filtri, nelle facette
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
    'categorie', coalesce((select jsonb_agg(c order by c) from (select distinct dati->>'categoria' c from public.voci
                           where tipo = 'oggetto-magico' and fonte_id = any(vis) and dati ? 'categoria') x), '[]'::jsonb),
    'tipi_creatura', coalesce((select jsonb_agg(c order by c) from (select distinct dati->>'tipo_creatura' c from public.voci
                           where tipo = 'mostro' and fonte_id = any(vis) and dati->>'tipo_creatura' is not null) x), '[]'::jsonb),
    'vettori', (select count(*) from public.voci_vettori vv join public.voci v on v.id = vv.voce_id where v.fonte_id = any(vis)),
    'totale', (select count(*) from public.voci where fonte_id = any(vis))
  );
end $$;

revoke execute on function public.glossario_cerca_significato(real[], text, jsonb, int, int, text), public.glossario_stato_vettori(text) from public;
grant execute on function public.glossario_cerca_significato(real[], text, jsonb, int, int, text), public.glossario_stato_vettori(text),
  public.glossario_filtra(public.voci, public.fonti, jsonb), public.glossario_gs(text) to anon, authenticated;
