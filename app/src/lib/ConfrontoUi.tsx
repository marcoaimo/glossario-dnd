import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './auth'
import { MASSIMO, confronto, useConfronto, type Scelta } from './confronto'

/** Pulsante «Confronta» di una voce: la aggiunge o la toglie dal confronto */
export function BottoneConfronta({ voce, compatto = false }: { voce: Scelta; compatto?: boolean }) {
  const scelte = useConfronto()
  const dentro = scelte.some(s => s.id === voce.id)
  const pieno = !dentro && scelte.length >= MASSIMO
  const titolo = dentro ? 'Togli dal confronto' : pieno ? `Il confronto ha già ${MASSIMO} voci` : 'Aggiungi al confronto'
  return (
    <button type="button" className={`${compatto ? 'confronta-piccolo' : ''} ${dentro ? 'attiva' : ''}`} aria-pressed={dentro} disabled={pieno}
      title={titolo} aria-label={`${titolo}: ${voce.titolo}`} onClick={() => confronto.alterna(voce)}>
      {compatto ? (dentro ? '✓' : '+') : dentro ? '✓ Nel confronto' : 'Confronta'}
    </button>
  )
}

/** Barra in fondo allo schermo con le voci scelte, visibile ovunque tranne nella pagina del confronto */
export function BarraConfronto() {
  const scelte = useConfronto()
  const { pathname } = useLocation()
  if (!scelte.length || pathname === '/confronta') return null
  return (
    <div className="barra-confronto" role="region" aria-label="Voci da confrontare">
      <span className="voci">{scelte.map(s => (
        <span key={s.id} className="scelta">{s.titolo}<button onClick={() => confronto.togli(s.id)} aria-label={`Togli ${s.titolo}`}>×</button></span>
      ))}</span>
      <span className="comandi">
        <button onClick={() => confronto.svuota()}>Svuota</button>
        <Link className={`bottone ${scelte.length >= 2 ? 'primario' : ''}`} to={`/confronta?ids=${scelte.map(s => encodeURIComponent(s.id)).join(',')}`}>
          Confronta{scelte.length >= 2 ? ` (${scelte.length})` : ''}
        </Link>
      </span>
    </div>
  )
}

/** Per l'admin: crea un link d'invito o pubblico che apre questa pagina (ricerca, carte, confronto, voce…) */
export function BottoneCondividi({ etichetta = 'Condividi con un link' }: { etichetta?: string }) {
  const { admin } = useAuth()
  const { pathname, search } = useLocation()
  const nav = useNavigate()
  if (!admin) return null
  return <button type="button" title="Crea un link d'invito o pubblico che apre questa pagina" onClick={() => nav(`/gestione?condividi=${encodeURIComponent(pathname + search)}`)}>{etichetta}</button>
}
