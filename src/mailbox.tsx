import { paymentReturn } from './christmas/alertCheckout'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../hackathon-design-system.css'
import './christmas/theme.css'
import { Christmas } from './christmas/Christmas'
import { finishGooglePopup } from './christmas/google'

if (!finishGooglePopup() && !paymentReturn()) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode><Christmas /></StrictMode>,
  )
}
