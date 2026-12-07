import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configurato = Boolean(url && key)

// Link pubblico (#/link/<token>): il token va in ogni richiesta e dà la lettura delle fonti scelte, senza account
const CHIAVE_LINK = 'glossario-link'
function leggiLink(): string | null {
  try { return localStorage.getItem(CHIAVE_LINK) } catch { return null }
}
export const linkPubblico = leggiLink()

/** Salva (o toglie) il link pubblico e ricarica l'app, perché il client legga il nuovo header */
export function impostaLinkPubblico(token: string | null, dopo = '#/') {
  try { if (token) localStorage.setItem(CHIAVE_LINK, token); else localStorage.removeItem(CHIAVE_LINK) } catch { /* storage non disponibile */ }
  location.replace(location.pathname + location.search + dopo)
  location.reload()
}

export const supabase = createClient(url || 'http://localhost', key || 'manca', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  global: linkPubblico ? { headers: { 'x-glossario-link': linkPubblico } } : undefined,
})

/** Messaggio leggibile da un errore di Supabase/PostgREST */
export function messaggio(e: unknown): string {
  if (!e) return ''
  if (typeof e === 'string') return e
  const m = (e as { message?: string }).message || String(e)
  if (/JWT expired/i.test(m)) return 'Sessione scaduta: accedi di nuovo.'
  if (/permission denied|row-level security|42501/i.test(m)) return 'Non hai i permessi per questa operazione.'
  if (/duplicate key/i.test(m)) return 'Esiste già un elemento con questo id.'
  if (/violates foreign key/i.test(m)) return 'Riferimento non valido (fonte, tipo o voce padre inesistente, oppure elemento ancora in uso).'
  return m
}
