import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual'
}

const navigation = performance.getEntriesByType('navigation')[0]
if (navigation?.type === 'reload') {
  if (location.hash) {
    history.replaceState(null, '', `${location.pathname}${location.search}`)
  }
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }))
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
