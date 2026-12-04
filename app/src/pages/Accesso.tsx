import { useState } from 'react'
import { supabase, messaggio } from '../lib/supabase'

export default function Accesso() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [stato, setStato] = useState('')
  const [errore, setErrore] = useState('')
  const [occupato, setOccupato] = useState(false)

  async function conPassword(e: React.FormEvent) {
    e.preventDefault(); setErrore(''); setOccupato(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setOccupato(false)
    if (error) setErrore(/invalid/i.test(error.message) ? 'Email o password errate.' : messaggio(error))
  }
  async function conLink() {
    if (!email) { setErrore('Scrivi la tua email.'); return }
    setErrore(''); setOccupato(true)
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } })
    setOccupato(false)
    if (error) setErrore(messaggio(error)); else setStato('Controlla la posta: ti ho mandato un link per entrare.')
  }

  return (
    <main className="centro">
      <div className="eyebrow">D&amp;D · in italiano</div>
      <h1>Glossario</h1>
      <p className="muted">Accesso riservato. Se non hai un account chiedi un invito a chi gestisce il glossario.</p>
      <form className="modulo" onSubmit={conPassword}>
        <label className="campo">Email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label className="campo">Password<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
        {errore && <p className="errore">{errore}</p>}
        {stato && <p className="avviso">{stato}</p>}
        <div className="azioni">
          <button className="primario" disabled={occupato || !password}>Entra</button>
          <button type="button" onClick={conLink} disabled={occupato}>Mandami un link</button>
        </div>
      </form>
    </main>
  )
}
