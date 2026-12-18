import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { descriviPercorso, fontiDelPercorso, percorsoCondivisibile } from '../lib/condivisione'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { aggiornaFacette, useFacette } from '../lib/facette'
import { messaggio } from '../lib/supabase'
import type { Chiave, Invito, Profilo } from '../lib/tipi'

const SCADENZE = [{ giorni: 7, nome: '1 settimana' }, { giorni: 30, nome: '1 mese' }, { giorni: 90, nome: '3 mesi' }, { giorni: 0, nome: 'Non scade' }]
const data = (s: string) => new Date(s).toLocaleDateString('it-IT')
const indirizzo = (token: string, tipo: Invito['tipo']) => `${location.origin}${location.pathname}#/${tipo === 'pubblico' ? 'link' : 'invito'}/${token}`
const GRUPPI: { tipi: string[]; nome: string }[] = [
  { tipi: ['srd', 'rulebook'], nome: 'Regole' },
  { tipi: ['supplement'], nome: 'Supplementi' },
  { tipi: ['adventure'], nome: 'Avventure' },
  { tipi: ['homebrew', 'note'], nome: 'Homebrew e note' },
]

function statoInvito(i: Invito) {
  if (i.revocato_il) return 'revocato'
  if (i.scade_il && new Date(i.scade_il) < new Date()) return 'scaduto'
  if (i.tipo === 'invito' && i.max_usi !== null && i.usi >= i.max_usi) return 'esaurito'
  return null
}

/** Scelta delle fonti condivise da un link: null = tutte, anche quelle aggiunte in futuro */
function SceltaFonti({ valore, cambia }: { valore: string[] | null; cambia: (v: string[] | null) => void }) {
  const facette = useFacette()
  const fonti = facette?.fonti || []
  const gruppi = [...GRUPPI, { tipi: [], nome: 'Altro' }].map(g => ({
    ...g, fonti: fonti.filter(f => g.tipi.length ? g.tipi.includes(f.tipo) : !GRUPPI.some(x => x.tipi.includes(f.tipo))),
  })).filter(g => g.fonti.length)
  const scelte = new Set(valore || [])
  const spunta = (id: string, si: boolean) => { const s = new Set(scelte); if (si) s.add(id); else s.delete(id); cambia([...s]) }
  return (
    <fieldset className="scelta-fonti">
      <legend>Cosa si vede con questo link</legend>
      <label className="spunta"><input type="radio" checked={valore === null} onChange={() => cambia(null)} />Tutto il glossario, anche le fonti aggiunte in futuro</label>
      <label className="spunta"><input type="radio" checked={valore !== null} onChange={() => cambia(valore || fonti.filter(f => f.tipo === 'srd').map(f => f.id))} />Solo le fonti scelte</label>
      {valore !== null && gruppi.map(g => (
        <div key={g.nome}>
          <div className="gruppo">{g.nome}</div>
          {g.fonti.map(f => (
            <label className="spunta" key={f.id}>
              <input type="checkbox" checked={scelte.has(f.id)} onChange={e => spunta(f.id, e.target.checked)} />
              {f.titolo_it || f.titolo} <small className="muted">&nbsp;{f.ruleset} · {f.voci} voci</small>
            </label>
          ))}
        </div>
      ))}
      {valore !== null && !valore.length && <p className="errore piccolo">Scegli almeno una fonte.</p>}
      {valore !== null && valore.length > 0 && !fonti.some(f => f.tipo === 'srd' && scelte.has(f.id)) &&
        <p className="muted piccolo">Senza le regole SRD i collegamenti a condizioni, incantesimi e mostri restano testo semplice.</p>}
    </fieldset>
  )
}

