/**
 * Ricerca per significato.
 *
 * Il vettore della domanda si calcola nel browser con lo stesso modello usato da tools/vettori.mjs
 * (multilingual-e5-small, quantizzato): nessuna API, il modello (~120 MB) si scarica da Hugging Face
 * la prima volta e poi resta nella cache del browser. Transformers.js si carica dal CDN solo quando serve,
 * così non pesa sull'app.
 *
 * Prima del vettore, una lettura «a regole» della domanda ne ricava i filtri ovvi
 * (tipo di voce, classe, livello, rarità, GS): «un oggetto per un ladro di livello 5»
 * diventa tipo=oggetto magico, classe=Ladro, livello del gruppo=5.
 */
import type { Filtri } from './api'

const TRANSFORMERS = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2'
const MODELLO = 'Xenova/multilingual-e5-small'

type Estrattore = (testo: string, opzioni: { pooling: 'mean'; normalize: boolean }) => Promise<{ data: Float32Array }>
type Avanzamento = (stato: { fase: 'scarico' | 'pronto'; percento?: number }) => void
let estrattore: Promise<Estrattore> | null = null

declare global {
  // i test possono sostituire il modello con una funzione propria
  var __glossarioVettore: ((testo: string) => Promise<number[]>) | undefined
}

/** Vettore della domanda (prefisso «query: », come vuole il modello e5) */
export async function vettoreDomanda(testo: string, avanzamento?: Avanzamento): Promise<number[]> {
  if (globalThis.__glossarioVettore) return globalThis.__glossarioVettore(`query: ${testo}`)
  if (!estrattore) {
    estrattore = (async () => {
      const file = new Map<string, number>()
      const { pipeline } = await import(/* @vite-ignore */ TRANSFORMERS)
      return pipeline('feature-extraction', MODELLO, {
        dtype: 'q8',
        progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
          if (p.status === 'progress' && p.file && p.total) {
            file.set(p.file, (p.loaded || 0) / p.total)
            const valori = [...file.values()]
            avanzamento?.({ fase: 'scarico', percento: Math.round(100 * valori.reduce((a, b) => a + b, 0) / valori.length) })
          }
          if (p.status === 'ready') avanzamento?.({ fase: 'pronto' })
        },
      }) as Promise<Estrattore>
    })()
    estrattore.catch(() => { estrattore = null })
  }
  const e = await estrattore
  const out = await e(`query: ${testo}`, { pooling: 'mean', normalize: true })
  return Array.from(out.data)
}

// --- lettura della domanda -----------------------------------------------------------

const CLASSI: Record<string, string> = {
  barbar: 'Barbaro', bard: 'Bardo', chieric: 'Chierico', druid: 'Druido', guerrier: 'Guerriero', ladr: 'Ladro',
  mag: 'Mago', monac: 'Monaco', paladin: 'Paladino', ranger: 'Ranger', stregon: 'Stregone', warlock: 'Warlock',
}
const RX_CLASSE = /\b(barbar[oi]|bard[oi]|chieric[oi]|druid[oi]|guerrier[oi]|ladr[oi]|mag[oih]i?|monac[oi]|paladin[oi]|ranger|stregon[ei]|warlock)\b/i

/** Cosa cerca di solito ciascuna classe in un oggetto magico: arricchisce la domanda per il vettore */
const PROFILI: Record<string, string> = {
  Barbaro: 'forza, ira, armi pesanti a due mani, punti ferita, resistenza ai danni, attacchi in mischia',
  Bardo: 'carisma, musica, strumento, ispirazione, persuasione, incantesimi, abilità sociali',
  Chierico: 'saggezza, divinità, simbolo sacro, guarigione, armatura, protezione, incantesimi divini',
  Druido: 'saggezza, natura, animali, forma selvatica, bastone, piante, incantesimi naturali',
  Guerriero: 'armi, armatura, attacchi multipli, tiri per colpire e per i danni, difesa, combattimento',
  Ladro: 'furtività, destrezza, armi accurate, attacco furtivo, scassinare serrature, muoversi senza essere visti, invisibilità, scalare, fuga',
  Mago: 'intelligenza, incantesimi arcani, slot incantesimo, libro degli incantesimi, bacchetta, verga, CD dei tiri salvezza',
  Monaco: 'destrezza, saggezza, colpi senz\'armi, velocità, movimento, difesa senza armatura',
  Paladino: 'forza, carisma, giuramento, punire, armatura pesante, protezione degli alleati, guarigione',
  Ranger: 'destrezza, saggezza, arco, frecce, armi a distanza, natura, seguire tracce, esplorazione',
  Stregone: 'carisma, magia innata, punti stregoneria, incantesimi, danni magici',
  Warlock: 'carisma, patrono, incantesimi, deflagrazione occulta, invocazioni',
}

