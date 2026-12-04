import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { messaggio } from '../lib/supabase'
import { Testo } from '../lib/testo'
import type { Revisione } from '../lib/tipi'

export default function Storico() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const [rev, setRev] = useState<Revisione[] | null>(null)
  const [aperta, setAperta] = useState<number | null>(null)
  const [errore, setErrore] = useState('')

  useEffect(() => { api.revisioni(id).then(setRev).catch(e => setErrore(messaggio(e))) }, [id])

  async function ripristina(r: Revisione) {
    if (!confirm(`Riportare «${r.prima.titolo}» alla versione del ${new Date(r.modificata_il).toLocaleString('it-IT')}?`)) return
    try { const v = await api.ripristina(r.id); nav(`/voce/${encodeURIComponent(v)}`) } catch (e) { setErrore(messaggio(e)) }
  }

  return (
    <div>
      <h1>Storico</h1>
      <p className="muted">Versioni precedenti di <Link to={`/voce/${encodeURIComponent(id)}`}><code>{id}</code></Link>, dalla più recente.</p>
      {errore && <p className="errore">{errore}</p>}
      {rev && !rev.length && <p className="muted">Nessuna modifica registrata.</p>}
      {rev?.map(r => (
        <div className="riquadro" key={r.id}>
          <div className="riga tra">
            <div><b>{new Date(r.modificata_il).toLocaleString('it-IT')}</b> · {r.operazione === 'eliminazione' ? 'eliminata' : 'modificata'}<br />
              <small className="muted">Prima: «{r.prima.titolo}» · {r.prima.stato}</small></div>
            <div className="riga">
              <button onClick={() => setAperta(aperta === r.id ? null : r.id)}>{aperta === r.id ? 'Chiudi' : 'Vedi'}</button>
              <button onClick={() => ripristina(r)}>Ripristina</button>
            </div>
          </div>
          {aperta === r.id && <Testo md={r.prima.testo} />}
        </div>
      ))}
    </div>
  )
}
