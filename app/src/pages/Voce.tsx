import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { aggiornaFacette, nomeFonte, nomeTipo, useFacette } from '../lib/facette'
import { messaggio } from '../lib/supabase'
import { Testo } from '../lib/testo'
import { BottoneCondividi, BottoneConfronta } from '../lib/ConfrontoUi'
import { TIPI_CONFRONTABILI } from '../lib/confronto'
import { CAMPI_INCANTESIMO, RARITA, STATI, edizione, livello, type VoceDettaglio } from '../lib/tipi'

function valore(v: unknown): string {
  if (Array.isArray(v)) return v.join(', ')
  if (typeof v === 'boolean') return v ? 'sì' : 'no'
  if (v && typeof v === 'object') return Object.entries(v as Record<string, unknown>).map(([k, x]) => `${k} ${valore(x)}`).join(' · ')
  return String(v ?? '')
}

export function righeDati(v: { tipo: string; dati: Record<string, unknown> }): [string, string][] {
  const d = v.dati || {}
  const out: [string, string][] = []
  if (v.tipo === 'incantesimo') {
    if (d.livello !== undefined && d.livello !== '') out.push(['Livello', livello(d.livello) + (d.scuola ? ` · ${d.scuola}` : '')])
    for (const [k, n] of [['tempo', 'Tempo di lancio'], ['gittata', 'Gittata'], ['componenti', 'Componenti'], ['durata', 'Durata']] as const)
      if (d[k]) out.push([n, String(d[k])])
    const note = [d.concentrazione && 'Concentrazione', d.rituale && 'Rituale'].filter(Boolean)
    if (note.length) out.push(['Note', note.join(' · ')])
    if (Array.isArray(d.classi) && d.classi.length) out.push(['Classi', d.classi.join(', ')])
  }
  if (v.tipo === 'oggetto-magico') {
    if (d.categoria) out.push(['Categoria', String(d.categoria)])
    if (Array.isArray(d.rarita) && d.rarita.length) out.push(['Rarità', d.rarita.map(r => RARITA.find(x => x.id === r)?.nome || r).join(' / ')])
    if (d.sintonia !== undefined) out.push(['Sintonia', d.sintonia ? `richiesta${d.sintonia_con ? ' ' + d.sintonia_con : ''}` : 'no'])
  }
  for (const [k, x] of Object.entries(d)) {
    if (v.tipo === 'incantesimo' && CAMPI_INCANTESIMO.includes(k)) continue
    if (v.tipo === 'mostro' && ['stats', 'gs', 'taglia', 'tipo_creatura'].includes(k)) continue
    if (v.tipo === 'oggetto-magico' && ['categoria', 'rarita', 'sintonia', 'sintonia_con', 'sintonia_classi'].includes(k)) continue
    if (x === '' || x === null || x === undefined) continue
    out.push([k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, ' '), valore(x)])
  }
  return out
}

const CARATTERISTICHE: [string, string][] = [['str', 'FOR'], ['dex', 'DES'], ['con', 'COS'], ['int', 'INT'], ['wis', 'SAG'], ['cha', 'CAR']]
const modificatore = (n: number) => { const m = Math.floor((n - 10) / 2); return m >= 0 ? `+${m}` : `−${-m}` }

