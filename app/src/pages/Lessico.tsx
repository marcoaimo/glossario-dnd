import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { messaggio } from '../lib/supabase'
import type { Termine } from '../lib/tipi'

function Riga({ t, admin, aggiorna }: { t: Termine; admin: boolean; aggiorna: () => void }) {
  const [m, setM] = useState<Termine | null>(null)
  const [errore, setErrore] = useState('')
  async function salva() {
    if (!m) return
    try { await api.salvaTermine({ ...m, categoria: m.categoria || null, note: m.note || null }); setM(null); aggiorna() } catch (e) { setErrore(messaggio(e)) }
  }
  async function elimina() {
    if (!confirm(`Eliminare «${t.en}»?`)) return
    try { await api.eliminaTermine(t.id); aggiorna() } catch (e) { setErrore(messaggio(e)) }
  }
  if (m) return (
    <tr><td><input value={m.en} onChange={e => setM({ ...m, en: e.target.value })} /></td>
      <td><input value={m.it} onChange={e => setM({ ...m, it: e.target.value })} /></td>
      <td><input value={m.categoria || ''} onChange={e => setM({ ...m, categoria: e.target.value })} /></td>
      <td><label className="spunta"><input type="checkbox" checked={m.verificato} onChange={e => setM({ ...m, verificato: e.target.checked })} />ok</label>
        <label className="spunta"><input type="checkbox" checked={m.mantieni} onChange={e => setM({ ...m, mantieni: e.target.checked })} />EN</label></td>
      <td className="riga"><button onClick={salva} className="primario">Salva</button><button onClick={() => setM(null)}>×</button>{errore && <span className="errore">{errore}</span>}</td></tr>
  )
  return (
    <tr><td>{t.en}</td><td><b>{t.it}</b>{t.mantieni && <small className="muted"> (resta in inglese)</small>}</td><td className="muted">{t.categoria}</td>
      <td>{t.verificato ? '✓' : <span className="badge">da verificare</span>}</td>
      <td>{admin && <span className="riga"><button onClick={() => setM(t)}>Modifica</button><button onClick={elimina}>Elimina</button></span>}{errore && <span className="errore">{errore}</span>}</td></tr>
  )
}

export default function Lessico() {
  const { admin } = useAuth()
  const [q, setQ] = useState('')
  const [termini, setTermini] = useState<Termine[]>([])
  const [nuovo, setNuovo] = useState({ en: '', it: '', categoria: '' })
  const [errore, setErrore] = useState('')

  const carica = () => api.termini(q).then(setTermini).catch(e => setErrore(messaggio(e)))
  useEffect(() => { const t = window.setTimeout(carica, 250); return () => window.clearTimeout(t) }, [q]) // eslint-disable-line react-hooks/exhaustive-deps

  async function aggiungi(e: React.FormEvent) {
    e.preventDefault()
    try { await api.salvaTermine({ en: nuovo.en.trim(), it: nuovo.it.trim(), categoria: nuovo.categoria.trim() || null, verificato: false }); setNuovo({ en: '', it: '', categoria: '' }); void carica() }
    catch (err) { setErrore(messaggio(err)) }
  }

  return (
    <div>
      <h1>Lessico EN → IT</h1>
      <p className="muted">La terminologia fissa che la traduzione automatica usa per tenere gli stessi nomi in tutte le fonti.</p>
      <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Cerca in inglese o italiano" />
      {admin && (
        <form className="riga aggiungi" onSubmit={aggiungi}>
          <input required placeholder="Inglese" value={nuovo.en} onChange={e => setNuovo({ ...nuovo, en: e.target.value })} />
          <input required placeholder="Italiano" value={nuovo.it} onChange={e => setNuovo({ ...nuovo, it: e.target.value })} />
          <input placeholder="Categoria" value={nuovo.categoria} onChange={e => setNuovo({ ...nuovo, categoria: e.target.value })} />
          <button>Aggiungi</button>
        </form>
      )}
      {errore && <p className="errore">{errore}</p>}
      <div className="scorri"><table className="tabella">
        <thead><tr><th>Inglese</th><th>Italiano</th><th>Categoria</th><th>Stato</th><th /></tr></thead>
        <tbody>{termini.map(t => <Riga key={t.id} t={t} admin={admin} aggiorna={carica} />)}</tbody>
      </table></div>
      {termini.length === 300 && <p className="muted">Mostro i primi 300: affina la ricerca.</p>}
    </div>
  )
}
