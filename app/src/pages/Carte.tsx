import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { messaggio } from '../lib/supabase'
import { angolo, fogli, impagina, inizialeScuola, intestazioneHtml, livelloNumero, type Carta, type IncantesimoCarta, type Misuratore } from '../lib/carte'
import { leggiFiltri } from './Cerca'
import { BottoneCondividi } from '../lib/ConfrontoUi'

type Ordine = 'livello' | 'alfabetico' | 'ricerca'
type Sigla = 'scuola' | 'nessuna' | 'testo'

const PREF = 'glossario-carte'
function leggiPref(): { ordine: Ordine; sigla: Sigla; testo: string; taglio: boolean } {
  const base = { ordine: 'livello' as Ordine, sigla: 'scuola' as Sigla, testo: '', taglio: true }
  try { return { ...base, ...JSON.parse(localStorage.getItem(PREF) || '{}') } } catch { return base }
}

export function Cornice({ numero, sigla, parte, children }: { numero: string; sigla: string; parte?: string; children?: React.ReactNode }) {
  return (
    <>
      <i className="c-alto" /><i className="c-destra" /><i className="c-basso" /><i className="c-sinistra" />
      <span className="carta-angolo">{numero}</span>
      <span className="carta-sigla">{sigla}</span>
      <div className="carta-dentro">{children}</div>
      {parte && <span className="carta-parte">{parte}</span>}
    </>
  )
}

export function CartaVista({ c, sigla }: { c: Carta; sigla: string }) {
  return (
    <div className="carta">
      <Cornice numero={angolo(c.voce.dati || {})} sigla={sigla} parte={c.parti > 1 ? `${c.parte}/${c.parti}` : undefined}>
        <div className="carta-testa" dangerouslySetInnerHTML={{ __html: intestazioneHtml(c.voce, c.parte > 1) }} />
        <div className="carta-corpo" style={{ fontSize: `${c.pt}pt` }} dangerouslySetInnerHTML={{ __html: c.corpo }} />
      </Cornice>
    </div>
  )
}

async function caricaIncantesimi(params: URLSearchParams, avanza: (n: number) => void): Promise<IncantesimoCarta[]> {
  const scelti = params.get('id')
  let ids: string[]
  if (scelti) ids = scelti.split(',').map(s => s.trim()).filter(Boolean)
  else {
    // stessi filtri della ricerca, sempre e solo incantesimi
    const filtri = leggiFiltri(params)
    const q = params.get('q') || ''
    ids = []
    for (let scarto = 0; ; scarto += 200) {
      const r = await api.cerca(q, { ...filtri, tipo: 'incantesimo' }, 200, scarto)
      ids.push(...r.map(x => x.id))
      avanza(ids.length)
      if (r.length < 200 || ids.length >= (r[0]?.totale ?? 0)) break
    }
  }
  const per = new Map<string, IncantesimoCarta>()
  for (let i = 0; i < ids.length; i += 100) {
    for (const v of await api.vociComplete(ids.slice(i, i + 100))) if (v.tipo === 'incantesimo') per.set(v.id, v)
  }
  return ids.map(id => per.get(id)).filter((v): v is IncantesimoCarta => !!v)
}