/** Scheda del mostro da dati.stats: { ac, hp, hp_dice, speed?, abilities: { str…cha }, cr, xp, pb } */
export function SchedaMostro({ stats }: { stats: Record<string, unknown> }) {
  const ab = (stats.abilities || {}) as Record<string, number>
  const riga = (etichetta: string, valore: unknown) => valore === undefined || valore === null || valore === '' ? null : <div><dt>{etichetta}</dt><dd>{String(valore)}</dd></div>
  const gs = stats.cr !== undefined ? `${stats.cr}${stats.xp ? ` (${Number(stats.xp).toLocaleString('it-IT')} PE)` : ''}${stats.pb ? ` · bonus di competenza +${stats.pb}` : ''}` : undefined
  return (
    <div className="scheda-mostro">
      <dl className="dati">
        {riga('Classe Armatura', stats.ac)}
        {riga('Punti ferita', stats.hp !== undefined ? `${stats.hp}${stats.hp_dice ? ` (${stats.hp_dice})` : ''}` : undefined)}
        {riga('Velocità', stats.speed)}
        {riga('Sfida', gs)}
      </dl>
      {Object.keys(ab).length > 0 && (
        <table className="caratteristiche"><tbody>
          <tr>{CARATTERISTICHE.map(([k, n]) => <th key={k}>{n}</th>)}</tr>
          <tr>{CARATTERISTICHE.map(([k]) => <td key={k}>{ab[k] ?? '—'}{typeof ab[k] === 'number' && <small> ({modificatore(ab[k])})</small>}</td>)}</tr>
        </tbody></table>
      )}
    </div>
  )
}

/** Fonte › capitolo › … › padre. La radice che ripete il titolo della fonte (es. «Spelljammer Academy») non si mostra. */
function Briciole({ v }: { v: VoceDettaglio }) {
  const titoloFonte = v.fonte ? (v.fonte.titolo_it || v.fonte.titolo) : v.fonte_id
  const capitoli = (v.percorso ?? (v.padre ? [{ ...v.padre, tipo: 'sezione' }] : []))
    .filter((p, i) => !(i === 0 && v.fonte && (p.titolo === v.fonte.titolo || p.titolo === v.fonte.titolo_it)))
  return (
    <nav className="briciole" aria-label="Posizione nella fonte">
      <Link to={`/fonte/${encodeURIComponent(v.fonte_id)}?da=${encodeURIComponent(v.id)}`}>{titoloFonte}</Link>
      {capitoli.map(p => <span key={p.id}> › <Link to={`/voce/${encodeURIComponent(p.id)}`}>{p.titolo}</Link></span>)}
    </nav>
  )
}

