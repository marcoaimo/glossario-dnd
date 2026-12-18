import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { BottoneCondividi } from '../lib/ConfrontoUi'
import { MASSIMO, confronto, migliori, nomiComuni, righeConfronto, rigaUguale, useConfronto, type Riga } from '../lib/confronto'
import { nomeTipo, useFacette } from '../lib/facette'
import { messaggio } from '../lib/supabase'
import { Testo } from '../lib/testo'
import type { Risultato, VoceDettaglio } from '../lib/tipi'

/** Vista affiancata di 2–4 voci (#/confronta?ids=a,b,c): dati, campi del testo e tratti, con differenze e valori migliori in evidenza */
export default function Confronta() {
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const facette = useFacette()
  const scelte = useConfronto()
  const ids = useMemo(() => (params.get('ids') || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, MASSIMO), [params])
  const [voci, setVoci] = useState<VoceDettaglio[]>([])
  const [carico, setCarico] = useState(false)
  const [errore, setErrore] = useState('')
  const [soloDifferenze, setSoloDifferenze] = useState(false)

  // senza ids nell'indirizzo si parte dalle voci scelte; con gli ids (link condiviso) le scelte diventano quelle
  useEffect(() => {
    if (!ids.length && scelte.length) setParams({ ids: scelte.map(s => s.id).join(',') }, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!ids.length) { setVoci([]); return }
    let vivo = true
    setCarico(true); setErrore('')
    Promise.all(ids.map(id => api.voce(id).catch(() => null)))
      .then(r => {
        if (!vivo) return
        const trovate = r.filter((v): v is VoceDettaglio => !!v)
        setVoci(trovate)
        if (trovate.length < ids.length) setErrore('Alcune voci non esistono più o non sono condivise con te.')
        confronto.imposta(trovate.map(v => ({ id: v.id, titolo: v.titolo, tipo: v.tipo })))
      })
      .catch(e => { if (vivo) setErrore(messaggio(e)) })
      .finally(() => { if (vivo) setCarico(false) })
    return () => { vivo = false }
  }, [ids])

  // le scelte cambiate altrove (es. «togli» dalla barra) aggiornano l'indirizzo; non all'apertura, quando vince l'indirizzo
  const primo = useRef(true)
  useEffect(() => {
    if (primo.current) { primo.current = false; return }
    const da = scelte.map(s => s.id).join(',')
    if (da && da !== ids.join(',')) setParams({ ids: da }, { replace: true })
    if (!da && ids.length) setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scelte])

  const righe = useMemo(() => righeConfronto(voci), [voci])
  const visibili = righe.filter(r => !soloDifferenze || !rigaUguale(r))
  const gruppi = [...new Set(visibili.map(r => r.gruppo))]
  const togli = (id: string) => confronto.togli(id)

  if (!ids.length && !scelte.length) return (
    <div>
      <h1>Confronto</h1>
      <p className="muted">Nessuna voce da confrontare. Apri una creatura, un incantesimo, un oggetto, una specie o un PNG e tocca <b>Confronta</b>, oppure usa il pulsante <b>+</b> nei risultati di ricerca. Puoi affiancare fino a {MASSIMO} voci.</p>
      <Aggiungi tipo={null} esclusi={[]} />
    </div>
  )

  return (
    <div className="confronto-pagina">
      <h1>Confronto</h1>
      <div className="riga tra">
        <label className="spunta"><input type="checkbox" checked={soloDifferenze} onChange={e => setSoloDifferenze(e.target.checked)} disabled={voci.length < 2} />Solo le differenze</label>
        <span className="azioni compatte">
          <button onClick={() => { void navigator.clipboard?.writeText(location.href) }} title="Copia il link a questo confronto (per chi ha già accesso)">Copia link</button>
          {voci.length > 0 && <BottoneCondividi etichetta="Condividi" />}
          <button onClick={() => { confronto.svuota(); nav('/confronta') }}>Svuota</button>
        </span>
      </div>
      {errore && <p className="avviso">{errore}</p>}
      {carico && !voci.length && <p className="muted">Carico…</p>}
      {voci.length === 1 && <p className="muted piccolo">Aggiungi almeno un'altra voce per vedere le differenze.</p>}
      {voci.length > 0 && (
        <div className="confronto-scorri">
          <table className="confronto" style={{ ['--colonne' as string]: voci.length }}>
            <thead>
              <tr>
                <th className="etichetta" />
                {voci.map(v => (
                  <th key={v.id} scope="col">
                    <Link to={`/voce/${encodeURIComponent(v.id)}`}>{v.titolo}</Link>
                    <small className="muted">{v.tipo_nome || nomeTipo(facette, v.tipo)}{v.fonte ? ` · ${v.fonte.ruleset}` : ''}</small>
                    <button className="togli" onClick={() => togli(v.id)} aria-label={`Togli ${v.titolo} dal confronto`}>×</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {gruppi.map(g => (
                <Fragment key={g}>
                  <tr className="gruppo"><th colSpan={voci.length + 1}>{g}</th></tr>
                  {visibili.filter(r => r.gruppo === g).map(r => <RigaConfronto key={g + r.etichetta} r={r} />)}
                </Fragment>
              ))}
              <tr className="gruppo"><th colSpan={voci.length + 1}>Testo</th></tr>
              <tr>
                <th className="etichetta">Testo completo</th>
                {voci.map(v => (
                  <td key={v.id}>
                    <details><summary>Mostra</summary>{v.testo ? <Testo md={v.testo} collegamenti={v.collegamenti} /> : <p className="muted">—</p>}</details>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      {voci.length > 0 && voci.length < MASSIMO && <Aggiungi tipo={voci[0].tipo} esclusi={voci.map(v => v.id)} />}
      <p className="muted piccolo">In grassetto con ▲ il valore più alto della riga; le righe uguali per tutte le voci sono in grigio; nei tratti, ✓ segna quelli in comune.</p>
    </div>
  )
}

function RigaConfronto({ r }: { r: Riga }) {
  const uguale = rigaUguale(r)
  const top = migliori(r)
  const comuni = nomiComuni(r)
  return (
    <tr className={uguale ? 'uguale' : 'diversa'}>
      <th className="etichetta" scope="row">{r.etichetta}</th>
      {r.celle.map((c, i) => (
        <td key={i} className={top.has(i) ? 'migliore' : ''}>
          {!c ? <span className="muted">—</span>
            : r.nomi ? <ul className="nomi">{r.nomi[i].map(n => <li key={n} className={comuni.has(n.toLowerCase()) ? 'comune' : ''}>{comuni.has(n.toLowerCase()) && '✓ '}{n}</li>)}</ul>
            : <>{top.has(i) && '▲ '}{c.testo}</>}
        </td>
      ))}
    </tr>
  )
}

/** Cerca una voce da aggiungere al confronto (dello stesso tipo della prima, se c'è) */
function Aggiungi({ tipo, esclusi }: { tipo: string | null; esclusi: string[] }) {
  const facette = useFacette()
  const [q, setQ] = useState('')
  const [trovate, setTrovate] = useState<Risultato[]>([])
  const [soloTipo, setSoloTipo] = useState(true)
  useEffect(() => {
    const testo = q.trim()
    if (testo.length < 2) { setTrovate([]); return }
    const t = window.setTimeout(() => {
      api.cerca(testo, soloTipo && tipo ? { tipo } : {}, 8).then(r => setTrovate(r.filter(x => !esclusi.includes(x.id)))).catch(() => setTrovate([]))
    }, 250)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, tipo, soloTipo, esclusi.join(',')])
  return (
    <section className="aggiungi-confronto">
      <h3>Aggiungi al confronto</h3>
      <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={tipo ? `Cerca: ${nomeTipo(facette, tipo).toLowerCase()}…` : 'Cerca una voce…'} aria-label="Cerca una voce da aggiungere" />
      {tipo && <label className="spunta"><input type="checkbox" checked={soloTipo} onChange={e => setSoloTipo(e.target.checked)} />Solo {nomeTipo(facette, tipo).toLowerCase()}</label>}
      {trovate.map(r => (
        <button key={r.id} className="voce-da-aggiungere" onClick={() => { confronto.aggiungi({ id: r.id, titolo: r.titolo, tipo: r.tipo }); setQ('') }}>
          + {r.titolo} <small className="muted">{nomeTipo(facette, r.tipo)} · {r.ruleset}</small>
        </button>
      ))}
    </section>
  )
}
