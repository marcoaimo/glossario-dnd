import { supabase } from './supabase'
import type { Chiave, Facette, Fonte, InfoLink, Invito, Profilo, Revisione, Risultato, Termine, Voce, VoceDettaglio, VoceIndice } from './tipi'

function ok<T>(r: { data: T | null; error: unknown }): T {
  if (r.error) throw r.error
  return r.data as T
}

export interface Filtri {
  tipo?: string; fonte?: string; ruleset?: string; stato?: string; tag?: string; padre?: string
  livello?: string; scuola?: string; classe?: string; concentrazione?: boolean; rituale?: boolean
  ordine?: 'rilevanza' | 'alfabetico' | 'lettura' | 'gs'; solo_titolo?: boolean
  // oggetti magici e mostri (dati ricavati dal testo)
  categoria?: string; rarita?: string; sintonia?: 'si' | 'no'; livello_pg?: string
  gs_min?: string; gs_max?: string; taglia?: string; tipo_creatura?: string
}

const pulisci = (filtri: Filtri) => {
  const f: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(filtri)) if (v !== undefined && v !== '' && v !== false) f[k] = v
  return f
}

export const api = {
  async cerca(q: string, filtri: Filtri, limite = 30, scarto = 0): Promise<Risultato[]> {
    return ok(await supabase.rpc('glossario_cerca', { q, filtri: pulisci(filtri), limite, scarto })) || []
  },
  /** Ricerca per significato: vettore della domanda (384 valori) e, facoltative, le parole per una piccola spinta */
  async cercaSignificato(vettore: number[], q: string, filtri: Filtri, limite = 30, scarto = 0): Promise<Risultato[]> {
    const { ordine: _ordine, ...f } = filtri
    return ok(await supabase.rpc('glossario_cerca_significato', { vettore, q, filtri: pulisci(f), limite, scarto })) || []
  },
  async voce(id: string): Promise<VoceDettaglio | null> {
    return ok(await supabase.rpc('glossario_voce', { voce_id: id }))
  },
  /** Voci intere (testo compreso) per gli id dati: per le carte da stampare */
  async vociComplete(ids: string[]): Promise<(Pick<Voce, 'id' | 'tipo' | 'titolo' | 'titolo_en' | 'testo' | 'testo_en' | 'dati'>)[]> {
    if (!ids.length) return []
    return ok(await supabase.from('voci').select('id,tipo,titolo,titolo_en,testo,testo_en,dati').in('id', ids)) || []
  },
  async indice(fonte: string): Promise<VoceIndice[]> {
    return ok(await supabase.rpc('glossario_indice', { fonte })) || []
  },
  async fonte(id: string): Promise<Fonte | null> {
    return ok(await supabase.from('fonti').select('*').eq('id', id).maybeSingle())
  },
  async facette(): Promise<Facette> {
    return ok(await supabase.rpc('glossario_facette', {}))
  },
  async salvaVoce(v: Voce, nuova: boolean): Promise<void> {
    const { creata_il: _c, aggiornata_il: _a, ...riga } = v
    void _c; void _a
    if (nuova) ok(await supabase.from('voci').insert(riga))
    else ok(await supabase.from('voci').update(riga).eq('id', v.id))
  },
  async rinominaVoce(vecchio: string, nuovo: string): Promise<void> {
    ok(await supabase.from('voci').update({ id: nuovo }).eq('id', vecchio))
  },
  async eliminaVoce(id: string): Promise<void> {
    ok(await supabase.from('voci').delete().eq('id', id))
  },
  async revisioni(id: string): Promise<Revisione[]> {
    return ok(await supabase.from('voci_revisioni').select('*').eq('voce_id', id).order('modificata_il', { ascending: false }).limit(50)) || []
  },
  async ripristina(revisione: number): Promise<string> {
    return ok(await supabase.rpc('glossario_ripristina', { revisione_id: revisione }))
  },
  async fonti(): Promise<Fonte[]> {
    return ok(await supabase.from('fonti').select('*').order('ordine').order('titolo')) || []
  },
  async salvaFonte(f: Fonte, nuova: boolean): Promise<void> {
    if (nuova) ok(await supabase.from('fonti').insert(f))
    else ok(await supabase.from('fonti').update(f).eq('id', f.id))
  },
  async eliminaFonte(id: string): Promise<void> {
    ok(await supabase.from('fonti').delete().eq('id', id))
  },
  async termini(q: string): Promise<Termine[]> {
    let r = supabase.from('termini').select('*').order('en').limit(300)
    if (q) r = r.or(`en.ilike.%${q.replace(/[%,()]/g, '')}%,it.ilike.%${q.replace(/[%,()]/g, '')}%`)
    return ok(await r) || []
  },
  async salvaTermine(t: Partial<Termine>): Promise<void> {
    if (t.id) { const { id, ...resto } = t; ok(await supabase.from('termini').update(resto).eq('id', id)) }
    else ok(await supabase.from('termini').insert(t))
  },
  async eliminaTermine(id: number): Promise<void> {
    ok(await supabase.from('termini').delete().eq('id', id))
  },
  async profili(): Promise<Profilo[]> {
    return ok(await supabase.from('profili').select('*').order('creato_il')) || []
  },
  async mioProfilo(userId: string): Promise<Profilo | null> {
    return ok(await supabase.from('profili').select('*').eq('user_id', userId).maybeSingle())
  },
  async impostaRuolo(userId: string, ruolo: Profilo['ruolo']): Promise<void> {
    ok(await supabase.from('profili').update({ ruolo }).eq('user_id', userId))
  },
  async inviti(): Promise<Invito[]> {
    return ok(await supabase.from('inviti').select('id,nome,prefisso,creato_il,scade_il,max_usi,usi,ultimo_uso,revocato_il,tipo,fonti,destinazione').order('creato_il', { ascending: false })) || []
  },
  async impostazione(chiave: string): Promise<string | null> {
    const r = ok(await supabase.from('impostazioni').select('valore').eq('chiave', chiave).maybeSingle()) as { valore: string | null } | null
    return r?.valore ?? null
  },
  async salvaImpostazione(chiave: string, valore: string | null) {
    ok(await supabase.from('impostazioni').upsert({ chiave, valore, aggiornata_il: new Date().toISOString() }, { onConflict: 'chiave' }))
  },
  async creaInvito(nome: string, scade_il: string | null, max_usi: number | null, tipo: Invito['tipo'], fonti: string[] | null, destinazione: string | null = null): Promise<string> {
    return ok(await supabase.rpc('glossario_crea_invito', { nome, scade_il, max_usi, tipo, fonti, destinazione }))
  },
  async modificaInvito(id: string, fonti: string[] | null, destinazione: string | null) {
    ok(await supabase.from('inviti').update({ fonti, destinazione }).eq('id', id))
  },
  async revocaInvito(id: string) {
    ok(await supabase.from('inviti').update({ revocato_il: new Date().toISOString() }).eq('id', id))
  },
  async revocaInvitati(invito: string): Promise<number> {
    return ok(await supabase.rpc('glossario_revoca_invitati', { invito }))
  },
  async infoInvito(token: string): Promise<InfoLink> {
    return ok(await supabase.rpc('glossario_info_invito', { token }))
  },
  async visitaLink(token: string): Promise<InfoLink> {
    return ok(await supabase.rpc('glossario_visita_link', { token }))
  },
  async usaInvito(token: string, nome: string) {
    return ok(await supabase.rpc('glossario_usa_invito', { token, nome }))
  },
  async chiavi(): Promise<Chiave[]> {
    return ok(await supabase.from('chiavi_strumenti').select('id,nome,prefisso,creata_il,revocata_il,ultimo_uso').order('creata_il', { ascending: false })) || []
  },
  async creaChiave(nome: string): Promise<string> {
    return ok(await supabase.rpc('glossario_crea_chiave', { nome }))
  },
  async revocaChiave(id: string): Promise<void> {
    ok(await supabase.from('chiavi_strumenti').update({ revocata_il: new Date().toISOString() }).eq('id', id))
  },
  async importa(voci: unknown[], sovrascrivi: boolean): Promise<{ nuove: number; aggiornate: number; saltate: number }> {
    return ok(await supabase.rpc('glossario_importa', { voci, sovrascrivi_riviste: sovrascrivi }))
  },
  async esporta(fonte: string): Promise<Voce[]> {
    const out: Voce[] = []
    for (let da = 0; ; da += 1000) {
      const pag: Voce[] = ok(await supabase.from('voci').select('id,fonte_id,tipo,titolo,titolo_en,alias,tag,testo,testo_en,stato,padre_id,ordine,pagina,origine,dati')
        .eq('fonte_id', fonte).order('id').range(da, da + 999)) || []
      out.push(...pag)
      if (pag.length < 1000) return out
    }
  },
}
