import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { aggiornaFacette, useFacette } from '../lib/facette'
import { messaggio } from '../lib/supabase'
import { Testo } from '../lib/testo'
import { CAMPI_INCANTESIMO, CLASSI, SCUOLE, STATI, edizione, livello, slug, type Voce } from '../lib/tipi'

const VUOTA: Voce = {
  id: '', fonte_id: '', tipo: 'regola', titolo: '', titolo_en: '', alias: [], tag: [], testo: '', testo_en: '',
  stato: 'tradotta', padre_id: null, ordine: null, pagina: '', origine: '', dati: {},
}

function pulisci(v: Voce): Voce {
  return {
    id: v.id, fonte_id: v.fonte_id, tipo: v.tipo, titolo: v.titolo, titolo_en: v.titolo_en, alias: v.alias, tag: v.tag,
    testo: v.testo, testo_en: v.testo_en, stato: v.stato, padre_id: v.padre_id, ordine: v.ordine, pagina: v.pagina,
    origine: v.origine, dati: v.dati,
  }
}
const lista = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean)
const nullo = (s: string | null) => (s && s.trim() ? s.trim() : null)

export default function ModificaVoce() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nuova = !id
  const nav = useNavigate()
  const facette = useFacette()
  const [v, setV] = useState<Voce | null>(nuova && !params.get('da') ? { ...VUOTA, fonte_id: params.get('fonte') || '', titolo: params.get('titolo') || '' } : null)
  const [alias, setAlias] = useState('')
  const [tag, setTag] = useState('')
  const [altriDati, setAltriDati] = useState('{}')
  const [idManuale, setIdManuale] = useState(!nuova)
  const [anteprima, setAnteprima] = useState(false)
  const [errore, setErrore] = useState('')
  const [salvo, setSalvo] = useState(false)

  useEffect(() => {
    const da = id || params.get('da')
    if (!da) return
    api.voce(da).then(x => {
      if (!x) { setErrore('Voce non trovata'); return }
      const base = pulisci(x)
      if (nuova) { base.id = ''; base.titolo = `${x.titolo} (copia)`; base.stato = 'tradotta' }
      setV(base)
    }).catch(e => setErrore(messaggio(e)))
  }, [id, nuova, params])

  useEffect(() => {
    if (!v) return
    setAlias(v.alias.join(', ')); setTag(v.tag.join(', '))
    const altri = Object.fromEntries(Object.entries(v.dati || {}).filter(([k]) => v.tipo !== 'incantesimo' || !CAMPI_INCANTESIMO.includes(k)))
    setAltriDati(JSON.stringify(altri, null, 2))
    // solo al caricamento
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v === null])

  // id proposto da fonte + titolo finché non lo modifichi a mano
  useEffect(() => {
    if (!v || idManuale || !nuova) return
    const proposto = v.fonte_id && v.titolo ? `${v.fonte_id}.${slug(v.titolo)}` : ''
    if (proposto !== v.id) setV({ ...v, id: proposto })
  }, [v, idManuale, nuova])

  if (!v) return errore ? <p className="errore">{errore}</p> : <p className="muted">Caricamento…</p>
  const voce = v
  const d = voce.dati || {}
  const set = (mod: Partial<Voce>) => setV({ ...voce, ...mod })
  const setDato = (k: string, x: unknown) => set({ dati: { ...d, [k]: x } })
  const classi = Array.isArray(d.classi) ? (d.classi as string[]) : []

  async function salva(e: React.FormEvent) {
    e.preventDefault()
    setErrore('')
    let extra: Record<string, unknown>
    try { extra = JSON.parse(altriDati || '{}'); if (typeof extra !== 'object' || Array.isArray(extra)) throw new Error() }
    catch { setErrore('«Altri dati» deve essere un oggetto JSON, per esempio {"rarità": "rara"}.'); return }
    const dati: Record<string, unknown> = { ...extra }
    if (voce.tipo === 'incantesimo') for (const k of CAMPI_INCANTESIMO) if (d[k] !== undefined && d[k] !== '') dati[k] = d[k]
    const riga: Voce = {
      ...voce, titolo: voce.titolo.trim(), titolo_en: nullo(voce.titolo_en), testo_en: nullo(voce.testo_en),
      pagina: nullo(voce.pagina), origine: nullo(voce.origine), padre_id: nullo(voce.padre_id),
      alias: lista(alias), tag: lista(tag), dati,
    }
    if (!riga.titolo || !riga.fonte_id || !riga.id) { setErrore('Titolo, fonte e id sono obbligatori.'); return }
    setSalvo(true)
    try {
      if (!nuova && id && riga.id !== id) await api.rinominaVoce(id, riga.id)
      await api.salvaVoce(riga, nuova)
      void aggiornaFacette()
      nav(`/voce/${encodeURIComponent(riga.id)}`, { replace: true })
    } catch (err) { setErrore(messaggio(err)) } finally { setSalvo(false) }
  }

  return (
    <form onSubmit={salva} className="modulo">
      <h1>{nuova ? 'Nuova voce' : `Modifica: ${voce.titolo}`}</h1>
      <div className="griglia">
        <label className="campo">Titolo italiano *<input required value={voce.titolo} onChange={e => set({ titolo: e.target.value })} /></label>
        <label className="campo">Titolo inglese<input value={voce.titolo_en || ''} onChange={e => set({ titolo_en: e.target.value })} /></label>
        <label className="campo">Fonte *
          <select required value={voce.fonte_id} onChange={e => set({ fonte_id: e.target.value })}>
            <option value="">—</option>
            {facette?.fonti.map(f => <option key={f.id} value={f.id}>{f.titolo_it || f.titolo} · {edizione(f.ruleset)}</option>)}
          </select>
        </label>
        <label className="campo">Tipo *
          <select value={voce.tipo} onChange={e => set({ tipo: e.target.value })}>
            {facette?.tipi.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </select>
        </label>
        <label className="campo">Id *
          <input required value={voce.id} pattern="[a-z0-9][a-z0-9\-]*\.[a-z0-9][a-z0-9.\-]*" title="fonte.nome-in-minuscolo"
            onChange={e => { setIdManuale(true); set({ id: e.target.value }) }} />
        </label>
        <label className="campo">Stato
          <select value={voce.stato} onChange={e => set({ stato: e.target.value as Voce['stato'] })}>
            {STATI.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
          </select>
        </label>
        <label className="campo">Altri nomi (virgole)<input value={alias} onChange={e => setAlias(e.target.value)} placeholder="forme al femminile, sinonimi" /></label>
        <label className="campo">Tag (virgole)<input value={tag} onChange={e => setTag(e.target.value)} /></label>
        <label className="campo">Voce padre (id)<input value={voce.padre_id || ''} onChange={e => set({ padre_id: e.target.value })} placeholder="es. p13.capitolo-2" /></label>
        <label className="campo">Ordine<input type="number" value={voce.ordine ?? ''} onChange={e => set({ ordine: e.target.value === '' ? null : Number(e.target.value) })} /></label>
        <label className="campo">Pagina<input value={voce.pagina || ''} onChange={e => set({ pagina: e.target.value })} /></label>
        <label className="campo">URL di origine<input value={voce.origine || ''} onChange={e => set({ origine: e.target.value })} /></label>
      </div>

      {voce.tipo === 'incantesimo' && (
        <fieldset className="riquadro"><legend>Incantesimo</legend>
          <div className="griglia g3">
            <label className="campo">Livello
              <select value={d.livello === undefined ? '' : String(d.livello)} onChange={e => setDato('livello', e.target.value === '' ? undefined : Number(e.target.value))}>
                <option value="">—</option>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(l => <option key={l} value={l}>{livello(l)}</option>)}
              </select>
            </label>
            <label className="campo">Scuola
              <select value={String(d.scuola || '')} onChange={e => setDato('scuola', e.target.value || undefined)}>
                <option value="">—</option>{SCUOLE.map(s => <option key={s}>{s}</option>)}
              </select>
            </label>
            {(['tempo', 'gittata', 'componenti', 'durata'] as const).map(k => (
              <label className="campo" key={k}>{k.charAt(0).toUpperCase() + k.slice(1)}<input value={String(d[k] || '')} onChange={e => setDato(k, e.target.value)} /></label>
            ))}
          </div>
          <div className="spunte">
            <label className="spunta"><input type="checkbox" checked={!!d.concentrazione} onChange={e => setDato('concentrazione', e.target.checked)} />Concentrazione</label>
            <label className="spunta"><input type="checkbox" checked={!!d.rituale} onChange={e => setDato('rituale', e.target.checked)} />Rituale</label>
          </div>
          <div className="spunte">
            {CLASSI.map(c => (
              <label className="spunta" key={c}><input type="checkbox" checked={classi.includes(c)}
                onChange={e => setDato('classi', e.target.checked ? [...classi, c] : classi.filter(x => x !== c))} />{c}</label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="riga tra"><b>Testo italiano</b><button type="button" onClick={() => setAnteprima(!anteprima)}>{anteprima ? 'Modifica testo' : 'Anteprima'}</button></div>
      {anteprima
        ? <div className="riquadro"><Testo md={voce.testo} /></div>
        : <textarea className="testo-md" rows={16} value={voce.testo} onChange={e => set({ testo: e.target.value })} />}
      <details className="aiuto"><summary>Come formattare il testo</summary>
        <p>Markdown: riga vuota = paragrafo, <code>- </code> elenco, <code>**grassetto**</code>, <code>## Titolo</code>, tabelle con <code>| a | b |</code>, <code>&gt;</code> testo da leggere ai giocatori. Collegamenti: <code>[[srd521.prono]]</code> o <code>[[srd521.prono|a terra]]</code>; funziona anche con il nome: <code>[[Prono]]</code>.</p>
      </details>
      <label className="campo">Testo originale (EN)<textarea rows={6} value={voce.testo_en || ''} onChange={e => set({ testo_en: e.target.value })} /></label>
      <label className="campo">Altri dati (JSON)<textarea rows={4} className="codice" value={altriDati} onChange={e => setAltriDati(e.target.value)} /></label>

      {errore && <p className="errore">{errore}</p>}
      <div className="azioni">
        <Link className="bottone" to={nuova ? '/' : `/voce/${encodeURIComponent(id!)}`}>Annulla</Link>
        <button className="primario" disabled={salvo}>{salvo ? 'Salvo…' : 'Salva'}</button>
      </div>
    </form>
  )
}
