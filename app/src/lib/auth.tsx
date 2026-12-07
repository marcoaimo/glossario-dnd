import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { linkPubblico, supabase } from './supabase'
import { api } from './api'
import type { InfoLink, Profilo } from './tipi'

interface Auth {
  pronto: boolean
  sessione: Session | null
  profilo: Profilo | null
  admin: boolean
  lettore: boolean
  /** Link pubblico salvato su questo browser e il suo stato (null se non c'è) */
  link: InfoLink | null
  /** Legge con il link pubblico, senza account */
  ospite: boolean
  ricarica: () => Promise<void>
  esci: () => Promise<void>
}

const Ctx = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [pronto, setPronto] = useState(false)
  const [sessione, setSessione] = useState<Session | null>(null)
  const [profilo, setProfilo] = useState<Profilo | null>(null)
  const [link, setLink] = useState<InfoLink | null>(null)

  async function caricaProfilo(s: Session | null) {
    setSessione(s)
    if (!s) { setProfilo(null); return }
    try { setProfilo(await api.mioProfilo(s.user.id)) } catch { setProfilo(null) }
  }

  useEffect(() => {
    let vivo = true
    supabase.auth.getSession().then(async ({ data }) => {
      // Link d'invito o magic link nel vecchio formato (#access_token=…): pulisce l'URL per il router
      if (/access_token=|error_description=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search + '#/')
      if (/[?&]code=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash)
      await Promise.all([
        caricaProfilo(data.session),
        linkPubblico ? api.visitaLink(linkPubblico).then(setLink, () => setLink({ valido: false, motivo: 'Non riesco a controllare il link: riprova tra poco.' })) : null,
      ])
      if (vivo) setPronto(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => { void caricaProfilo(s) })
    return () => { vivo = false; data.subscription.unsubscribe() }
  }, [])

  const valore: Auth = {
    pronto, sessione, profilo,
    admin: profilo?.ruolo === 'admin',
    lettore: profilo?.ruolo === 'admin' || profilo?.ruolo === 'lettore',
    link,
    ospite: !(profilo?.ruolo) && !!link?.valido && link.tipo === 'pubblico',
    ricarica: async () => { const { data } = await supabase.auth.getSession(); await caricaProfilo(data.session) },
    esci: async () => { await supabase.auth.signOut(); setProfilo(null); setSessione(null) },
  }
  return <Ctx.Provider value={valore}>{children}</Ctx.Provider>
}

export function useAuth(): Auth {
  const a = useContext(Ctx)
  if (!a) throw new Error('useAuth fuori da AuthProvider')
  return a
}
