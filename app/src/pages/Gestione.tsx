import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { aggiornaFacette, useFacette } from '../lib/facette'
import { messaggio } from '../lib/supabase'
import type { Chiave, Invito, Profilo } from '../lib/tipi'

const SCADENZE = [{ giorni: 7, nome: '1 settimana' }, { giorni: 30, nome: '1 mese' }, { giorni: 90, nome: '3 mesi' }, { giorni: 0, nome: 'Non scade' }]
const data = (s: string) => new Date(s).toLocaleDateString('it-IT')
const linkInvito = (token: string) => `${location.origin}${location.pathname}#/invito/${token}`

function statoInvito(i: Invito) {
  if (i.revocato_il) return 'revocato'
  if (i.scade_il && new Date(i.scade_il) < new Date()) return 'scaduto'
  if (i.max_usi !== null && i.usi >= i.max_usi) return 'esaurito'
  return null
}

function Inviti({ utenti, aggiorna }: { utenti: Profilo[]; aggiorna: () => void }) {
  const [inviti, setInviti] = useState<Invito[]>([])
  const [nome, setNome] = useState('')
  const [giorni, setGiorni] = useState(30)
  const [usi, setUsi] = useState('')
  const [creato, setCreato] = useState('')
  const [copiato, setCopiato] = useState(false)
  const [errore, setErrore] = useState('')
  const carica = () => api.inviti().then(setInviti).catch(e => setErrore(messaggio(e)))
  useEffect(() => { void carica() }, [])

  async function crea(e: React.FormEvent) {
    e.preventDefault(); setErrore(''); setCopiato(false)
    try {
      const scade = giorni ? new Date(Date.now() + giorni * 864e5).toISOString() : null
      const token = await api.creaInvito(nome.trim() || 'Giocatori', scade, usi ? Number(usi) : null)
      setCreato(linkInvito(token)); setNome(''); setUsi(''); void carica()
    } catch (err) { setErrore(messaggio(err)) }
  }
  async function copia() {
    try { await navigator.clipboard.writeText(creato); setCopiato(true) } catch { setCopiato(false) }
  }
  async function condividi() {
    try { await navigator.share({ title: 'Glossario D&D', text: 'Ecco il link per entrare nel glossario D&D in italiano:', url: creato }) } catch { /* annullato */ }
  }
  async function revoca(i: Invito) {
    const entrati = utenti.filter(u => u.invito_id === i.id && u.ruolo === 'lettore').length
    if (!confirm(`Revocare il link «${i.nome}»? Nessuno potrà più usarlo per entrare.${entrati ? ` Chi è già entrato (${entrati}) mantiene l'accesso: puoi toglierlo dopo.` : ''}`)) return
    try { await api.revocaInvito(i.id); void carica() } catch (e) { setErrore(messaggio(e)) }
  }
  async function togliAccesso(i: Invito, n: number) {
    if (!confirm(`Togliere l'accesso alle ${n} persone entrate con «${i.nome}»? Non vedranno più il glossario finché non usano un nuovo link.`)) return
    try { await api.revocaInvitati(i.id); aggiorna() } catch (e) { setErrore(messaggio(e)) }
  }

  return (
    <section className="riquadro">
      <h2>Link d'invito</h2>
      <p className="muted">Crea un link da mandare a chi gioca con te: chi lo apre scrive il suo nome ed entra in sola lettura, senza email né password. Ogni browser o dispositivo da cui viene aperto conta come un uso.</p>
      <form className="modulo" onSubmit={crea}>
        <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Per chi è? (es. Tavolo del venerdì)" maxLength={60} />
        <div className="riga">
          <label className="campo">Scadenza
            <select value={giorni} onChange={e => setGiorni(Number(e.target.value))}>{SCADENZE.map(s => <option key={s.giorni} value={s.giorni}>{s.nome}</option>)}</select>
          </label>
          <label className="campo">Usi massimi
            <input type="number" min={1} max={100} value={usi} onChange={e => setUsi(e.target.value)} placeholder="Illimitati" />
          </label>
        </div>
        <div className="azioni"><button className="primario">Crea link</button></div>
      </form>
      {creato && (
        <div className="avviso">
          <b>Ecco il link: copialo ora, poi non sarà più visibile.</b><br />
          <code className="chiave">{creato}</code><br />
          <button onClick={copia}>{copiato ? 'Copiato!' : 'Copia'}</button>{' '}
          {'share' in navigator && <><button onClick={condividi}>Condividi…</button>{' '}</>}
          <button onClick={() => setCreato('')}>Fatto</button>
        </div>
      )}
      {errore && <p className="errore">{errore}</p>}
      {inviti.map(i => {
        const stato = statoInvito(i)
        const entrati = utenti.filter(u => u.invito_id === i.id)
        const attivi = entrati.filter(u => u.ruolo === 'lettore')
        return (
          <div className="riga tra elenco" key={i.id}>
            <div>
              <b>{i.nome}</b> <code>{i.prefisso}…</code> {stato && <span className="badge">{stato}</span>}<br />
              <small className="muted">
                creato il {data(i.creato_il)}{i.scade_il ? ` · scade il ${data(i.scade_il)}` : ' · non scade'}
                {' · '}usato {i.usi} {i.usi === 1 ? 'volta' : 'volte'}{i.max_usi ? ` su ${i.max_usi}` : ''}
              </small>
              {entrati.length > 0 && <><br /><small>Entrati: {entrati.map(u => u.nome || 'senza nome').join(', ')}</small></>}
            </div>
            <div className="azioni">
              {!i.revocato_il && <button onClick={() => revoca(i)}>Revoca</button>}
              {attivi.length > 0 && <button onClick={() => togliAccesso(i, attivi.length)}>Togli accesso ({attivi.length})</button>}
            </div>
          </div>
        )
      })}
    </section>
  )
}

function Utenti({ utenti, aggiorna }: { utenti: Profilo[]; aggiorna: () => void }) {
  const { sessione } = useAuth()
  const [errore, setErrore] = useState('')
  async function ruolo(u: Profilo, r: string) {
    try { await api.impostaRuolo(u.user_id, (r || null) as Profilo['ruolo']); aggiorna() } catch (e) { setErrore(messaggio(e)) }
  }
  return (
    <section className="riquadro">
      <h2>Utenti</h2>
      <p className="muted">Chi entra con un link d'invito è già lettore. Gli account con email si creano da Supabase (Authentication → Users → Invite user); senza ruolo non vedono nulla.</p>
      {errore && <p className="errore">{errore}</p>}
      {utenti.filter(u => u.ruolo || !u.anonimo).map(u => (
        <div className="riga tra elenco" key={u.user_id}>
          <div><b>{u.nome || u.email || 'Senza nome'}</b><br /><small className="muted">{u.anonimo ? 'entrato con un link d\'invito' : u.email}</small></div>
          <select value={u.ruolo || ''} disabled={u.user_id === sessione?.user.id} onChange={e => ruolo(u, e.target.value)} aria-label={`Ruolo di ${u.email || u.nome}`}>
            <option value="">{u.anonimo ? 'Nessun accesso' : 'In attesa (nessun accesso)'}</option>
            <option value="lettore">Lettore</option>
            {!u.anonimo && <option value="admin">Admin</option>}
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
  const [utenti, setUtenti] = useState<Profilo[]>([])
  const [errore, setErrore] = useState('')
  const carica = () => { api.profili().then(setUtenti).catch(e => setErrore(messaggio(e))) }
  useEffect(() => { carica() }, [])
  return (
    <div>
      <h1>Gestione</h1>
      {errore && <p className="errore">{errore}</p>}
      <Inviti utenti={utenti} aggiorna={carica} />
      <Utenti utenti={utenti} aggiorna={carica} />
      <Chiavi /><ImportExport />
    </div>
  )
}
