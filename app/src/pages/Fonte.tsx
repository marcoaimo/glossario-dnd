import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { nomeTipo, useFacette } from '../lib/facette'
import { messaggio } from '../lib/supabase'
import { TIPI_FONTE, edizione, type Facette, type Fonte, type VoceIndice } from '../lib/tipi'

/** oltre questa soglia una sottosezione mostra i figli chiusi («Mostri», «Incantesimi»…) */
const MOLTI_FIGLI = 25
/** fino a questo numero di voci i capitoli dell'indice partono aperti */
const FONTE_PICCOLA = 150

const norm = (s: string | null | undefined) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const vai = (id: string) => `/voce/${encodeURIComponent(id)}`

interface Albero {
  perId: Map<string, VoceIndice>
  figli: Map<string, VoceIndice[]>
  capitoli: VoceIndice[]
  /** radice unica saltata (es. «Spelljammer Academy» che contiene le quattro avventure) */
  radice: VoceIndice | null
  sciolte: VoceIndice[]
}

function costruisci(voci: VoceIndice[]): Albero {
  const perId = new Map(voci.map(v => [v.id, v]))
  const figli = new Map<string, VoceIndice[]>()
  const radici: VoceIndice[] = []
  const sciolte: VoceIndice[] = []
  for (const v of voci) {
    if (v.padre_id && perId.has(v.padre_id)) {
      const l = figli.get(v.padre_id) || []
      l.push(v); figli.set(v.padre_id, l)
    } else if (v.ordinata) radici.push(v)
    else sciolte.push(v)
  }
  const unica = radici.length === 1 && (figli.get(radici[0].id)?.length ?? 0) > 0 ? radici[0] : null
  return { perId, figli, capitoli: unica ? figli.get(unica.id)! : radici, radice: unica, sciolte }
}

/** tutte le voci contenute in una voce (figli, nipoti…) */
function discendenti(a: Albero, id: string): number {
  return (a.figli.get(id) || []).reduce((n, f) => n + 1 + discendenti(a, f.id), 0)
}

function antenati(a: Albero, id: string | null): Set<string> {
  const s = new Set<string>()
  for (let v = id ? a.perId.get(id) : undefined; v?.padre_id; v = a.perId.get(v.padre_id)) s.add(v.padre_id)
  return s
}

function Etichetta({ v, misti, facette }: { v: VoceIndice; misti: boolean; facette: Facette | null }) {
  return <>
    {misti && v.tipo !== 'sezione' && <span className="tipo-voce">{nomeTipo(facette, v.tipo)}</span>}
    {v.stato === 'estratta' && <span className="badge">solo EN</span>}
  </>
}

function Elenco({ voci, a, aperti, qui, facette }: { voci: VoceIndice[]; a: Albero; aperti: Set<string>; qui: string | null; facette: Facette | null }) {
  const misti = new Set(voci.map(v => v.tipo)).size > 1
  return (
    <ol className="indice">
      {voci.map(v => {
        const sotto = a.figli.get(v.id) || []
        return (
          <li key={v.id} id={`i-${v.id}`} className={v.id === qui ? 'qui' : undefined}>
            <Link to={vai(v.id)}>{v.titolo}</Link><Etichetta v={v} misti={misti} facette={facette} />
            {sotto.length > 0 && (sotto.length > MOLTI_FIGLI
              ? <details className="sottoindice" open={aperti.has(v.id)}><summary>{sotto.length} voci</summary><Elenco voci={sotto} a={a} aperti={aperti} qui={qui} facette={facette} /></details>
              : <Elenco voci={sotto} a={a} aperti={aperti} qui={qui} facette={facette} />)}
          </li>
        )
      })}
    </ol>
  )
}

