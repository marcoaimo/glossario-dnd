import { useState } from 'react'
import { useAuth } from '../lib/auth'
import { supabase, messaggio } from '../lib/supabase'

export default function Account() {
  const { sessione, profilo, esci } = useAuth()
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [esito, setEsito] = useState('')
  const anonimo = !!profilo?.anonimo || !!sessione?.user.is_anonymous
  async function imposta(e: React.FormEvent) {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ password })
    setEsito(error ? messaggio(error) : 'Password aggiornata.'); setPassword('')
  }
  async function collegaEmail(e: React.FormEvent) {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo: location.origin + location.pathname })
    setEsito(error ? messaggio(error) : `Ti ho mandato un'email a ${email.trim()}: conferma l'indirizzo e potrai entrare anche da altri dispositivi con «Mandami un link».`)
  }
  async function esciConferma() {
    if (anonimo && !confirm('Sei entrato con un link d\'invito: se esci, per rientrare ti servirà di nuovo il link (o un\'email collegata). Uscire?')) return
    await esci()
  }
  const ruolo = profilo?.ruolo === 'admin' ? 'admin' : profilo?.ruolo === 'lettore' ? 'lettore' : 'in attesa di approvazione'
  return (
    <section className="riquadro">
      <h2>Il tuo account</h2>
      <p>{anonimo ? <>{profilo?.nome || 'Giocatore'} · entrato con un link d'invito</> : sessione?.user.email} · {ruolo}</p>
      {anonimo ? (
        <>
          <p className="muted">L'accesso è salvato su questo browser. Collega un'email per non perderlo e per entrare anche da altri dispositivi.</p>
          <form className="riga" onSubmit={collegaEmail}>
            <input type="email" required autoComplete="email" placeholder="La tua email" value={email} onChange={e => setEmail(e.target.value)} />
            <button>Collega email</button>
          </form>
        </>
      ) : (
        <form className="riga" onSubmit={imposta}>
          <input type="password" minLength={8} required autoComplete="new-password" placeholder="Nuova password (min. 8 caratteri)" value={password} onChange={e => setPassword(e.target.value)} />
          <button>Imposta password</button>
        </form>
      )}
      {esito && <p className="avviso">{esito}</p>}
      <div className="azioni"><button onClick={esciConferma}>Esci</button></div>
    </section>
  )
}
