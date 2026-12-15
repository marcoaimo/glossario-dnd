/**
 * Confronto tra voci: l'elenco delle voci scelte (al massimo 4, salvato nel browser)
 * e la costruzione delle righe da affiancare (dati strutturati più i campi e i tratti letti dal testo).
 */
import { useEffect, useState } from 'react'
import { RARITA, gsTesto, livello, type VoceDettaglio } from './tipi'

export const MASSIMO = 4
export interface Scelta { id: string; titolo: string; tipo: string }

// --- elenco delle voci da confrontare ---------------------------------------------------

const CHIAVE = 'glossario-confronto'
const ascoltatori = new Set<(s: Scelta[]) => void>()
function leggi(): Scelta[] {
  try { const s = JSON.parse(localStorage.getItem(CHIAVE) || '[]'); return Array.isArray(s) ? s.slice(0, MASSIMO) : [] } catch { return [] }
}
let scelte = leggi()
function salva(nuove: Scelta[]) {
  scelte = nuove.slice(0, MASSIMO)
  try { localStorage.setItem(CHIAVE, JSON.stringify(scelte)) } catch { /* storage non disponibile */ }
  ascoltatori.forEach(a => a(scelte))
}
// tiene allineate più schede aperte
if (typeof window !== 'undefined') window.addEventListener('storage', e => { if (e.key === CHIAVE) { scelte = leggi(); ascoltatori.forEach(a => a(scelte)) } })

export const confronto = {
  elenco: () => scelte,
  contiene: (id: string) => scelte.some(s => s.id === id),
  aggiungi: (s: Scelta) => { if (!scelte.some(x => x.id === s.id) && scelte.length < MASSIMO) salva([...scelte, s]) },
  togli: (id: string) => salva(scelte.filter(s => s.id !== id)),
  alterna: (s: Scelta) => confronto.contiene(s.id) ? confronto.togli(s.id) : confronto.aggiungi(s),
  imposta: (s: Scelta[]) => salva(s),
  svuota: () => salva([]),
}

export function useConfronto(): Scelta[] {
  const [s, setS] = useState(scelte)
  useEffect(() => { ascoltatori.add(setS); return () => { ascoltatori.delete(setS) } }, [])
  return s
}

/** Tipi che hanno dati da affiancare (gli altri si possono confrontare, ma solo come testo) */
export const TIPI_CONFRONTABILI = ['mostro', 'png', 'incantesimo', 'specie', 'oggetto-magico', 'oggetto', 'talento', 'background', 'classe', 'sottoclasse']

// --- lettura del testo ----------------------------------------------------------------

export interface Tratto { sezione: string; nome: string; testo: string }
export interface Lettura { campi: Map<string, string>; tratti: Tratto[] }

const SINONIMI: Record<string, string> = { Linguaggi: 'Lingue', 'Tiri Salvezza': 'Tiri salvezza', 'Sensi speciali': 'Sensi' }

