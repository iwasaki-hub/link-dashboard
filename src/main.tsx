import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { SiteRouter } from './pages/SiteRouter'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SiteRouter />
  </StrictMode>,
)
