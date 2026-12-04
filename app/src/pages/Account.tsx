import { useState } from 'react'
import { useAuth } from '../lib/auth'
import { supabase, messaggio } from '../lib/supabase'

export default function Account() {
  const { sessione, profilo, esci } = useAuth()
  const [password, setPassword] = useState('')
  const [esito, setEsito] = useState('')
  async function imposta(e: React.FormEvent) {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ password })
    setEsito(error ? messaggio(error) : 'Password aggiornata.'); setPassword('')
  }
  return (
    <section className="riquadro">
      <h2>Il tuo account</h2>
      <p>{sessione?.user.email} · {profilo?.ruolo === 'admin' ? 'admin' : profilo?.ruolo === 'lettore' ? 'lettore' : 'in attesa di approvazione'}</p>
      <form className="riga" onSubmit={imposta}>
        <input type="password" minLength={8} required autoComplete="new-password" placeholder="Nuova password (min. 8 caratteri)" value={password} onChange={e => setPassword(e.target.value)} />
        <button>Imposta password</button>
      </form>
      {esito && <p className="avviso">{esito}</p>}
      <div className="azioni"><button onClick={esci}>Esci</button></div>
    </section>
  )
}
