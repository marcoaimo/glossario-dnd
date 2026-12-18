import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { supabase, messaggio } from '../lib/supabase'
import type { InfoLink } from '../lib/tipi'
import { percorsoCondivisibile } from '../lib/condivisione'

/** Pagina del link d'invito (#/invito/<token>): entra senza email e diventa lettore. */
export default function Invito() {
  const { token = '' } = useParams()
  const { sessione, profilo, lettore, ricarica } = useAuth()
  const navigate = useNavigate()
  const [info, setInfo] = useState<InfoLink | null>(null)
  const [nome, setNome] = useState('')
  const [errore, setErrore] = useState('')
  const [occupato, setOccupato] = useState(false)

  useEffect(() => {
    api.infoInvito(token).then(setInfo).catch(e => setInfo({ valido: false, motivo: messaggio(e) }))
  }, [token])
  useEffect(() => { if (profilo?.nome && !nome) setNome(profilo.nome) }, [profilo]) // eslint-disable-line react-hooks/exhaustive-deps

  const arrivo = (info?.destinazione && percorsoCondivisibile(info.destinazione)) || '/'

  async function entra(e: React.FormEvent) {
    e.preventDefault(); setErrore(''); setOccupato(true)
    try {
      if (!sessione) {
        const { error } = await supabase.auth.signInAnonymously({ options: { data: { nome: nome.trim() } } })
        if (error) throw /anonymous/i.test(error.message)
          ? new Error('Gli accessi con link non sono ancora attivi: chiedi a chi gestisce il glossario di abilitarli in Supabase.')
          : error
      }
      await api.usaInvito(token, nome.trim())
      await ricarica()
      navigate(arrivo, { replace: true })
    } catch (err) {
      setErrore(messaggio(err))
    } finally { setOccupato(false) }
  }

  const giaDentro = !!sessione && lettore && !profilo?.anonimo
  // pagina che il link apre (ricerca, carte, confronto…), ricontrollata prima di andarci
  if (info?.valido && info.tipo === 'pubblico') return <Navigate to={`/link/${token}`} replace />
  return (
    <main className="centro">
      <div className="eyebrow">D&amp;D · in italiano</div>
      <h1>Glossario</h1>
      {!info && <p className="muted">Controllo il link…</p>}
      {info && !info.valido && <>
        <p className="errore">{info.motivo}</p>
        <p className="muted">Chiedi un nuovo link a chi gestisce il glossario.{!sessione && <> Se hai un account, <Link to="/">accedi qui</Link>.</>}</p>
      </>}
      {info?.valido && giaDentro && <>
        <p className="avviso">Hai già accesso al glossario con il tuo account.</p>
        <div className="azioni"><Link className="bottone primario" to={arrivo}>{arrivo === '/' ? 'Vai al glossario' : 'Apri la pagina condivisa'}</Link></div>
      </>}
      {info?.valido && !giaDentro && (
        <form className="modulo" onSubmit={entra}>
          <p>Sei stato invitato al glossario D&amp;D in italiano{info.nome ? <> (<b>{info.nome}</b>)</> : null}. {info.fonti
            ? <> Potrai consultare: {info.fonti.map(f => f.titolo).join(', ')}.</>
            : <> Potrai consultare regole, incantesimi, mostri e avventure tradotti.</>}</p>
          <label className="campo">Come ti chiami?
            <input required autoFocus maxLength={40} value={nome} onChange={e => setNome(e.target.value)} placeholder="Il nome che vedrà chi gestisce il glossario" />
          </label>
          {errore && <p className="errore">{errore}</p>}
          <div className="azioni"><button className="primario" disabled={occupato || !nome.trim()}>{occupato ? 'Entro…' : 'Entra nel glossario'}</button></div>
          <p className="muted piccolo">L'accesso resta su questo browser. Da un altro dispositivo riapri lo stesso link, oppure collega la tua email dalla pagina del tuo account.</p>
        </form>
      )}
    </main>
  )
}
