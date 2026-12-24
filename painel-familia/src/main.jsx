import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { adminView, offline } from './data.js'
import Invite from './Invite.jsx'
import './style.css'
const Admin = lazy(() => import('./Admin.jsx'))
function App() {
  const [admin, set] = useState(adminView)
  useEffect(() => {
    const changed = () => {
      set(adminView())
      window.scrollTo(0, 0)
    }
    if (offline) window.addEventListener('hashchange', changed)
    return () => window.removeEventListener('hashchange', changed)
  }, [])
  return (
    <>
      {offline && (
        <div className="text-center p-2 bg-slate-700 text-sm">
          Modo local · Dados salvos apenas neste navegador
        </div>
      )}
      <Suspense fallback={<main className="center">Abrindo o painel…</main>}>
        {admin ? <Admin /> : <Invite />}
      </Suspense>
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
