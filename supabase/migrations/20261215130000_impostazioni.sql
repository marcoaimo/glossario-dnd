-- =============================================================================
-- Impostazioni dell'app modificabili dall'admin senza ripubblicare.
-- La prima: l'indirizzo del servizio che calcola il vettore delle domande
-- (servizi/vettori). Finché è vuoto, la ricerca per significato resta spenta.
-- =============================================================================

create table if not exists public.impostazioni (
  chiave        text primary key check (chiave ~ '^[a-z][a-z0-9_]*$'),
  valore        text,
  aggiornata_il timestamptz not null default now()
);
comment on table public.impostazioni is 'Impostazioni dell''app (chiave → valore); servizio_vettori = URL del servizio dei vettori';
alter table public.impostazioni enable row level security;
revoke all on public.impostazioni from anon, authenticated;
grant select, insert, update, delete on public.impostazioni to authenticated;
drop policy if exists "admin" on public.impostazioni;
create policy "admin" on public.impostazioni for all to authenticated using (public.glossario_admin()) with check (public.glossario_admin());

insert into public.impostazioni (chiave, valore) values ('servizio_vettori', null) on conflict (chiave) do nothing;

-- Le facette portano anche le impostazioni che servono all'app di chi legge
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
    'servizio_vettori', (select nullif(trim(valore), '') from public.impostazioni where impostazioni.chiave = 'servizio_vettori'),
    'totale', (select count(*) from public.voci where fonte_id = any(vis))
  );
end $$;