export default function FontePagina() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const qui = params.get('da')
  const { admin } = useAuth()
  const facette = useFacette()
  const [fonte, setFonte] = useState<Fonte | null | undefined>(undefined)
  const [voci, setVoci] = useState<VoceIndice[] | null>(null)
  const [filtro, setFiltro] = useState('')
  const [errore, setErrore] = useState('')

  useEffect(() => {
    let vivo = true
    setFonte(undefined); setVoci(null); setErrore(''); setFiltro('')
    api.fonte(id).then(f => { if (vivo) setFonte(f) }).catch(e => { if (vivo) { setErrore(messaggio(e)); setFonte(null) } })
    api.indice(id).then(v => { if (vivo) setVoci(v) }).catch(e => { if (vivo) setErrore(messaggio(e)) })
    return () => { vivo = false }
  }, [id])

  const a = useMemo(() => costruisci(voci || []), [voci])
  const aperti = useMemo(() => { const s = antenati(a, qui); if (qui) s.add(qui); return s }, [a, qui])

  // arrivando da una voce («Indice»), porta in vista la voce nell'indice
  useEffect(() => {
    if (!voci || !qui) return
    const el = document.getElementById(`i-${qui}`)
    if (el) el.scrollIntoView({ block: 'center' })
  }, [voci, qui])

  const trovate = useMemo(() => {
    const f = norm(filtro.trim())
    if (f.length < 2 || !voci) return null
    return voci.filter(v => norm(v.titolo).includes(f) || norm(v.titolo_en).includes(f)).slice(0, 100)
  }, [filtro, voci])

  if (fonte === undefined && !errore) return <p className="muted">Caricamento…</p>
  if (!fonte) return <div><h2>Fonte non trovata</h2>{errore && <p className="errore">{errore}</p>}<p><Link to="/fonti">Torna alle fonti</Link></p></div>

  const titolo = fonte.titolo_it || fonte.titolo
  const totale = voci?.length ?? 0
  const piccola = totale <= FONTE_PICCOLA
  const percorsoDi = (v: VoceIndice) => {
    const nomi: string[] = []
    for (let p = v.padre_id ? a.perId.get(v.padre_id) : undefined; p && p !== a.radice; p = p.padre_id ? a.perId.get(p.padre_id) : undefined) nomi.unshift(p.titolo)
    return nomi.join(' › ')
  }
  const gruppi = new Map<string, VoceIndice[]>()
  for (const v of a.sciolte) { const l = gruppi.get(v.tipo) || []; l.push(v); gruppi.set(v.tipo, l) }

  return (
    <div>
      <div className="intestazione-voce">
        <div className="eyebrow">{TIPI_FONTE.find(t => t.id === fonte.tipo)?.nome} · {edizione(fonte.ruleset, true)}{fonte.livello ? ` · livello ${fonte.livello}` : ''}</div>
        <h1>{titolo}</h1>
        {fonte.titolo_it && fonte.titolo_it !== fonte.titolo && <div className="muted">{fonte.titolo}</div>}
      </div>
      {fonte.note && <p className="estratto">{fonte.note}</p>}
      <p className="meta">
        {voci ? `${totale} voci` : 'Caricamento…'}
        {fonte.url && <> · <a href={fonte.url} target="_blank" rel="noreferrer">originale</a></>}
        {' · '}<code>{fonte.id}</code>
      </p>
      <div className="azioni">
        <Link className="bottone" to={`/?fonte=${encodeURIComponent(fonte.id)}&ruleset=${fonte.ruleset}`}>Cerca in questa fonte</Link>
        {admin && <Link className="bottone" to={`/nuova?fonte=${encodeURIComponent(fonte.id)}`}>Aggiungi voce</Link>}
      </div>
      {errore && <p className="errore">{errore}</p>}

      {voci && totale > 0 && (
        <>
          <input type="search" className="filtro-indice" value={filtro} onChange={e => setFiltro(e.target.value)} placeholder={`Trova nell'indice di ${titolo}`} aria-label="Trova nell'indice" />
          {trovate ? (
            <div className="trovate">
              <p className="conteggio">{trovate.length === 100 ? 'Prime 100 voci' : `${trovate.length} ${trovate.length === 1 ? 'voce' : 'voci'}`}</p>
              {trovate.map(v => (
                <div className="risultato" key={v.id}>
                  <Link className="titolo" to={vai(v.id)}>{v.titolo}</Link>
                  {v.titolo_en && v.titolo_en !== v.titolo && <small> {v.titolo_en}</small>}
                  <div className="meta">{nomeTipo(facette, v.tipo)}{percorsoDi(v) && ` · ${percorsoDi(v)}`}</div>
                </div>
              ))}
            </div>
          ) : (
            <section aria-label="Indice">
              {a.capitoli.length > 0 && <h2 className="titolo-indice">Indice</h2>}
              {a.capitoli.map(c => {
                const sotto = a.figli.get(c.id) || []
                const n = discendenti(a, c.id)
                if (!sotto.length) return (
                  <div className={`capitolo foglia${c.id === qui ? ' qui' : ''}`} key={c.id} id={`i-${c.id}`}>
                    <Link to={vai(c.id)}>{c.titolo}</Link>
                    <Etichetta v={c} misti={c.tipo !== 'sezione'} facette={facette} />
                  </div>
                )
                return (
                  <details className={`capitolo${c.id === qui ? ' qui' : ''}`} key={c.id} id={`i-${c.id}`} open={piccola || aperti.has(c.id)}>
                    <summary><Link to={vai(c.id)}>{c.titolo}</Link><span className="conta">{n}</span></summary>
                    <Elenco voci={sotto} a={a} aperti={aperti} qui={qui} facette={facette} />
                  </details>
                )
              })}
              {gruppi.size > 0 && (
                <>
                  <h2 className="titolo-indice">{a.capitoli.length ? 'Altre voci' : 'Voci'}</h2>
                  {[...gruppi].sort(([x], [y]) => nomeTipo(facette, x, true).localeCompare(nomeTipo(facette, y, true), 'it')).map(([tipo, l]) => (
                    <details className="capitolo" key={tipo} open={!a.capitoli.length && gruppi.size === 1}>
                      <summary><span>{nomeTipo(facette, tipo, true)}</span><span className="conta">{l.length}</span></summary>
                      <Elenco voci={l} a={a} aperti={aperti} qui={qui} facette={facette} />
                    </details>
                  ))}
                </>
              )}
            </section>
          )}
        </>
      )}
      {voci && totale === 0 && <p className="muted">Nessuna voce in questa fonte.</p>}
    </div>
  )
}
