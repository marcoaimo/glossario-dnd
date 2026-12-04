-- =============================================================================
-- Link e immagini dei contenuti importati da D&D Beyond
--
-- * Link: nel testo restano come link Markdown all'URL di D&D Beyond.
--   glossario_voce li risolve verso la voce importata con la stessa "origine"
--   (pagina#ancora, oppure la pagina intera), così l'app apre la voce del glossario;
--   quelli non importati restano link esterni.
-- * Immagini: tools/importa.mjs le scarica e le carica nel bucket privato
--   "immagini"; nel testo diventano ![didascalia](storage:<fonte>/<file>).
--   Le vede solo chi ha un ruolo (admin, lettore), con URL firmati.
-- =============================================================================

-- URL confrontabili: senza query string né barra finale, minuscoli, sempre www.dndbeyond.com
create or replace function public.glossario_url(u text)
returns text language sql immutable parallel safe strict
as $$
  select lower(regexp_replace(regexp_replace(regexp_replace(u, '^https?://(www\.)?', 'https://www.'), '\?[^#]*', ''), '/+(#|$)', '\1'))
$$;

create index if not exists voci_origine_idx on public.voci (public.glossario_url(origine)) where origine is not null;

-- La voce a cui porta un link di D&D Beyond: stessa pagina e ancora,
-- altrimenti (link alla pagina intera) la prima voce di quella pagina
create or replace function public.glossario_risolvi_url(url text)
returns table (id text, titolo text, tipo text)
language sql stable security definer
set search_path = public
as $$
  select v.id, v.titolo, v.tipo
  from public.voci v
  where v.origine is not null
    and (public.glossario_url(v.origine) = public.glossario_url(url)
         or (position('#' in url) = 0 and split_part(public.glossario_url(v.origine), '#', 1) = public.glossario_url(url)))
  order by (public.glossario_url(v.origine) = public.glossario_url(url)) desc, v.padre_id is not null, v.ordine nulls last, v.id
  limit 1
$$;
revoke execute on function public.glossario_risolvi_url(text) from public, anon, authenticated;
grant execute on function public.glossario_url(text) to anon, authenticated, service_role;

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
         cross join lateral public.glossario_risolvi_uno(l.bersaglio) x), '{}'::jsonb)
        || coalesce((
         select jsonb_object_agg(l.url, jsonb_build_object('id', x.id, 'titolo', x.titolo, 'tipo', x.tipo))
         from (select distinct (regexp_matches(coalesce(v.testo, '') || ' ' || coalesce(v.testo_en, ''),
                                              '\]\((https?://(?:www\.)?dndbeyond\.com/[^)\s]+)\)', 'g'))[1] as url) l
         cross join lateral public.glossario_risolvi_url(l.url) x), '{}'::jsonb),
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

-- -----------------------------------------------------------------------------
-- Bucket privato per le immagini
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('immagini', 'immagini', false)
on conflict (id) do nothing;

drop policy if exists "glossario: lettura immagini" on storage.objects;
create policy "glossario: lettura immagini" on storage.objects
  for select to authenticated
  using (bucket_id = 'immagini' and public.glossario_lettore());

drop policy if exists "glossario: gestione immagini" on storage.objects;
create policy "glossario: gestione immagini" on storage.objects
  for all to authenticated
  using (bucket_id = 'immagini' and public.glossario_admin())
  with check (bucket_id = 'immagini' and public.glossario_admin());
