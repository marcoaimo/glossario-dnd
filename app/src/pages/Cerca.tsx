import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, type Filtri } from '../lib/api'
import { messaggio } from '../lib/supabase'
import { nomeFonte, nomeTipo, useFacette } from '../lib/facette'
import { Estratto } from '../lib/testo'
import { CLASSI, EDIZIONI, SCUOLE, STATI, edizione, livello, type Risultato } from '../lib/tipi'

const PAGINA = 30
const PREF_EDIZIONE = 'glossario-edizione'
const CHIAVI: (keyof Filtri)[] = ['ruleset', 'tipo', 'fonte', 'stato', 'tag', 'padre', 'livello', 'scuola', 'classe', 'concentrazione', 'rituale', 'ordine', 'solo_titolo']

function leggiFiltri(p: URLSearchParams): Filtri {
  const f: Record<string, unknown> = {}
  for (const k of CHIAVI) {
    const v = p.get(k)
    if (v === null || v === '') continue
    f[k] = k === 'concentrazione' || k === 'rituale' || k === 'solo_titolo' ? v === '1' : v
  }
  return f as Filtri
}

export default function Cerca() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''
  const filtri = leggiFiltri(params)
  const chiave = params.toString()
  const facette = useFacette()
  const [testo, setTesto] = useState(q)
  const [risultati, setRisultati] = useState<Risultato[]>([])
  const [carico, setCarico] = useState(false)
  const [errore, setErrore] = useState('')
  const [aperti, setAperti] = useState(false)
  const timer = useRef<number>(0)
  const attivi = CHIAVI.filter(k => k !== 'ordine' && k !== 'ruleset' && filtri[k] !== undefined).length
  const vuoto = !q && attivi === 0

  useEffect(() => { setTesto(q) }, [q])

  // l'edizione scelta l'ultima volta resta come filtro predefinito, anche tornando su «Cerca»
  useEffect(() => {
    let pref = ''
    try { pref = localStorage.getItem(PREF_EDIZIONE) || '' } catch { /* niente */ }
    if (pref && !params.has('ruleset')) { const p = new URLSearchParams(params); p.set('ruleset', pref); setParams(p, { replace: true }) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiave])

  function scegliEdizione(r: string) {
    try { if (r) localStorage.setItem(PREF_EDIZIONE, r); else localStorage.removeItem(PREF_EDIZIONE) } catch { /* niente */ }
    imposta({ ruleset: r || undefined })
  }

  useEffect(() => {
    if (vuoto) { setRisultati([]); return }
    let vivo = true
    setCarico(true); setErrore('')
    api.cerca(q, filtri, PAGINA, 0)
      .then(r => { if (vivo) setRisultati(r) })
      .catch(e => { if (vivo) setErrore(messaggio(e)) })
      .finally(() => { if (vivo) setCarico(false) })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiave])

  function imposta(mod: Record<string, string | boolean | undefined>, sostituisci = false) {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(mod)) {
      if (v === undefined || v === '' || v === false) p.delete(k)
      else p.set(k, v === true ? '1' : v)
    }
    setParams(p, { replace: sostituisci })
  }

  function scrivi(v: string) {
    setTesto(v)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => imposta({ q: v.trim() || undefined }, true), 300)
  }

  async function altri() {
    setCarico(true)
    try { const r = await api.cerca(q, filtri, PAGINA, risultati.length); setRisultati(x => [...x, ...r]) }
    catch (e) { setErrore(messaggio(e)) } finally { setCarico(false) }
  }

  const totale = risultati[0]?.totale ?? 0
  const incantesimi = filtri.tipo === 'incantesimo'
  const tagDisponibili = facette?.tag ?? []

  return (
    <div>
      <form className="barra-ricerca" onSubmit={e => { e.preventDefault(); window.clearTimeout(timer.current); imposta({ q: testo.trim() || undefined }) }}>
        <input type="search" value={testo} onChange={e => scrivi(e.target.value)} placeholder="Cerca: prono, afferrare, palla di fuoco, grappled…" autoFocus aria-label="Cerca nel glossario" />
        <button className="primario">Cerca</button>
      </form>

      <div className="edizioni" role="group" aria-label="Edizione delle regole">
        {[{ id: '', nome: 'Tutte le regole' }, ...EDIZIONI].map(e => (
          <button key={e.id} type="button" className={(filtri.ruleset || '') === e.id ? 'attiva' : ''} aria-pressed={(filtri.ruleset || '') === e.id}
            onClick={() => scegliEdizione(e.id)}>{e.nome}</button>
        ))}
      </div>

      <details className="filtri" open={aperti || attivi > 0} onToggle={e => setAperti((e.target as HTMLDetailsElement).open)}>
        <summary>Filtri{attivi ? ` (${attivi} attivi)` : ''}</summary>
        <div className="griglia">
          <label className="campo">Tipo
            <select value={filtri.tipo || ''} onChange={e => imposta({ tipo: e.target.value, livello: undefined, scuola: undefined, classe: undefined, concentrazione: undefined, rituale: undefined })}>
              <option value="">Tutti</option>
              {facette?.tipi.filter(t => t.voci > 0).map(t => <option key={t.id} value={t.id}>{t.plurale} ({t.voci})</option>)}
            </select>
          </label>
          <label className="campo">Fonte
            <select value={filtri.fonte || ''} onChange={e => imposta({ fonte: e.target.value, padre: undefined })}>
              <option value="">Tutte</option>
              {facette?.fonti.filter(f => !filtri.ruleset || f.ruleset === filtri.ruleset).map(f => <option key={f.id} value={f.id}>{f.titolo_it || f.titolo} · {edizione(f.ruleset)} ({f.voci})</option>)}
            </select>
          </label>
          <label className="campo">Tag
            <select value={filtri.tag || ''} onChange={e => imposta({ tag: e.target.value })}>
              <option value="">Tutti</option>
              {tagDisponibili.map(t => <option key={t.tag} value={t.tag}>{t.tag} ({t.voci})</option>)}
            </select>
          </label>
          <label className="campo">Traduzione
            <select value={filtri.stato || ''} onChange={e => imposta({ stato: e.target.value })}>
              <option value="">Tutte</option>
              {STATI.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </label>
          <label className="campo">Ordine
            <select value={filtri.ordine || ''} onChange={e => imposta({ ordine: e.target.value })}>
              <option value="">{q ? 'Rilevanza' : 'Alfabetico'}</option>
              <option value="alfabetico">Alfabetico</option>
              <option value="lettura">Ordine di lettura</option>
            </select>
          </label>
          <label className="spunta"><input type="checkbox" checked={!!filtri.solo_titolo} onChange={e => imposta({ solo_titolo: e.target.checked })} />Solo nei titoli</label>
        </div>
        {incantesimi && (
          <div className="griglia g3">
            <label className="campo">Livello
              <select value={filtri.livello || ''} onChange={e => imposta({ livello: e.target.value })}>
                <option value="">Tutti</option>
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(l => <option key={l} value={l}>{livello(l)}</option>)}
              </select>
            </label>
            <label className="campo">Scuola
              <select value={filtri.scuola || ''} onChange={e => imposta({ scuola: e.target.value })}>
                <option value="">Tutte</option>{SCUOLE.map(s => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="campo">Classe
              <select value={filtri.classe || ''} onChange={e => imposta({ classe: e.target.value })}>
                <option value="">Tutte</option>{CLASSI.map(s => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="spunta"><input type="checkbox" checked={!!filtri.concentrazione} onChange={e => imposta({ concentrazione: e.target.checked })} />Concentrazione</label>
            <label className="spunta"><input type="checkbox" checked={!!filtri.rituale} onChange={e => imposta({ rituale: e.target.checked })} />Rituale</label>
          </div>
        )}
        {attivi > 0 && <button type="button" onClick={() => setParams(q ? { q } : {})}>Azzera filtri</button>}
      </details>

      {errore && <p className="errore">{errore}</p>}

      {vuoto ? (
        <>
          <p className="conteggio">{facette ? (filtri.ruleset ? `${facette.edizioni?.find(e => e.ruleset === filtri.ruleset)?.voci ?? 0} voci ${edizione(filtri.ruleset, true)} su ${facette.totale}` : `${facette.totale} voci`) : 'Caricamento…'} · scegli un tipo o cerca</p>
          <div className="categorie">
            {facette?.tipi.filter(t => t.voci > 0).map(t => (
              <button key={t.id} onClick={() => imposta({ tipo: t.id })}><span>{t.plurale}</span>{!filtri.ruleset && <b>{t.voci}</b>}</button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="conteggio riga tra">
            <span>{carico && !risultati.length ? 'Cerco…' : `${totale} ${totale === 1 ? 'voce' : 'voci'}`}</span>
            {filtri.fonte && <Link to={`/fonte/${encodeURIComponent(filtri.fonte)}`}>Indice di {nomeFonte(facette, filtri.fonte)} →</Link>}
          </p>
          {!carico && !risultati.length && <p className="muted">Nessuna voce. Prova a togliere un filtro o a cercare il nome inglese.</p>}
          {risultati.map(r => (
            <div className="risultato" key={r.id}>
              <Link to={`/voce/${encodeURIComponent(r.id)}`} className="titolo">{r.titolo}</Link>
              {r.titolo_en && r.titolo_en !== r.titolo && <small> {r.titolo_en}</small>}
              {r.ruleset && !filtri.ruleset && <span className="badge edizione">{edizione(r.ruleset)}</span>}
              {r.stato !== 'rivista' && <span className="badge">{r.stato === 'estratta' ? 'solo EN' : 'da rivedere'}</span>}
              <div className="meta">
                {nomeTipo(facette, r.tipo)}
                {r.tipo === 'incantesimo' && r.dati?.livello !== undefined && ` · ${livello(r.dati.livello)}${r.dati.scuola ? ' · ' + r.dati.scuola : ''}`}
                {' · '}{nomeFonte(facette, r.fonte_id)}
              </div>
              <Estratto md={r.estratto} />
            </div>
          ))}
          {risultati.length < totale && <div className="azioni"><button onClick={altri} disabled={carico}>Mostra altre ({totale - risultati.length} restanti)</button></div>}
        </>
      )}
    </div>
  )
}
