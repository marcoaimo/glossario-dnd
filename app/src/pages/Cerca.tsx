import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, type Filtri } from '../lib/api'
import { messaggio } from '../lib/supabase'
import { nomeFonte, nomeTipo, useFacette } from '../lib/facette'
import { Estratto } from '../lib/testo'
import { CLASSI, EDIZIONI, GRADI_SFIDA, RARITA, SCUOLE, STATI, TAGLIE, edizione, gsTesto, livello, type Risultato } from '../lib/tipi'
import { leggiDomanda, vettoreDomanda } from '../lib/significato'
import { BottoneCondividi, BottoneConfronta } from '../lib/ConfrontoUi'
import { TIPI_CONFRONTABILI } from '../lib/confronto'

const PAGINA = 30
const PREF_EDIZIONE = 'glossario-edizione'
const CHIAVI: (keyof Filtri)[] = ['ruleset', 'tipo', 'fonte', 'stato', 'tag', 'padre', 'livello', 'scuola', 'classe', 'concentrazione', 'rituale', 'ordine', 'solo_titolo',
  'categoria', 'rarita', 'sintonia', 'livello_pg', 'gs_min', 'gs_max', 'taglia', 'tipo_creatura']
/** filtri che valgono solo per un tipo di voce: si azzerano cambiando tipo */
const PER_TIPO = { livello: undefined, scuola: undefined, concentrazione: undefined, rituale: undefined, categoria: undefined, rarita: undefined,
  sintonia: undefined, gs_min: undefined, gs_max: undefined, taglia: undefined, tipo_creatura: undefined }
const nomeRarita = (r: string) => RARITA.find(x => x.id === r)?.nome.toLowerCase() || r

