import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { impostaLinkPubblico, linkPubblico, messaggio } from '../lib/supabase'
import type { InfoLink } from '../lib/tipi'
import { percorsoCondivisibile } from '../lib/condivisione'

/** Pagina del link pubblico (#/link/<token>): sola lettura delle fonti scelte, senza account. */
export default function LinkPagina() {
  const { token = '' } = useParams()
  const { lettore } = useAuth()
  const [info, setInfo] = useState<InfoLink | null>(null)
  const arrivo = (info?.destinazione && percorsoCondivisibile(info.destinazione)) || '/'

  useEffect(() => {
    api.infoInvito(token).then(setInfo).catch(e => setInfo({ valido: false, motivo: messaggio(e) }))
  }, [token])

  // link valido e chi lo apre non ha già un account: si entra subito
  useEffect(() => {
    if (info?.valido && info.tipo === 'pubblico' && !lettore) impostaLinkPubblico(token, `#${arrivo}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info, lettore, token])

  if (info?.valido && info.tipo === 'invito') return <Navigate to={`/invito/${token}`} replace />
  return (
    <main className="centro">
      <div className="eyebrow">D&amp;D · in italiano</div>
      <h1>Glossario</h1>
      {(!info || (info.valido && !lettore)) && <p className="muted">Apro il link…</p>}
      {info && !info.valido && <>
        <p className="errore">{info.motivo}</p>
        <p className="muted">Chiedi un nuovo link a chi gestisce il glossario.</p>
        {linkPubblico === token && <div className="azioni"><button onClick={() => impostaLinkPubblico(null)}>Dimentica questo link</button></div>}
      </>}
      {info?.valido && lettore && <>
        <p className="avviso">Hai già accesso al glossario con il tuo account: non serve il link condiviso.</p>
        <div className="azioni"><Link className="bottone primario" to={arrivo}>{arrivo === '/' ? 'Vai al glossario' : 'Apri la pagina condivisa'}</Link></div>
      </>}
    </main>
  )
}
