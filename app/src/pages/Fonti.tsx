import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { aggiornaFacette, useFacette } from '../lib/facette'
import { messaggio } from '../lib/supabase'
import { TIPI_FONTE, edizione, type Fonte } from '../lib/tipi'

const NUOVA: Fonte = { id: '', titolo: '', titolo_it: '', tipo: 'rulebook', ruleset: '2024', url: '', livello: '', estratta_il: null, note: '', ordine: 100 }

function Modulo({ iniziale, nuova, chiudi }: { iniziale: Fonte; nuova: boolean; chiudi: (salvata: boolean) => void }) {
  const [f, setF] = useState(iniziale)
  const [errore, setErrore] = useState('')
  const set = (m: Partial<Fonte>) => setF({ ...f, ...m })
  async function salva(e: React.FormEvent) {
    e.preventDefault()
    const riga = { ...f, titolo_it: f.titolo_it || null, url: f.url || null, livello: f.livello || null, note: f.note || null, estratta_il: f.estratta_il || null }
    try { await api.salvaFonte(riga, nuova); chiudi(true) } catch (err) { setErrore(messaggio(err)) }
  }
  return (
    <form className="riquadro modulo" onSubmit={salva}>
      <div className="griglia">
        <label className="campo">Id *<input required disabled={!nuova} value={f.id} pattern="[a-z0-9][a-z0-9\-]*" title="minuscolo, cifre e trattini: es. phb24, p13"
          onChange={e => set({ id: e.target.value })} placeholder="phb24" /></label>
        <label className="campo">Tipo<select value={f.tipo} onChange={e => set({ tipo: e.target.value as Fonte['tipo'] })}>{TIPI_FONTE.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
        <label className="campo">Titolo originale *<input required value={f.titolo} onChange={e => set({ titolo: e.target.value })} /></label>
        <label className="campo">Titolo italiano<input value={f.titolo_it || ''} onChange={e => set({ titolo_it: e.target.value })} /></label>
        <label className="campo">Edizione delle regole<select value={f.ruleset} onChange={e => set({ ruleset: e.target.value as Fonte['ruleset'] })}><option value="2024">5.5e (2024)</option><option value="2014">5e (2014)</option></select></label>
        <label className="campo">Ordine<input type="number" value={f.ordine} onChange={e => set({ ordine: Number(e.target.value) })} /></label>
        <label className="campo">URL<input value={f.url || ''} onChange={e => set({ url: e.target.value })} /></label>
        <label className="campo">Livello (avventure)<input value={f.livello || ''} onChange={e => set({ livello: e.target.value })} /></label>
      </div>
      <label className="campo">Note<textarea rows={2} value={f.note || ''} onChange={e => set({ note: e.target.value })} /></label>
      {errore && <p className="errore">{errore}</p>}
      <div className="azioni"><button type="button" onClick={() => chiudi(false)}>Annulla</button><button className="primario">Salva</button></div>
    </form>
  )
}

export default function Fonti() {
  const { admin } = useAuth()
  const facette = useFacette()
  const [fonti, setFonti] = useState<Fonte[]>([])
  const [modifica, setModifica] = useState<string | null>(null)
  const [errore, setErrore] = useState('')

  const carica = () => api.fonti().then(setFonti).catch(e => setErrore(messaggio(e)))
  useEffect(() => { void carica() }, [])
  const conteggio = (id: string) => facette?.fonti.find(f => f.id === id)?.voci ?? 0

  async function elimina(f: Fonte) {
    if (!confirm(`Eliminare la fonte «${f.titolo}»? Possibile solo se non ha voci.`)) return
    try { await api.eliminaFonte(f.id); void aggiornaFacette(); void carica() } catch (e) { setErrore(messaggio(e)) }
  }
  function chiudi(salvata: boolean) { setModifica(null); if (salvata) { void aggiornaFacette(); void carica() } }

  return (
    <div>
      <div className="riga tra"><h1>Fonti</h1>{admin && modifica === null && <button onClick={() => setModifica('')}>Nuova fonte</button>}</div>
      {errore && <p className="errore">{errore}</p>}
      {modifica === '' && <Modulo iniziale={NUOVA} nuova chiudi={chiudi} />}
      {fonti.map(f => modifica === f.id
        ? <Modulo key={f.id} iniziale={f} nuova={false} chiudi={chiudi} />
        : (
          <div className="risultato" key={f.id}>
            <Link className="titolo" to={`/fonte/${encodeURIComponent(f.id)}`}>{f.titolo_it || f.titolo}</Link>
            {f.titolo_it && f.titolo_it !== f.titolo && <small> {f.titolo}</small>}
            <div className="meta">{TIPI_FONTE.find(t => t.id === f.tipo)?.nome} · {edizione(f.ruleset, true)}{f.livello ? ` · livello ${f.livello}` : ''} · {conteggio(f.id)} voci · <code>{f.id}</code></div>
            {f.note && <div className="estratto">{f.note}</div>}
            {admin && <div className="riga"><button onClick={() => setModifica(f.id)}>Modifica</button><Link className="bottone" to={`/nuova?fonte=${f.id}`}>Aggiungi voce</Link><button onClick={() => elimina(f)}>Elimina</button></div>}
          </div>
        ))}
    </div>
  )
}