/** Campi «**Etichetta** valore» o «**Etichetta:** valore» e tratti «***Nome.*** testo», per sezione (## Azioni…) */
export function leggiTesto(md: string): Lettura {
  const campi = new Map<string, string>()
  const tratti: Tratto[] = []
  let sezione = 'Tratti'
  for (const riga of (md || '').split('\n')) {
    const r = riga.trim()
    const h = r.match(/^#{2,3}\s+(.+?)\s*$/)   // ## Azioni, ### Reazioni; i #### sono titoli di tabelle
    if (h) { sezione = h[1].replace(/\{#\w+\}$/, '').trim(); continue }
    const t = r.match(/^\*\*\*(.+?)\.?\*\*\*\s*(.*)$/)
    if (t) { tratti.push({ sezione, nome: t[1].replace(/\.$/, '').trim(), testo: t[2] }); continue }
    const c = r.match(/^\*\*([^*]+?)\*\*:?\s*(.+)$/)
    if (c && !tratti.length && c[2].length < 400) {
      const etichetta = c[1].replace(/:$/, '').trim()
      campi.set(SINONIMI[etichetta] || etichetta, c[2].replace(/^:\s*/, '').trim())
    }
  }
  return { campi, tratti }
}

// --- righe del confronto ----------------------------------------------------------------

export interface Cella { testo: string; numero?: number }
export interface Riga {
  gruppo: string
  etichetta: string
  celle: (Cella | null)[]
  /** il valore più alto è il «migliore» (CA, PF, caratteristiche…): si evidenzia */
  massimo?: boolean
  /** riga di nomi (tratti, azioni): i nomi in comune a tutte le voci si evidenziano */
  nomi?: string[][]
}

const CARATTERISTICHE: [string, string][] = [['str', 'FOR'], ['dex', 'DES'], ['con', 'COS'], ['int', 'INT'], ['wis', 'SAG'], ['cha', 'CAR']]
const mod = (n: number) => { const m = Math.floor((n - 10) / 2); return m >= 0 ? `+${m}` : `−${-m}` }
const primoNumero = (s: unknown) => { const m = String(s ?? '').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : undefined }
const nomeRarita = (r: string) => RARITA.find(x => x.id === r)?.nome || r
const ORDINE_RARITA = ['comune', 'non-comune', 'raro', 'molto-raro', 'leggendario', 'artefatto']
const CAMPI_GIA_IN_SCHEDA = new Set(['Classe Armatura', 'CA', 'Punti ferita', 'PF', 'Velocità', 'Sfida', 'GS'])

export function righeConfronto(voci: VoceDettaglio[]): Riga[] {
  const letture = voci.map(v => leggiTesto(v.testo || v.testo_en || ''))
  const righe: Riga[] = []
  const aggiungi = (gruppo: string, etichetta: string, valori: (Cella | null)[], opzioni: Partial<Riga> = {}) => {
    if (valori.some(c => c && c.testo !== '')) righe.push({ gruppo, etichetta, celle: valori, ...opzioni })
  }
  const dato = (v: VoceDettaglio, k: string) => (v.dati || {})[k]
  const stats = (v: VoceDettaglio) => (typeof dato(v, 'stats') === 'object' && dato(v, 'stats') ? dato(v, 'stats') : null) as Record<string, unknown> | null

  // generali
  aggiungi('Generale', 'Tipo', voci.map(v => ({ testo: v.tipo_nome || v.tipo })))
  aggiungi('Generale', 'Fonte', voci.map(v => ({ testo: v.fonte ? `${v.fonte.titolo_it || v.fonte.titolo}` : v.fonte_id })))

  // creature (mostri e PNG con statistiche)
  if (voci.some(v => stats(v) || dato(v, 'gs') !== undefined || dato(v, 'taglia'))) {
    aggiungi('Creatura', 'Tipo e taglia', voci.map(v => dato(v, 'taglia') || dato(v, 'tipo_creatura') ? { testo: [dato(v, 'tipo_creatura'), dato(v, 'taglia')].filter(Boolean).join(' ') } : null))
    aggiungi('Creatura', 'Grado di sfida', voci.map(v => {
      const s = stats(v); const g = dato(v, 'gs') ?? (s ? primoNumero(s.cr) : undefined)
      if (g === undefined) return null
      return { testo: `${gsTesto(g as number)}${s?.xp ? ` (${Number(s.xp).toLocaleString('it-IT')} PE)` : ''}`, numero: Number(g) }
    }), { massimo: true })
    aggiungi('Creatura', 'Classe Armatura', voci.map(v => { const s = stats(v); return s?.ac !== undefined ? { testo: String(s.ac), numero: primoNumero(s.ac) } : null }), { massimo: true })
    aggiungi('Creatura', 'Punti ferita', voci.map(v => { const s = stats(v); return s?.hp !== undefined ? { testo: `${s.hp}${s.hp_dice ? ` (${s.hp_dice})` : ''}`, numero: Number(s.hp) } : null }), { massimo: true })
    aggiungi('Creatura', 'Velocità', voci.map(v => { const s = stats(v); return s?.speed ? { testo: String(s.speed), numero: primoNumero(s.speed) } : null }), { massimo: true })
    for (const [k, n] of CARATTERISTICHE) {
      aggiungi('Caratteristiche', n, voci.map(v => {
        const a = (stats(v)?.abilities || {}) as Record<string, number>
        return typeof a[k] === 'number' ? { testo: `${a[k]} (${mod(a[k])})`, numero: a[k] } : null
      }), { massimo: true })
    }
    aggiungi('Creatura', 'Bonus di competenza', voci.map(v => { const s = stats(v); return s?.pb ? { testo: `+${s.pb}`, numero: Number(s.pb) } : null }), { massimo: true })
  }

  // incantesimi
  if (voci.some(v => v.tipo === 'incantesimo')) {
    aggiungi('Incantesimo', 'Livello', voci.map(v => dato(v, 'livello') !== undefined && dato(v, 'livello') !== '' ? { testo: livello(dato(v, 'livello')), numero: Number(dato(v, 'livello')) } : null))
    for (const [k, n] of [['scuola', 'Scuola'], ['tempo', 'Tempo di lancio'], ['gittata', 'Gittata'], ['componenti', 'Componenti'], ['durata', 'Durata']] as const)
      aggiungi('Incantesimo', n, voci.map(v => dato(v, k) ? { testo: String(dato(v, k)) } : null))
    aggiungi('Incantesimo', 'Concentrazione', voci.map(v => v.tipo === 'incantesimo' ? { testo: dato(v, 'concentrazione') ? 'sì' : 'no' } : null))
    aggiungi('Incantesimo', 'Rituale', voci.map(v => v.tipo === 'incantesimo' ? { testo: dato(v, 'rituale') ? 'sì' : 'no' } : null))
    aggiungi('Incantesimo', 'Classi', voci.map(v => Array.isArray(dato(v, 'classi')) ? { testo: (dato(v, 'classi') as string[]).join(', ') } : null))
  }

  // oggetti magici
  if (voci.some(v => v.tipo === 'oggetto-magico')) {
    aggiungi('Oggetto', 'Categoria', voci.map(v => dato(v, 'categoria') ? { testo: String(dato(v, 'categoria')) } : null))
    aggiungi('Oggetto', 'Rarità', voci.map(v => {
      const r = dato(v, 'rarita')
      if (!Array.isArray(r) || !r.length) return null
      const max = Math.max(...r.map(x => ORDINE_RARITA.indexOf(x)))
      return { testo: r.map(nomeRarita).join(' / '), numero: max >= 0 ? max : undefined }
    }), { massimo: true })
    aggiungi('Oggetto', 'Sintonia', voci.map(v => v.tipo === 'oggetto-magico' && dato(v, 'sintonia') !== undefined
      ? { testo: dato(v, 'sintonia') ? `sì${dato(v, 'sintonia_con') ? ' ' + dato(v, 'sintonia_con') : ''}` : 'no' } : null))
  }

  // campi letti dal testo (sensi, lingue, resistenze, taglia delle specie…), nell'ordine in cui compaiono
  // (per le creature con statistiche, CA, PF e velocità sono già nelle righe della scheda)
  const giaInScheda = (i: number, k: string) => !!stats(voci[i]) && CAMPI_GIA_IN_SCHEDA.has(k)
  const etichette: string[] = []
  letture.forEach((l, i) => { for (const k of l.campi.keys()) if (!etichette.includes(k) && !giaInScheda(i, k)) etichette.push(k) })
  for (const k of etichette) aggiungi('Dettagli', k, letture.map((l, i) => l.campi.has(k) && !giaInScheda(i, k)
    ? { testo: l.campi.get(k)!, numero: k === 'Velocità' ? primoNumero(l.campi.get(k)) : undefined } : null), { massimo: k === 'Velocità' })

  // tratti e azioni per sezione
  const sezioni: string[] = []
  for (const l of letture) for (const t of l.tratti) if (!sezioni.includes(t.sezione)) sezioni.push(t.sezione)
  for (const s of sezioni) {
    const nomi = letture.map(l => l.tratti.filter(t => t.sezione === s).map(t => t.nome))
    if (nomi.some(n => n.length)) righe.push({ gruppo: 'Tratti e azioni', etichetta: s, celle: nomi.map(n => n.length ? { testo: n.join(', ') } : null), nomi })
  }
  return righe
}

/** I valori della riga sono tutti uguali (le celle vuote contano come diverse) */
export function rigaUguale(r: Riga): boolean {
  if (r.celle.length < 2) return true
  if (r.nomi) {
    const chiavi = r.nomi.map(n => [...n].map(x => x.toLowerCase()).sort().join('|'))
    return chiavi.every(c => c === chiavi[0])
  }
  return r.celle.every(c => c?.testo.toLowerCase() === r.celle[0]?.testo.toLowerCase())
}

/** Indice delle celle col valore più alto (se la riga lo prevede e i valori non sono tutti uguali) */
export function migliori(r: Riga): Set<number> {
  if (!r.massimo) return new Set()
  const numeri = r.celle.map(c => c?.numero)
  const validi = numeri.filter((n): n is number => typeof n === 'number' && !Number.isNaN(n))
  if (validi.length < 2) return new Set()
  const max = Math.max(...validi)
  if (validi.every(n => n === max)) return new Set()
  return new Set(numeri.flatMap((n, i) => n === max ? [i] : []))
}

/** Nomi presenti in tutte le voci di una riga di tratti */
export function nomiComuni(r: Riga): Set<string> {
  if (!r.nomi || r.nomi.length < 2) return new Set()
  const [primo, ...altri] = r.nomi.map(n => new Set(n.map(x => x.toLowerCase())))
  return new Set([...primo].filter(x => altri.every(a => a.has(x))))
}
