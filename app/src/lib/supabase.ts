import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configurato = Boolean(url && key)

export const supabase = createClient(url || 'http://localhost', key || 'manca', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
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