export default function Carte() {
  const [params] = useSearchParams()
  const chiave = params.toString()
  const [voci, setVoci] = useState<IncantesimoCarta[] | null>(null)
  const [pezzi, setPezzi] = useState<Map<string, Carta[]> | null>(null)
  const [avanzamento, setAvanzamento] = useState('')
  const [errore, setErrore] = useState('')
  const [pref, setPref] = useState(leggiPref)
  const misura = useRef<HTMLDivElement>(null)

  function cambia(p: Partial<typeof pref>) {
    const n = { ...pref, ...p }
    setPref(n)
    try { localStorage.setItem(PREF, JSON.stringify(n)) } catch { /* niente */ }
  }

  // in stampa: A4 senza margini, solo le carte
  useEffect(() => {
    const stile = document.createElement('style')
    stile.textContent = '@page { size: A4 portrait; margin: 0 }'
    document.head.appendChild(stile)
    document.body.classList.add('stampa-carte')
    return () => { stile.remove(); document.body.classList.remove('stampa-carte') }
  }, [])

  useEffect(() => {
    let vivo = true
    setVoci(null); setPezzi(null); setErrore('')
    setAvanzamento('Cerco gli incantesimi…')
    caricaIncantesimi(params, n => { if (vivo) setAvanzamento(`Cerco gli incantesimi… ${n}`) })
      .then(v => { if (vivo) setVoci(v) })
      .catch(e => { if (vivo) setErrore(messaggio(e)) })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiave])

  // impaginazione: una carta di prova fuori schermo misura quanto testo entra
  useEffect(() => {
    if (!voci || !misura.current) return
    let vivo = true
    const el = misura.current
    const m: Misuratore = {
      carta: el,
      corpo: el.querySelector<HTMLElement>('.carta-corpo')!,
      intestazione: (v, seguito) => { el.querySelector<HTMLElement>('.carta-testa')!.innerHTML = intestazioneHtml(v, seguito) },
    }
    void (async () => {
      await document.fonts.ready
      const out = new Map<string, Carta[]>()
      for (let i = 0; i < voci.length; i++) {
        if (!vivo) return
        out.set(voci[i].id, impagina(voci[i], m))
        // ogni tanto si lascia respirare la pagina
        if (i % 25 === 24) { setAvanzamento(`Impagino… ${i + 1} di ${voci.length}`); await new Promise(r => setTimeout(r, 0)) }
      }
      if (vivo) { setPezzi(out); setAvanzamento('') }
    })()
    return () => { vivo = false }
  }, [voci])

  const carte = useMemo(() => {
    if (!voci || !pezzi) return []
    const ordinate = pref.ordine === 'ricerca' ? voci : [...voci].sort((a, b) => {
      if (pref.ordine === 'livello') {
        const d = (livelloNumero(a.dati) ?? 99) - (livelloNumero(b.dati) ?? 99)
        if (d) return d
      }
      return a.titolo.localeCompare(b.titolo, 'it')
    })
    return ordinate.flatMap(v => pezzi.get(v.id) || [])
  }, [voci, pezzi, pref.ordine])

  const sigla = (c: Carta) => pref.sigla === 'nessuna' ? '' : pref.sigla === 'testo' ? pref.testo : inizialeScuola(c.voce.dati || {})
  const lunghe = voci && pezzi ? voci.filter(v => (pezzi.get(v.id)?.length || 0) > 1).length : 0
  const ricerca = new URLSearchParams(params)
  ricerca.delete('id')
  if (!params.get('id')) ricerca.set('tipo', 'incantesimo')

  return (
    <div>
      <div className="carte-comandi">
        <h1>Carte degli incantesimi</h1>
        <p className="muted piccolo">
          {params.get('id') ? 'Gli incantesimi scelti' : <>Gli incantesimi della <Link to={`/?${ricerca.toString()}`}>ricerca</Link>, con gli stessi filtri</>}.
          {' '}Carte da 63 × 88 mm, nove per foglio A4.
        </p>
        <div className="griglia g3">
          <label className="campo">Ordine
            <select value={pref.ordine} onChange={e => cambia({ ordine: e.target.value as Ordine })}>
              <option value="livello">Per livello</option>
              <option value="alfabetico">Alfabetico</option>
              <option value="ricerca">Come la ricerca</option>
            </select>
          </label>
          <label className="campo">In basso a sinistra
            <select value={pref.sigla} onChange={e => cambia({ sigla: e.target.value as Sigla })}>
              <option value="scuola">Iniziale della scuola</option>
              <option value="testo">Testo a scelta</option>
              <option value="nessuna">Niente</option>
            </select>
          </label>
          {pref.sigla === 'testo' && <label className="campo">Testo<input value={pref.testo} maxLength={3} onChange={e => cambia({ testo: e.target.value })} /></label>}
        </div>
        <label className="spunta"><input type="checkbox" checked={pref.taglio} onChange={e => cambia({ taglio: e.target.checked })} />Linee di taglio</label>
        {errore && <p className="errore">{errore}</p>}
        {voci && pezzi && (
          <p className="conteggio">
            {voci.length} {voci.length === 1 ? 'incantesimo' : 'incantesimi'} · {carte.length} {carte.length === 1 ? 'carta' : 'carte'} · {fogli(carte).length} {fogli(carte).length === 1 ? 'foglio' : 'fogli'}
            {lunghe > 0 && ` · ${lunghe} ${lunghe === 1 ? 'continua' : 'continuano'} su più carte`}
          </p>
        )}
        {avanzamento && <p className="muted">{avanzamento}</p>}
        {voci && !voci.length && <p className="muted">Nessun incantesimo con questi filtri.</p>}
        <div className="azioni">
          <button className="primario" disabled={!carte.length} onClick={() => window.print()}>Stampa o salva PDF</button>
          <BottoneCondividi etichetta="Condividi queste carte" />
        </div>
        <p className="aiuto muted">Nella finestra di stampa: carta A4, margini «Nessuno», scala 100%, grafica di sfondo attiva.</p>
      </div>

      <div ref={misura} className="carta carta-misura" aria-hidden="true">
        <Cornice numero="" sigla=""><div className="carta-testa" /><div className="carta-corpo" /></Cornice>
      </div>

      <div className={`fogli${pref.taglio ? ' con-taglio' : ''}`}>
        {fogli(carte).map((f, i) => (
          <section className="foglio" key={i}>{f.map(c => <CartaVista key={c.chiave} c={c} sigla={sigla(c)} />)}</section>
        ))}
      </div>
    </div>
  )
}
