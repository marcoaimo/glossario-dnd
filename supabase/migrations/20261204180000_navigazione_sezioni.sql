-- =============================================================================
-- Navigazione nella lettura di manuali e avventure:
-- glossario_voce restituisce anche la sezione precedente e la successiva
-- (stessa fonte, stesso padre, in base a "ordine").
-- =============================================================================

create index if not exists voci_lettura_idx on public.voci (fonte_id, padre_id, ordine, id);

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
         where c.id <> v.id and (position('[[' || v.id || ']]' in c.testo) > 0 or position('[[' || v.id || '|' in c.testo) > 0)), '[]'::jsonb)
    ) into r;
  return r;
end $$;