export default function VocePagina() {
  const { id = '' } = useParams()
  const { admin } = useAuth()
  const facette = useFacette()
  const nav = useNavigate()
  const [v, setV] = useState<VoceDettaglio | null | undefined>(undefined)
  const [errore, setErrore] = useState('')

  useEffect(() => {
    let vivo = true
    setV(undefined); setErrore('')
    api.voce(id).then(x => { if (vivo) setV(x) }).catch(e => { if (vivo) { setErrore(messaggio(e)); setV(null) } })
    window.scrollTo(0, 0)
    return () => { vivo = false }
  }, [id])

  async function elimina() {
    if (!v || !confirm(`Eliminare «${v.titolo}»? La versione attuale resta nello storico.`)) return
    try { await api.eliminaVoce(v.id); void aggiornaFacette(); nav('/') } catch (e) { setErrore(messaggio(e)) }
  }

  if (v === undefined) return <p className="muted">Caricamento…</p>
  if (!v) return <div><h2>Voce non trovata</h2>{errore && <p className="errore">{errore}</p>}<p><Link to="/">Torna alla ricerca</Link></p></div>

  const dati = righeDati(v)
  return (
    <article>
      <div className="intestazione-voce">
        <div className="eyebrow">{v.fonte && <span className="edizione-voce">{edizione(v.fonte.ruleset, true)} · </span>}{v.tipo_nome || nomeTipo(facette, v.tipo)}</div>
        <Briciole v={v} />
        <h1>{v.titolo}</h1>
        {v.titolo_en && <div className="muted">{v.titolo_en}</div>}
        {v.stato !== 'rivista' && <span className="badge">{STATI.find(s => s.id === v.stato)?.nome}</span>}
        {TIPI_CONFRONTABILI.includes(v.tipo) && <div className="azioni compatte"><BottoneConfronta voce={{ id: v.id, titolo: v.titolo, tipo: v.tipo }} /></div>}
      </div>
      {v.tipo === 'mostro' && typeof v.dati?.stats === 'object' && v.dati.stats !== null && <SchedaMostro stats={v.dati.stats as Record<string, unknown>} />}
      {dati.length > 0 && <dl className="dati">{dati.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>}
      {v.testo ? <Testo md={v.testo} collegamenti={v.collegamenti} /> : <p className="muted">Testo italiano non ancora disponibile.</p>}
      {v.testo_en && (
        <details className="originale" open={!v.testo}>
          <summary>Testo originale (EN)</summary>
          <Testo md={v.testo_en} collegamenti={v.collegamenti} />
        </details>
      )}
      {(v.precedente || v.successiva) && (
        <nav className="sfoglia" aria-label="Sezioni">
          {v.precedente ? <Link to={`/voce/${encodeURIComponent(v.precedente.id)}`}>← {v.precedente.titolo}</Link> : <span />}
          <Link className="al-centro" to={`/fonte/${encodeURIComponent(v.fonte_id)}?da=${encodeURIComponent(v.id)}`}>Indice</Link>
          {v.successiva ? <Link to={`/voce/${encodeURIComponent(v.successiva.id)}`}>{v.successiva.titolo} →</Link> : <span />}
        </nav>
      )}
      {v.figli.length > 0 && (
        <section className="correlate"><h3>Contenuto</h3>
          <ul>{v.figli.map(f => <li key={f.id}><Link to={`/voce/${encodeURIComponent(f.id)}`}>{f.titolo}</Link></li>)}</ul>
        </section>
      )}
      {v.citata_da.length > 0 && (
        <section className="correlate"><h3>Citata in</h3>
          <p>{v.citata_da.map((c, i) => <span key={c.id}>{i > 0 && ' · '}<Link to={`/voce/${encodeURIComponent(c.id)}`}>{c.titolo}</Link></span>)}</p>
        </section>
      )}
      {(v.alias.length > 0 || v.tag.length > 0) && (
        <p className="muted">
          {v.alias.length > 0 && <>Anche: {v.alias.join(', ')}</>}
          {v.alias.length > 0 && v.tag.length > 0 && ' · '}
          {v.tag.length > 0 && <>Tag: {v.tag.map((t, i) => <span key={t}>{i > 0 && ', '}<Link to={`/?tag=${encodeURIComponent(t)}`}>{t}</Link></span>)}</>}
        </p>
      )}
      <p className="fonte">
        Fonte: <Link to={`/fonte/${encodeURIComponent(v.fonte_id)}`}>{v.fonte ? (v.fonte.titolo_it || v.fonte.titolo) : nomeFonte(facette, v.fonte_id)}</Link>
        {v.pagina && `, p. ${v.pagina}`}
        {v.origine && <> · <a href={v.origine} target="_blank" rel="noreferrer">originale</a></>}
        {' · '}<code>{v.id}</code>
        {v.aggiornata_il && ` · aggiornata il ${new Date(v.aggiornata_il).toLocaleDateString('it-IT')}`}
      </p>
      {errore && <p className="errore">{errore}</p>}
      <div className="azioni">
        <button onClick={() => history.length > 1 ? nav(-1) : nav('/')}>← Indietro</button>
        {v.tipo === 'incantesimo' && <Link className="bottone" to={`/carte?id=${encodeURIComponent(v.id)}`}>Carta da stampare</Link>}
        {admin && <Link className="bottone primario" to={`/voce/${encodeURIComponent(v.id)}/modifica`}>Modifica</Link>}
      </div>
      {admin && (
        <div className="azioni">
          <Link className="bottone" to={`/nuova?da=${encodeURIComponent(v.id)}`}>Duplica</Link>
          <Link className="bottone" to={`/voce/${encodeURIComponent(v.id)}/storico`}>Storico</Link>
          <BottoneCondividi etichetta="Condividi" />
          <button onClick={elimina}>Elimina</button>
        </div>
      )}
    </article>
  )
}
