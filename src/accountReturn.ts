import { finishGooglePopup } from './christmas/google'
import { paymentReturn } from './christmas/alertCheckout'
import './christmas/theme.css'

export function handleReturn() {
  return finishGooglePopup() || paymentReturn()
}
