import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { aggiornaFacette, useFacette } from '../lib/facette'
import { messaggio } from '../lib/supabase'
import type { Chiave, Profilo } from '../lib/tipi'

function Utenti() {
  const { sessione } = useAuth()
  const [utenti, setUtenti] = useState<Profilo[]>([])
  const [errore, setErrore] = useState('')
  const carica = () => api.profili().then(setUtenti).catch(e => setErrore(messaggio(e)))
  useEffect(() => { void carica() }, [])
  async function ruolo(u: Profilo, r: string) {
    try { await api.impostaRuolo(u.user_id, (r || null) as Profilo['ruolo']); void carica() } catch (e) { setErrore(messaggio(e)) }
  }
  return (
    <section className="riquadro">
      <h2>Utenti</h2>
      <p className="muted">Invita i giocatori da Supabase (Authentication → Users → Invite user), poi assegna qui il ruolo. Senza ruolo non vedono nulla.</p>
      {errore && <p className="errore">{errore}</p>}
      {utenti.map(u => (
        <div className="riga tra elenco" key={u.user_id}>
          <div><b>{u.nome || u.email}</b><br /><small className="muted">{u.email}</small></div>
          <select value={u.ruolo || ''} disabled={u.user_id === sessione?.user.id} onChange={e => ruolo(u, e.target.value)} aria-label={`Ruolo di ${u.email}`}>
            <option value="">In attesa (nessun accesso)</option>
            <option value="lettore">Lettore</option>
            <option value="admin">Admin</option>
          </select>
        </div>
      ))}
    </section>
  )
}

function Chiavi() {
  const [chiavi, setChiavi] = useState<Chiave[]>([])
  const [nome, setNome] = useState('')
  const [creata, setCreata] = useState('')
  const [errore, setErrore] = useState('')
  const carica = () => api.chiavi().then(setChiavi).catch(e => setErrore(messaggio(e)))
  useEffect(() => { void carica() }, [])
  async function crea(e: React.FormEvent) {
    e.preventDefault()
    try { setCreata(await api.creaChiave(nome.trim())); setNome(''); void carica() } catch (err) { setErrore(messaggio(err)) }
  }
  async function revoca(c: Chiave) {
    if (!confirm(`Revocare la chiave «${c.nome}»? Lo strumento che la usa smetterà di leggere il glossario.`)) return
    try { await api.revocaChiave(c.id); void carica() } catch (e) { setErrore(messaggio(e)) }
  }
  return (
    <section className="riquadro">
      <h2>Chiavi degli strumenti</h2>
      <p className="muted">Una chiave per strumento (scheda Kindle, tamagotchi…): permette solo la lettura, senza login. Si vede una volta sola alla creazione.</p>
      <form className="riga" onSubmit={crea}><input required value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome dello strumento" /><button>Crea chiave</button></form>
      {creata && <div className="avviso"><b>Copia ora questa chiave:</b><br /><code className="chiave">{creata}</code><br /><button onClick={() => { void navigator.clipboard?.writeText(creata) }}>Copia</button> <button onClick={() => setCreata('')}>Fatto</button></div>}
      {errore && <p className="errore">{errore}</p>}
      {chiavi.map(c => (
        <div className="riga tra elenco" key={c.id}>
          <div><b>{c.nome}</b> <code>{c.prefisso}…</code><br />
            <small className="muted">creata il {new Date(c.creata_il).toLocaleDateString('it-IT')}{c.ultimo_uso ? ` · usata il ${new Date(c.ultimo_uso).toLocaleDateString('it-IT')}` : ' · mai usata'}</small></div>
          {c.revocata_il ? <span className="badge">revocata</span> : <button onClick={() => revoca(c)}>Revoca</button>}
        </div>
      ))}
    </section>
  )
}

function ImportExport() {
  const facette = useFacette()
  const [testo, setTesto] = useState('')
  const [sovrascrivi, setSovrascrivi] = useState(false)
  const [esito, setEsito] = useState('')
  const [fonte, setFonte] = useState('')
  async function importa() {
    setEsito('')
    let voci: unknown
    try { voci = JSON.parse(testo) } catch { setEsito('Il testo non è JSON valido.'); return }
    if (!Array.isArray(voci)) voci = (voci as { voci?: unknown[] }).voci
    if (!Array.isArray(voci)) { setEsito('Serve un array di voci, o un oggetto con la proprietà "voci".'); return }
    try { const r = await api.importa(voci, sovrascrivi); setEsito(`Nuove ${r.nuove}, aggiornate ${r.aggiornate}, saltate perché già riviste ${r.saltate}.`); void aggiornaFacette() }
    catch (e) { setEsito(messaggio(e)) }
  }
  async function leggiFile(f: File | undefined) { if (f) setTesto(await f.text()) }
  async function esporta() {
    try {
      const voci = await api.esporta(fonte)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ fonte, esportato_il: new Date().toISOString(), voci }, null, 1)], { type: 'application/json' }))
      a.download = `glossario-${fonte}-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
    } catch (e) { setEsito(messaggio(e)) }
  }
  return (
    <section className="riquadro">
      <h2>Importa ed esporta</h2>
      <p className="muted">Import in blocco: array JSON di voci (stessi campi della tabella <code>voci</code>). Le voci con lo stesso id vengono aggiornate; quelle già «riviste» restano intatte se non spunti l'opzione.</p>
      <input type="file" accept=".json,application/json" onChange={e => leggiFile(e.target.files?.[0])} />
      <textarea rows={5} className="codice" value={testo} onChange={e => setTesto(e.target.value)} placeholder='[{"id":"phb24.dardo-incantato","fonte_id":"phb24","tipo":"incantesimo","titolo":"Dardo incantato", …}]' />
      <label className="spunta"><input type="checkbox" checked={sovrascrivi} onChange={e => setSovrascrivi(e.target.checked)} />Sovrascrivi anche le voci riviste</label>
      <div className="azioni"><button className="primario" onClick={importa} disabled={!testo}>Importa</button></div>
      <div className="riga">
        <select value={fonte} onChange={e => setFonte(e.target.value)}><option value="">Fonte da esportare…</option>{facette?.fonti.map(f => <option key={f.id} value={f.id}>{f.titolo_it || f.titolo} ({f.voci})</option>)}</select>
        <button onClick={esporta} disabled={!fonte}>Esporta JSON</button>
      </div>
      {esito && <p className="avviso">{esito}</p>}
    </section>
  )
}

export default function Gestione() {
  return (<div><h1>Gestione</h1><Utenti /><Chiavi /><ImportExport /></div>)
}
