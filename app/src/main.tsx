import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { configurato } from './lib/supabase'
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
import './styles.css'

function App() {
  const { pronto, sessione, profilo, admin, lettore } = useAuth()
  const { pathname } = useLocation()
  if (!configurato) return <main className="centro"><h1>Glossario D&amp;D</h1><p className="avviso">Configura <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> in <code>app/.env.local</code> (vedi <code>.env.example</code>).</p></main>
  if (!pronto) return <main className="centro"><p className="muted">Caricamento…</p></main>
  // il link d'invito funziona anche senza accesso: è lui a farti entrare
  if (pathname.startsWith('/invito/')) return <Routes><Route path="/invito/:token" element={<Invito />} /></Routes>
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
        <nav className="nav">
          <NavLink to="/" end>Cerca</NavLink>
          <NavLink to="/fonti">Fonti</NavLink>
          <NavLink to="/lessico">Lessico</NavLink>
          {admin && <NavLink to="/nuova">Nuova voce</NavLink>}
          {admin && <NavLink to="/gestione">Gestione</NavLink>}
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Cerca />} />
          <Route path="/voce/:id" element={<VocePagina />} />
          <Route path="/voce/:id/modifica" element={admin ? <ModificaVoce /> : <Navigate to="/" />} />
          <Route path="/voce/:id/storico" element={admin ? <Storico /> : <Navigate to="/" />} />
          <Route path="/nuova" element={admin ? <ModificaVoce /> : <Navigate to="/" />} />
          <Route path="/fonti" element={<Fonti />} />
          <Route path="/fonte/:id" element={<FontePagina />} />
          <Route path="/lessico" element={<Lessico />} />
          <Route path="/gestione" element={admin ? <Gestione /> : <Navigate to="/" />} />
          <Route path="/account" element={<Account />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      <footer className="piede">Uso privato. Il materiale dei manuali appartiene ai rispettivi titolari; le voci SRD 5.2.1 sono sotto licenza CC BY 4.0.</footer>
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
