import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Village } from './village/Village'

if (new URLSearchParams(location.search).has('board')) {
  void import('./board')
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Village />
    </StrictMode>,
  )
}