export interface Lettura {
  /** filtri da aggiungere a quelli già scelti */
  filtri: Partial<Filtri>
  /** testo per il vettore: la domanda, più il profilo della classe se si cercano oggetti */
  perVettore: (filtri: Filtri) => string
  /** cosa è stato capito, da mostrare */
  capito: string[]
}

export function leggiDomanda(domanda: string): Lettura {
  const d = domanda.toLowerCase()
  const filtri: Partial<Filtri> = {}
  const capito: string[] = []

  if (/\boggett[oi]\b|\banell[oi]\b|\bbacchett[ae]\b|\bpozion[ei]\b|\bamulet|\bmantell|\bstival|\barm[ae] magic|\barmatur[ae] magic/.test(d)) { filtri.tipo = 'oggetto-magico'; capito.push('oggetti magici') }
  else if (/\bincantesim[oi]\b|\bmagi[ae] da\b/.test(d)) { filtri.tipo = 'incantesimo'; capito.push('incantesimi') }
  else if (/\bmostr[oi]\b|\bcreatur[ae]\b|\bnemic[oi]\b|\bavversari\b|\bincontr[oi]\b/.test(d)) { filtri.tipo = 'mostro'; capito.push('mostri') }

  const c = d.match(RX_CLASSE)
  if (c) {
    const radice = Object.keys(CLASSI).find(k => c[1].startsWith(k))
    // «magia» non è «mago»
    if (radice && !(radice === 'mag' && /^magi[ae]/.test(c[1]))) { filtri.classe = CLASSI[radice]; capito.push(`per ${CLASSI[radice]}`) }
  }

  const liv = d.match(/(?:di |al |a )?livell[oi]\s+(\d{1,2})\b|\b(\d{1,2})\s*[°º]?\s*livell[oi]\b|\bliv\.?\s*(\d{1,2})\b/)
  const n = liv ? Number(liv[1] || liv[2] || liv[3]) : 0
  if (n >= 1 && n <= 20) {
    if (filtri.tipo === 'incantesimo' && n <= 9) { filtri.livello = String(n); capito.push(`${n}° livello`) }
    else if (filtri.tipo === 'mostro') { filtri.gs_min = String(Math.max(0, n - 2)); filtri.gs_max = String(n + 1); capito.push(`GS ${Math.max(0, n - 2)}–${n + 1} (gruppo di ${n}° livello)`) }
    else { filtri.livello_pg = String(n); capito.push(`oggetti adatti al ${n}° livello`) }
  }
  const gs = d.match(/\b(?:gs|grado di sfida)\s*(\d{1,2}(?:\/\d)?)\b/)
  if (gs) { filtri.tipo = 'mostro'; filtri.gs_min = gs[1]; filtri.gs_max = gs[1]; capito.push(`GS ${gs[1]}`) }

  const rar = d.match(/\b(non comun[ei]|molto rar[oaie]|leggendari[oaie]|comun[ei]|rar[oaie])\b/)
  if (rar && (filtri.tipo === 'oggetto-magico' || /oggett/.test(d))) {
    const r = rar[1].startsWith('non') ? 'non-comune' : rar[1].startsWith('molto') ? 'molto-raro' : rar[1].startsWith('legg') ? 'leggendario' : rar[1].startsWith('comun') ? 'comune' : 'raro'
    filtri.rarita = r; filtri.tipo = 'oggetto-magico'; capito.push(r.replace('-', ' '))
  }

  return {
    filtri, capito,
    perVettore: (f: Filtri) => f.tipo === 'oggetto-magico' && f.classe && PROFILI[f.classe] ? `${domanda}. ${PROFILI[f.classe]}` : domanda,
  }
}
