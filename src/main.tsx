import { xMatchingEnabled } from './config/x-matching'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Village } from './village/Village'

const params = new URLSearchParams(location.search)
if (import.meta.env.DEV && (params.has('chat') || (xMatchingEnabled && params.has('match')))) {
  void import('./chatPreview')
} else if (params.has('mailbox') || params.get('google') === 'callback') {
  void import('./mailbox')
} else if (import.meta.env.DEV && params.has('board')) {
  void import('./board')
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Village />
    </StrictMode>,
  )
}