export function leggiFiltri(p: URLSearchParams): Filtri {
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
  const [capito, setCapito] = useState<string[]>([])
  const timer = useRef<number>(0)
  const vettore = useRef<{ q: string; testo: string; v: number[] } | null>(null)
  // filtri messi dalla lettura dell'ultima domanda: la domanda successiva li sostituisce
  const derivati = useRef<string[]>([])
  const servizio = facette?.servizio_vettori || ''
  // senza servizio configurato la ricerca per significato non c'è (un vecchio link «modo=significato» cerca per parole)
  const significato = params.get('modo') === 'significato' && !!servizio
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
    cercaPagina(0)
      .then(r => { if (vivo) setRisultati(r) })
      .catch(e => { if (vivo) setErrore(messaggio(e)) })
      .finally(() => { if (vivo) setCarico(false) })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiave, significato])

  function imposta(mod: Record<string, string | boolean | undefined>, sostituisci = false) {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(mod)) {
      if (v === undefined || v === '' || v === false) p.delete(k)
      else p.set(k, v === true ? '1' : v)
    }
    setParams(p, { replace: sostituisci })
  }

  // per significato: il vettore della domanda (calcolato nel browser) e poi la ricerca per somiglianza
  async function cercaPagina(scarto: number) {
    if (!significato || !q) return api.cerca(q, filtri, PAGINA, scarto)
    const testoVettore = leggiDomanda(q).perVettore(filtri)
    if (vettore.current?.testo !== testoVettore) {
      const v = await vettoreDomanda(testoVettore, servizio)
      vettore.current = { q, testo: testoVettore, v }
    }
    return api.cercaSignificato(vettore.current.v, q, filtri, PAGINA, scarto)
  }

  function scrivi(v: string) {
    setTesto(v)
    window.clearTimeout(timer.current)
    // per significato si cerca solo con Invio o «Cerca»: la domanda va letta intera
    if (!significato) timer.current = window.setTimeout(() => imposta({ q: v.trim() || undefined }, true), 300)
  }

  function invia() {
    window.clearTimeout(timer.current)
    const domanda = testo.trim()
    if (!significato || !domanda) { setCapito([]); imposta({ q: domanda || undefined }); return }
    // i filtri ricavati dalla domanda si aggiungono a quelli scelti, senza sostituirli
    const lettura = leggiDomanda(domanda)
    const nuovi: Record<string, string | undefined> = { q: domanda }
    for (const k of derivati.current) nuovi[k] = undefined
    const messi: string[] = []
    for (const [k, v] of Object.entries(lettura.filtri)) {
      if (filtri[k as keyof Filtri] === undefined || derivati.current.includes(k)) { nuovi[k] = v as string; messi.push(k) }
    }
    // cambiando tipo di voce, i filtri propri del tipo precedente non valgono più
    if (nuovi.tipo && nuovi.tipo !== filtri.tipo) for (const k of Object.keys(PER_TIPO)) if (!messi.includes(k)) nuovi[k] = undefined
    derivati.current = messi
    setCapito(lettura.capito)
    imposta(nuovi)
  }

  function cambiaModo(m: boolean) {
    setCapito([]); vettore.current = null
    const via = Object.fromEntries(derivati.current.map(k => [k, undefined]))
    derivati.current = []
    imposta({ ...via, modo: m ? 'significato' : undefined, q: undefined })
    setTesto('')
  }

  async function altri() {
    setCarico(true)
    try { const r = await cercaPagina(risultati.length); setRisultati(x => [...x, ...r]) }
    catch (e) { setErrore(messaggio(e)) } finally { setCarico(false) }
  }

  const totale = risultati[0]?.totale ?? 0
  const incantesimi = filtri.tipo === 'incantesimo'
  const oggetti = filtri.tipo === 'oggetto-magico'
  const mostri = filtri.tipo === 'mostro'
  const senzaVettori = significato && facette?.vettori === 0
  const tagDisponibili = facette?.tag ?? []

  return (
    <div>
      {!!servizio && (
        <div className="modi" role="group" aria-label="Modo di ricerca">
          <button type="button" className={!significato ? 'attiva' : ''} aria-pressed={!significato} onClick={() => cambiaModo(false)}>Per parole</button>
          <button type="button" className={significato ? 'attiva' : ''} aria-pressed={significato} onClick={() => cambiaModo(true)}>Per significato</button>
        </div>
      )}
      <form className="barra-ricerca" onSubmit={e => { e.preventDefault(); invia() }}>
        <input type="search" value={testo} onChange={e => scrivi(e.target.value)} autoFocus aria-label="Cerca nel glossario"
          placeholder={significato ? 'Descrivi cosa ti serve: un oggetto per un ladro di livello 5…' : 'Cerca: prono, afferrare, palla di fuoco, grappled…'} />
        <button className="primario">Cerca</button>
      </form>
      {significato && (senzaVettori
        ? <p className="avviso">La ricerca per significato non è ancora pronta: i vettori delle voci non sono stati calcolati (<code>node tools/vettori.mjs</code>).</p>
        : <p className="muted piccolo">Scrivi una richiesta in italiano: trova le voci più vicine al senso, anche senza le stesse parole. Tipo, classe, livello e rarità diventano filtri.</p>)}
      {significato && capito.length > 0 && <p className="capito">Ho capito: {capito.join(' · ')}</p>}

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
            <select value={filtri.tipo || ''} onChange={e => imposta({ tipo: e.target.value, ...PER_TIPO })}>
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
              {mostri && <option value="gs">Grado di sfida</option>}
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
        {oggetti && (
          <div className="griglia g3">
            <label className="campo">Categoria
              <select value={filtri.categoria || ''} onChange={e => imposta({ categoria: e.target.value })}>
                <option value="">Tutte</option>{facette?.categorie?.map(c => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="campo">Rarità
              <select value={filtri.rarita || ''} onChange={e => imposta({ rarita: e.target.value })}>
                <option value="">Tutte</option>{RARITA.map(r => <option key={r.id} value={r.id}>{r.nome}</option>)}
              </select>
            </label>
            <label className="campo">Adatti al livello
              <select value={filtri.livello_pg || ''} onChange={e => imposta({ livello_pg: e.target.value })}>
                <option value="">Qualsiasi</option>{Array.from({ length: 20 }, (_, i) => i + 1).map(l => <option key={l} value={l}>{l}° livello</option>)}
              </select>
            </label>
            <label className="campo">Utilizzabili da
              <select value={filtri.classe || ''} onChange={e => imposta({ classe: e.target.value })}>
                <option value="">Qualsiasi classe</option>{CLASSI.map(s => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="campo">Sintonia
              <select value={filtri.sintonia || ''} onChange={e => imposta({ sintonia: e.target.value })}>
                <option value="">Indifferente</option><option value="no">Senza sintonia</option><option value="si">Richiede sintonia</option>
              </select>
            </label>
          </div>
        )}
        {mostri && (
          <div className="griglia g3">
            <label className="campo">GS da
              <select value={filtri.gs_min || ''} onChange={e => imposta({ gs_min: e.target.value })}>
                <option value="">—</option>{GRADI_SFIDA.map(g => <option key={g}>{g}</option>)}
              </select>
            </label>
            <label className="campo">GS fino a
              <select value={filtri.gs_max || ''} onChange={e => imposta({ gs_max: e.target.value })}>
                <option value="">—</option>{GRADI_SFIDA.map(g => <option key={g}>{g}</option>)}
              </select>
            </label>
            <label className="campo">Taglia
              <select value={filtri.taglia || ''} onChange={e => imposta({ taglia: e.target.value })}>
                <option value="">Tutte</option>{TAGLIE.map(s => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="campo">Tipo di creatura
              <select value={filtri.tipo_creatura || ''} onChange={e => imposta({ tipo_creatura: e.target.value })}>
                <option value="">Tutti</option>{facette?.tipi_creatura?.map(s => <option key={s}>{s}</option>)}
              </select>
            </label>
          </div>
        )}
        {attivi > 0 && <button type="button" onClick={() => { setCapito([]); setParams(q ? { q, ...(significato ? { modo: 'significato' } : {}) } : (significato ? { modo: 'significato' } : {})) }}>Azzera filtri</button>}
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
            <span>{carico && !risultati.length ? 'Cerco…' : significato && q ? `le ${Math.min(totale, 200)} voci più vicine` : `${totale} ${totale === 1 ? 'voce' : 'voci'}`}</span>
            {filtri.fonte && <Link to={`/fonte/${encodeURIComponent(filtri.fonte)}`}>Indice di {nomeFonte(facette, filtri.fonte)} →</Link>}
            {incantesimi && totale > 0 && !significato && <Link to={`/carte?${chiave}`}>Carte da stampare →</Link>}
          </p>
          {totale > 0 && !significato && <div className="azioni compatte"><BottoneCondividi etichetta="Condividi questa ricerca" /></div>}
          {!carico && !risultati.length && <p className="muted">Nessuna voce. Prova a togliere un filtro o a cercare il nome inglese.</p>}
          {risultati.map(r => (
            <div className="risultato" key={r.id}>
              {TIPI_CONFRONTABILI.includes(r.tipo) && <BottoneConfronta compatto voce={{ id: r.id, titolo: r.titolo, tipo: r.tipo }} />}
              <Link to={`/voce/${encodeURIComponent(r.id)}`} className="titolo">{r.titolo}</Link>
              {r.titolo_en && r.titolo_en !== r.titolo && <small> {r.titolo_en}</small>}
              {r.ruleset && !filtri.ruleset && <span className="badge edizione">{edizione(r.ruleset)}</span>}
              {r.stato !== 'rivista' && <span className="badge">{r.stato === 'estratta' ? 'solo EN' : 'da rivedere'}</span>}
              <div className="meta">
                {nomeTipo(facette, r.tipo)}
                {r.tipo === 'incantesimo' && r.dati?.livello !== undefined && ` · ${livello(r.dati.livello)}${r.dati.scuola ? ' · ' + r.dati.scuola : ''}`}
                {r.tipo === 'oggetto-magico' && !!r.dati?.categoria && ` · ${r.dati.categoria}${Array.isArray(r.dati.rarita) ? ', ' + r.dati.rarita.map(nomeRarita).join(' / ') : ''}${r.dati.sintonia ? ' · sintonia' + (r.dati.sintonia_con ? ' ' + r.dati.sintonia_con : '') : ''}`}
                {r.tipo === 'mostro' && r.dati?.gs !== undefined && ` · GS ${gsTesto(r.dati.gs as number)}${r.dati.taglia ? ` · ${r.dati.tipo_creatura || ''} ${r.dati.taglia}` : ''}`}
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