function Inviti({ utenti, aggiorna }: { utenti: Profilo[]; aggiorna: () => void }) {
  const facette = useFacette()
  const [inviti, setInviti] = useState<Invito[]>([])
  const [tipo, setTipo] = useState<Invito['tipo']>('invito')
  const [nome, setNome] = useState('')
  const [giorni, setGiorni] = useState(30)
  const [usi, setUsi] = useState('')
  const [fonti, setFonti] = useState<string[] | null>(null)
  const [creato, setCreato] = useState('')
  const [copiato, setCopiato] = useState(false)
  const [modifica, setModifica] = useState<{ id: string; fonti: string[] | null; destinazione: string } | null>(null)
  const [errore, setErrore] = useState('')
  // pagina che il link apre: arriva da «Condividi con un link» (?condividi=…) o si incolla
  const [params, setParams] = useSearchParams()
  const [destinazione, setDestinazione] = useState('')
  const modulo = useRef<HTMLFormElement>(null)
  useEffect(() => {
    const da = params.get('condividi')
    if (!da) return
    setDestinazione(da)
    setParams(p => { p.delete('condividi'); return p }, { replace: true })
    window.setTimeout(() => modulo.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const percorso = percorsoCondivisibile(destinazione)
  const carica = () => api.inviti().then(setInviti).catch(e => setErrore(messaggio(e)))
  useEffect(() => { void carica() }, [])
  const nomeFonte = (id: string) => { const f = facette?.fonti.find(x => x.id === id); return f ? (f.titolo_it || f.titolo) : id }

  function cambiaTipo(t: Invito['tipo']) {
    setTipo(t)
    // un link pubblico parte dalle sole regole SRD più le fonti della pagina che apre: si aggiunge quello che si vuole mostrare
    if (t === 'pubblico' && fonti === null)
      setFonti([...new Set([...(facette?.fonti || []).filter(f => f.tipo === 'srd').map(f => f.id), ...(percorso ? fontiDelPercorso(percorso) : [])])])
  }
  // con una scelta di fonti, quelle della pagina condivisa si aggiungono da sole quando cambia la pagina (poi si possono togliere)
  useEffect(() => {
    if (!percorso) return
    setFonti(attuali => {
      if (attuali === null) return attuali
      const mancanti = fontiDelPercorso(percorso).filter(f => !attuali.includes(f) && facette?.fonti.some(x => x.id === f))
      return mancanti.length ? [...attuali, ...mancanti] : attuali
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [percorso, facette])
  async function crea(e: React.FormEvent) {
    e.preventDefault(); setErrore(''); setCopiato(false)
    try {
      const scade = giorni ? new Date(Date.now() + giorni * 864e5).toISOString() : null
      const predefinito = tipo === 'pubblico' ? 'Link pubblico' : 'Giocatori'
      if (percorso === null) { setErrore('La pagina da aprire non è un link del glossario condivisibile (ricerca, carte, confronto, voce, fonte o lessico).'); return }
      const token = await api.creaInvito(nome.trim() || predefinito, scade, tipo === 'invito' && usi ? Number(usi) : null, tipo, fonti, percorso || null)
      setCreato(indirizzo(token, tipo)); setNome(''); setUsi(''); setFonti(null); setTipo('invito'); setDestinazione(''); void carica()
    } catch (err) { setErrore(messaggio(err)) }
  }
  async function copia() {
    try { await navigator.clipboard.writeText(creato); setCopiato(true) } catch { setCopiato(false) }
  }
  async function condividi() {
    try { await navigator.share({ title: 'Glossario D&D', text: 'Ecco il link al glossario D&D in italiano:', url: creato }) } catch { /* annullato */ }
  }
  async function revoca(i: Invito) {
    const entrati = utenti.filter(u => u.invito_id === i.id && u.ruolo === 'lettore').length
    const testo = i.tipo === 'pubblico'
      ? `Revocare il link pubblico «${i.nome}»? Chi lo usa smette subito di vedere il glossario.`
      : `Revocare il link «${i.nome}»? Nessuno potrà più usarlo per entrare.${entrati ? ` Chi è già entrato (${entrati}) mantiene l'accesso: puoi toglierlo dopo.` : ''}`
    if (!confirm(testo)) return
    try { await api.revocaInvito(i.id); void carica() } catch (e) { setErrore(messaggio(e)) }
  }
  async function togliAccesso(i: Invito, n: number) {
    if (!confirm(`Togliere l'accesso alle ${n} persone entrate con «${i.nome}»? Non vedranno più il glossario finché non usano un nuovo link.`)) return
    try { await api.revocaInvitati(i.id); aggiorna() } catch (e) { setErrore(messaggio(e)) }
  }
  async function salvaModifica() {
    if (!modifica) return
    const d = percorsoCondivisibile(modifica.destinazione)
    if (d === null) { setErrore('La pagina da aprire non è un link del glossario condivisibile.'); return }
    try { await api.modificaInvito(modifica.id, modifica.fonti, d || null); setModifica(null); void carica() } catch (e) { setErrore(messaggio(e)) }
  }

  return (
    <section className="riquadro">
      <h2>Link di condivisione</h2>
      <p className="muted">
        <b>Invito</b>: chi lo apre scrive il suo nome ed entra in sola lettura, senza email né password; lo vedi tra gli utenti e puoi togliergli l'accesso. Ogni browser da cui viene aperto conta come un uso.<br />
        <b>Link pubblico</b>: chiunque abbia il link legge subito, senza nome né account. Revocandolo, smette di funzionare per tutti.
      </p>
      <form className="modulo" onSubmit={crea} ref={modulo}>
        <div className="riga">
          <label className="spunta"><input type="radio" name="tipo" checked={tipo === 'invito'} onChange={() => cambiaTipo('invito')} />Invito con nome</label>
          <label className="spunta"><input type="radio" name="tipo" checked={tipo === 'pubblico'} onChange={() => cambiaTipo('pubblico')} />Link pubblico</label>
        </div>
        <input value={nome} onChange={e => setNome(e.target.value)} placeholder={tipo === 'pubblico' ? 'Che link è? (es. One-shot Stranger Things)' : 'Per chi è? (es. Tavolo del venerdì)'} maxLength={60} />
        <label className="campo">Apre la pagina (facoltativo)
          <input value={destinazione} onChange={e => setDestinazione(e.target.value)} placeholder="Incolla un link del glossario: ricerca, carte, confronto, voce…" />
        </label>
        {destinazione.trim() && (percorso === null
          ? <p className="errore piccolo">Non è una pagina condivisibile: incolla un link di ricerca, carte, confronto, voce, fonte o lessico.</p>
          : <p className="muted piccolo">Il link apre: {descriviPercorso(percorso)}{percorso && <> (<Link to={percorso}>vedi</Link>)</>}.</p>)}
        <SceltaFonti valore={fonti} cambia={setFonti} />
        {percorso && fonti !== null && fontiDelPercorso(percorso).some(f => !fonti.includes(f)) &&
          <p className="errore piccolo">La pagina mostra fonti che questo link non condivide: chi lo apre la vedrà vuota.</p>}
        <div className="riga">
          <label className="campo">Scadenza
            <select value={giorni} onChange={e => setGiorni(Number(e.target.value))}>{SCADENZE.map(s => <option key={s.giorni} value={s.giorni}>{s.nome}</option>)}</select>
          </label>
          {tipo === 'invito' && <label className="campo">Usi massimi
            <input type="number" min={1} max={100} value={usi} onChange={e => setUsi(e.target.value)} placeholder="Illimitati" />
          </label>}
        </div>
        <div className="azioni"><button className="primario" disabled={fonti !== null && !fonti.length}>Crea link</button></div>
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
          <div className="elenco" key={i.id}>
            <div>
              <b>{i.nome}</b> <span className="badge">{i.tipo === 'pubblico' ? 'pubblico' : 'invito'}</span> <code>{i.prefisso}…</code> {stato && <span className="badge">{stato}</span>}<br />
              <small className="muted">
                creato il {data(i.creato_il)}{i.scade_il ? ` · scade il ${data(i.scade_il)}` : ' · non scade'}
                {' · '}{i.tipo === 'pubblico' ? `aperto ${i.usi} ${i.usi === 1 ? 'volta' : 'volte'}` : `usato ${i.usi} ${i.usi === 1 ? 'volta' : 'volte'}${i.max_usi ? ` su ${i.max_usi}` : ''}`}
                {i.ultimo_uso ? ` · l'ultima il ${data(i.ultimo_uso)}` : ''}
              </small><br />
              <small>Fonti: {i.fonti ? i.fonti.map(nomeFonte).join(', ') : 'tutto il glossario'}</small>
              {i.destinazione && <><br /><small>Apre: <Link to={i.destinazione}>{descriviPercorso(i.destinazione)}</Link></small></>}
              {entrati.length > 0 && <><br /><small>Entrati: {entrati.map(u => u.nome || 'senza nome').join(', ')}</small></>}
            </div>
            {modifica?.id !== i.id && (!i.revocato_il || attivi.length > 0) && (
              <div className="azioni compatte">
                {!i.revocato_il && <button onClick={() => setModifica({ id: i.id, fonti: i.fonti, destinazione: i.destinazione || '' })}>Modifica…</button>}
                {!i.revocato_il && <button onClick={() => revoca(i)}>Revoca</button>}
                {attivi.length > 0 && <button onClick={() => togliAccesso(i, attivi.length)}>Togli accesso ({attivi.length})</button>}
              </div>
            )}
            {modifica?.id === i.id && (
              <div>
                <label className="campo">Apre la pagina
                  <input value={modifica.destinazione} onChange={e => setModifica({ ...modifica, destinazione: e.target.value })} placeholder="Vuoto: la ricerca" />
                </label>
                {percorsoCondivisibile(modifica.destinazione) === null && <p className="errore piccolo">Non è una pagina condivisibile.</p>}
                <SceltaFonti valore={modifica.fonti} cambia={f => setModifica({ ...modifica, fonti: f })} />
                <p className="muted piccolo">Le fonti cambiano subito per {i.tipo === 'pubblico' ? 'chi usa il link' : 'chi è già entrato con questo invito'}; la pagina vale per chi lo apre da adesso.</p>
                <div className="azioni">
                  <button className="primario" onClick={salvaModifica} disabled={(modifica.fonti !== null && !modifica.fonti.length) || percorsoCondivisibile(modifica.destinazione) === null}>Salva</button>
                  <button onClick={() => setModifica(null)}>Annulla</button>
                </div>
              </div>
            )}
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

/** Ricerca per significato: indirizzo del servizio dei vettori (servizi/vettori) e stato dei vettori delle voci */
function Significato() {
  const facette = useFacette()
  const [url, setUrl] = useState('')
  const [salvato, setSalvato] = useState<string | null>(null)
  const [prova, setProva] = useState('')
  const [errore, setErrore] = useState('')
  useEffect(() => { api.impostazione('servizio_vettori').then(v => { setSalvato(v); setUrl(v || '') }).catch(e => setErrore(messaggio(e))) }, [])

  async function salva(valore: string | null) {
    setErrore('')
    try {
      await api.salvaImpostazione('servizio_vettori', valore)
      setSalvato(valore); setUrl(valore || ''); aggiornaFacette()
    } catch (e) { setErrore(messaggio(e)) }
  }
  async function verifica() {
    setProva('Provo…')
    try {
      const r = await fetch(`${url.trim().replace(/\/$/, '')}/salute`)
      const j = await r.json()
      setProva(j.pronto ? `Il servizio risponde: modello ${j.modello} pronto.` : 'Il servizio risponde ma il modello si sta ancora caricando.')
    } catch { setProva('Il servizio non risponde (indirizzo sbagliato, server spento o origine non ammessa in ORIGINI).') }
  }

  return (
    <section className="riquadro">
      <h2>Ricerca per significato</h2>
      <p className="muted">
        Il vettore della domanda lo calcola il servizio <code>servizi/vettori</code>, da ospitare su un server (vedi il README).
        Finché l'indirizzo è vuoto, la ricerca per significato non compare nell'app.
        Vettori calcolati: {facette ? `${facette.vettori ?? 0} voci su ${facette.totale}` : '…'} (<code>node tools/vettori.mjs</code>).
      </p>
      <form className="modulo" onSubmit={e => { e.preventDefault(); void salva(url.trim() || null) }}>
        <input type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://vettori.esempio.it" />
        <div className="azioni compatte">
          <button className="primario" disabled={(url.trim() || null) === salvato}>{url.trim() ? 'Attiva' : 'Salva'}</button>
          <button type="button" onClick={verifica} disabled={!url.trim()}>Prova</button>
          {salvato && <button type="button" onClick={() => salva(null)}>Spegni</button>}
        </div>
      </form>
      <p className="piccolo">{salvato ? <>Attiva, con il servizio <code>{salvato}</code>.</> : 'Spenta.'}</p>
      {prova && <p className="muted piccolo">{prova}</p>}
      {errore && <p className="errore">{errore}</p>}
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
      <Significato />
      <Chiavi /><ImportExport />
    </div>
  )
}
