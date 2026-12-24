async function checkout() {
  const order = JSON.parse(sessionStorage.getItem('merry.alert.order') || 'null')
  if (!order?.orderId || !order.clientKey) return location.replace('/?mailbox=inbox')
  const language = ['en', 'ja'].includes(order.language) ? order.language : 'ko'
  document.documentElement.lang = language
  const names = { ko: '매칭 이메일 알림 1회', en: 'One match email alert', ja: 'マッチ通知メール1回' }
  const inbox = location.origin + '/?mailbox=inbox&lang=' + language
  const back = document.querySelector('a')
  back.href = inbox
  back.textContent = { ko: 'X-AUNA로 돌아가기', en: 'Return to X-AUNA', ja: 'X-AUNAに戻る' }[language]
  document.querySelector('p').textContent = names[language]
  try {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://js.tosspayments.com/v2/standard'
      script.onload = resolve
      script.onerror = reject
      document.head.append(script)
    })
    const payment = window
      .TossPayments(order.clientKey)
      .payment({ customerKey: window.TossPayments.ANONYMOUS })
    await payment.requestPayment({
      method: 'CARD',
      amount: { currency: 'KRW', value: 990 },
      orderName: names[language],
      orderId: order.orderId,
      windowTarget: 'self',
      successUrl: inbox + '&alertPayment=success',
      failUrl: inbox + '&alertPayment=fail',
    })
  } catch {
    location.replace(inbox + '&alertPayment=fail')
  }
}
void checkout()
