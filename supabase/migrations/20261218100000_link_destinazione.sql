-- =============================================================================
-- Link che aprono una pagina precisa: una ricerca, le carte, un confronto, una voce.
-- inviti.destinazione è il percorso interno all'app (la parte dopo «#», es.
-- /carte?ruleset=2024&tipo=incantesimo&fonte=srd521); null = la ricerca.
-- Vale per entrambi i tipi di link: invito con nome e link pubblico.
-- =============================================================================

alter table public.inviti add column if not exists destinazione text;
alter table public.inviti drop constraint if exists inviti_destinazione_check;
alter table public.inviti add constraint inviti_destinazione_check
  check (destinazione is null or (destinazione ~ '^/(?!/)' and length(destinazione) <= 2000));
comment on column public.inviti.destinazione is 'pagina dell''app che il link apre (percorso dopo #), null = la ricerca';

drop function if exists public.glossario_crea_invito(text, timestamptz, int, text, text[]);
create or replace function public.glossario_crea_invito(nome text, scade_il timestamptz default null, max_usi int default null,
                                                        tipo text default 'invito', fonti text[] default null, destinazione text default null)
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
  insert into public.inviti (nome, prefisso, hash, creato_da, scade_il, max_usi, tipo, fonti, destinazione)
  values (coalesce(nullif(trim(nome), ''), case when tipo = 'pubblico' then 'Link pubblico' else 'Invito' end),
          left(token, 10), encode(extensions.digest(token, 'sha256'), 'hex'), auth.uid(),
          glossario_crea_invito.scade_il,
          case when tipo = 'pubblico' then null else glossario_crea_invito.max_usi end,
          coalesce(tipo, 'invito'),
          (select array_agg(distinct f) from unnest(glossario_crea_invito.fonti) f),
          nullif(trim(glossario_crea_invito.destinazione), ''));
  return token;
end $$;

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
  return jsonb_build_object('valido', true, 'nome', i.nome, 'tipo', i.tipo, 'scade_il', i.scade_il, 'destinazione', i.destinazione,
    'fonti', case when i.fonti is null then null else coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'titolo', coalesce(f.titolo_it, f.titolo)) order by f.ordine, f.titolo)
      from public.fonti f where f.id = any(i.fonti)), '[]'::jsonb) end);
end $$;

revoke execute on function public.glossario_crea_invito(text, timestamptz, int, text, text[], text) from public;
grant execute on function public.glossario_crea_invito(text, timestamptz, int, text, text[], text) to authenticated;
