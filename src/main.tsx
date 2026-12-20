import { xMatchingEnabled } from './config/x-matching'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Village } from './village/Village'

const params = new URLSearchParams(location.search)
if (params.has('maker')) {
  void import('./maker/Maker').then(({ Maker }) =>
    createRoot(document.getElementById('root')!).render(<Maker />),
  )
} else if (params.has('chat') || (import.meta.env.DEV && xMatchingEnabled && params.has('match'))) {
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
