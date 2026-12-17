import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { configurato, impostaLinkPubblico } from './lib/supabase'
import Cerca from './pages/Cerca'
import VocePagina from './pages/Voce'
import ModificaVoce from './pages/ModificaVoce'
import Storico from './pages/Storico'
import Fonti from './pages/Fonti'
import FontePagina from './pages/Fonte'
import Lessico from './pages/Lessico'
import Gestione from './pages/Gestione'
import Accesso from './pages/Accesso'
import Account from './pages/Account'
import Invito from './pages/Invito'
import LinkPagina from './pages/Link'
import Confronta from './pages/Confronta'
import Carte from './pages/Carte'
import { BarraConfronto } from './lib/ConfrontoUi'
import './styles.css'

const PIEDE = <footer className="piede">Uso privato. Il materiale dei manuali appartiene ai rispettivi titolari; le voci SRD 5.2.1 sono sotto licenza CC BY 4.0.</footer>

/** Rotte in sola lettura, comuni a lettori e link pubblici */
const LETTURA = [
  <Route key="cerca" path="/" element={<Cerca />} />,
  <Route key="voce" path="/voce/:id" element={<VocePagina />} />,
  <Route key="fonti" path="/fonti" element={<Fonti />} />,
  <Route key="fonte" path="/fonte/:id" element={<FontePagina />} />,
  <Route key="lessico" path="/lessico" element={<Lessico />} />,
  <Route key="confronta" path="/confronta" element={<Confronta />} />,
  <Route key="carte" path="/carte" element={<Carte />} />,
]

function Navigazione({ admin = false }: { admin?: boolean }) {
  return (
    <nav className="nav">
      <NavLink to="/" end>Cerca</NavLink>
      <NavLink to="/fonti">Fonti</NavLink>
      <NavLink to="/lessico">Lessico</NavLink>
      <NavLink to="/confronta">Confronta</NavLink>
      {admin && <NavLink to="/nuova">Nuova voce</NavLink>}
      {admin && <NavLink to="/gestione">Gestione</NavLink>}
    </nav>
  )
}

/** Chi legge con un link pubblico: niente account, solo le fonti del link */
function AppOspite() {
  const { link } = useAuth()
  return (
    <>
      <header className="top">
        <div className="riga tra">
          <NavLink to="/" className="marchio"><span className="eyebrow">D&amp;D · in italiano</span><b>Glossario</b></NavLink>
          <span className="muted piccolo">Link condiviso: {link?.nome}{' · '}
            <button className="link" onClick={() => { if (confirm('Uscire dal link condiviso? Per tornare dovrai riaprirlo.')) impostaLinkPubblico(null) }}>esci</button>
          </span>
        </div>
        <Navigazione />
      </header>
      <main>
        <Routes>
          {LETTURA}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      {PIEDE}
      <BarraConfronto />
    </>
  )
}

function App() {
  const { pronto, sessione, profilo, admin, lettore, link, ospite } = useAuth()
  const { pathname } = useLocation()
  if (!configurato) return <main className="centro"><h1>Glossario D&amp;D</h1><p className="avviso">Configura <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> in <code>app/.env.local</code> (vedi <code>.env.example</code>).</p></main>
  if (!pronto) return <main className="centro"><p className="muted">Caricamento…</p></main>
  // i link d'invito e i link pubblici funzionano anche senza accesso: sono loro a farti entrare
  if (pathname.startsWith('/invito/')) return <Routes><Route path="/invito/:token" element={<Invito />} /></Routes>
  if (pathname.startsWith('/link/')) return <Routes><Route path="/link/:token" element={<LinkPagina />} /></Routes>
  if (ospite) return <AppOspite />
  if (!sessione && link && !link.valido) return (
    <main className="centro">
      <h1>Glossario D&amp;D</h1>
      <p className="errore">Il link condiviso che usavi non funziona più: {link.motivo}</p>
      <div className="azioni"><button className="primario" onClick={() => impostaLinkPubblico(null)}>Ok</button></div>
    </main>
  )
  if (!sessione) return <Accesso />
  if (!lettore) return (
    <main className="centro">
      <h1>Glossario D&amp;D</h1>
      <p className="avviso">{profilo?.anonimo
        ? <>Ciao {profilo.nome || 'giocatore'}: il tuo accesso non è attivo. Chiedi un nuovo link d'invito a chi gestisce il glossario.</>
        : <>Ciao {profilo?.nome || sessione.user.email}: il tuo account è in attesa di approvazione. Chiedi a chi gestisce il glossario di abilitarti.</>}</p>
      <Account />
    </main>
  )
  return (
    <>
      <header className="top">
        <div className="riga tra">
          <NavLink to="/" className="marchio"><span className="eyebrow">D&amp;D · in italiano</span><b>Glossario</b></NavLink>
          <NavLink to="/account" className="muted piccolo">{profilo?.nome || sessione.user.email}{admin ? ' · admin' : ''}</NavLink>
        </div>
        <Navigazione admin={admin} />
      </header>
      <main>
        <Routes>
          {LETTURA}
          <Route path="/voce/:id/modifica" element={admin ? <ModificaVoce /> : <Navigate to="/" />} />
          <Route path="/voce/:id/storico" element={admin ? <Storico /> : <Navigate to="/" />} />
          <Route path="/nuova" element={admin ? <ModificaVoce /> : <Navigate to="/" />} />
          <Route path="/gestione" element={admin ? <Gestione /> : <Navigate to="/" />} />
          <Route path="/account" element={<Account />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      {PIEDE}
      <BarraConfronto />
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <HashRouter>
        <App />
      </HashRouter>
    </AuthProvider>
  </StrictMode>,
)
