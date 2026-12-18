export type Stato = 'estratta' | 'tradotta' | 'rivista'
export type Ruolo = 'admin' | 'lettore' | null

export interface Rif { id: string; titolo: string; tipo: string }

export interface Fonte {
  id: string
  titolo: string
  titolo_it: string | null
  tipo: 'rulebook' | 'supplement' | 'adventure' | 'srd' | 'homebrew' | 'note'
  ruleset: '2014' | '2024'
  url: string | null
  livello: string | null
  estratta_il: string | null
  note: string | null
  ordine: number
}

export interface Voce {
  id: string
  fonte_id: string
  tipo: string
  titolo: string
  titolo_en: string | null
  alias: string[]
  tag: string[]
  testo: string
  testo_en: string | null
  stato: Stato
  padre_id: string | null
  ordine: number | null
  pagina: string | null
  origine: string | null
  dati: Record<string, unknown>
  creata_il?: string
  aggiornata_il?: string
}

export interface VoceDettaglio extends Voce {
  fonte: Fonte | null
  tipo_nome: string | null
  padre: { id: string; titolo: string } | null
  figli: Rif[]
  collegamenti: Record<string, Rif>
  citata_da: Rif[]
  precedente: Rif | null
  successiva: Rif | null
  /** capitoli che contengono la voce, dal più esterno al padre */
  percorso?: Rif[]
}

/** Riga dell'indice di una fonte, in ordine di lettura */
export interface VoceIndice extends Rif {
  titolo_en: string | null
  stato: Stato
  padre_id: string | null
  livello: number
  /** false = voce sciolta, fuori dall'albero del manuale */
  ordinata: boolean
  figli: number
}

export interface Risultato {
  id: string
  titolo: string
  titolo_en: string | null
  tipo: string
  fonte_id: string
  stato: Stato
  padre_id: string | null
  ordine: number | null
  dati: Record<string, unknown>
  estratto: string
  punteggio: number
  totale: number
  ruleset: '2014' | '2024'
}

export interface Facette {
  tipi: { id: string; nome: string; plurale: string; voci: number }[]
  fonti: { id: string; titolo: string; titolo_it: string | null; tipo: string; ruleset: string; voci: number }[]
  tag: { tag: string; voci: number }[]
  edizioni: { ruleset: '2014' | '2024'; voci: number }[]
  categorie?: string[]
  tipi_creatura?: string[]
  /** voci con il vettore per la ricerca per significato */
  vettori?: number
  /** indirizzo del servizio dei vettori; null = ricerca per significato spenta */
  servizio_vettori?: string | null
  totale: number
}

export const RARITA = [
  { id: 'comune', nome: 'Comune' }, { id: 'non-comune', nome: 'Non comune' }, { id: 'raro', nome: 'Raro' },
  { id: 'molto-raro', nome: 'Molto raro' }, { id: 'leggendario', nome: 'Leggendario' }, { id: 'artefatto', nome: 'Artefatto' },
  { id: 'variabile', nome: 'Rarità variabile' },
]
export const TAGLIE = ['minuscola', 'piccola', 'media', 'grande', 'enorme', 'mastodontica']
export const GRADI_SFIDA = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))]
export const gsNumero = (g: string) => g.includes('/') ? Number(g.split('/')[0]) / Number(g.split('/')[1]) : Number(g)
export const gsTesto = (n: number | string | undefined) => {
  const v = Number(n)
  if (n === undefined || n === null || Number.isNaN(v)) return ''
  return v === 0.125 ? '1/8' : v === 0.25 ? '1/4' : v === 0.5 ? '1/2' : String(v)
}

export interface Termine {
  id: number
  en: string
  it: string
  categoria: string | null
  ruleset: '2014' | '2024' | null
  verificato: boolean
  mantieni: boolean
  note: string | null
}

export interface Profilo { user_id: string; email: string | null; nome: string | null; ruolo: Ruolo; creato_il: string; anonimo?: boolean; invito_id?: string | null }

/** Link d'invito per i giocatori: il token in chiaro non è salvato */
export interface Invito {
  id: string; nome: string; prefisso: string; creato_il: string; scade_il: string | null
  max_usi: number | null; usi: number; ultimo_uso: string | null; revocato_il: string | null
  tipo: 'invito' | 'pubblico'; fonti: string[] | null
  /** pagina dell'app che il link apre (percorso dopo #); null = la ricerca */
  destinazione: string | null
}

/** Stato di un link, visibile a chi lo apre */
export interface InfoLink {
  valido: boolean; motivo?: string; nome?: string; tipo?: 'invito' | 'pubblico'; scade_il?: string | null; destinazione?: string | null
  fonti?: { id: string; titolo: string }[] | null
}

export interface Chiave { id: string; nome: string; prefisso: string; creata_il: string; revocata_il: string | null; ultimo_uso: string | null }

export interface Revisione { id: number; voce_id: string; operazione: 'modifica' | 'eliminazione'; prima: Voce; modificata_il: string; modificata_da: string | null }

export const STATI: { id: Stato; nome: string }[] = [
  { id: 'estratta', nome: 'Solo inglese' },
  { id: 'tradotta', nome: 'Tradotta, da rivedere' },
  { id: 'rivista', nome: 'Rivista' },
]
export const TIPI_FONTE = [
  { id: 'rulebook', nome: 'Manuale' }, { id: 'supplement', nome: 'Supplemento' }, { id: 'adventure', nome: 'Avventura' },
  { id: 'srd', nome: 'SRD' }, { id: 'homebrew', nome: 'Homebrew' }, { id: 'note', nome: 'Note' },
]
export const SCUOLE = ['Abiurazione', 'Ammaliamento', 'Divinazione', 'Evocazione', 'Illusione', 'Invocazione', 'Necromanzia', 'Trasmutazione']
export const CLASSI = ['Bardo', 'Barbaro', 'Chierico', 'Druido', 'Guerriero', 'Ladro', 'Mago', 'Monaco', 'Paladino', 'Ranger', 'Stregone', 'Warlock']
export const CAMPI_INCANTESIMO = ['livello', 'scuola', 'tempo', 'gittata', 'componenti', 'durata', 'concentrazione', 'rituale', 'classi']

export const EDIZIONI = [
  { id: '2014', breve: '5e', nome: '5e (2014)' },
  { id: '2024', breve: '5.5e', nome: '5.5e (2024)' },
] as const
export function edizione(r: string | null | undefined, lunga = false): string {
  const e = EDIZIONI.find(x => x.id === r)
  return e ? (lunga ? e.nome : e.breve) : ''
}

export function livello(l: unknown): string {
  return String(l) === '0' ? 'Trucchetto' : `Livello ${l}`
}

export function slug(s: string): string {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}
