const query = new URLSearchParams(location.search)
if (query.has('google') || query.has('code') || query.has('alertPayment')) {
  void import('./accountReturn').then(({ handleReturn }) => {
    if (!handleReturn()) location.replace('/')
  })
} else if (query.has('dashboard')) {
  void import('./Dashboard')
} else {
  window.addEventListener('xauna-board', async (event) => {
    const container = document.getElementById('boardRoot')
    const panel = container?.closest('dialog')
    if (!container || !panel) return
    try {
      const { mountBoard } = await import('./SaunaBoard')
      if (container.isConnected && panel.open)
        mountBoard(container, panel, (event as CustomEvent).detail)
    } catch {
      container.textContent = '게시판을 열지 못했어요. 닫고 다시 열어 주세요.'
    }
  })
  // Loading sign-in renames the page for the letter service. Keep the game's own title.
  window.addEventListener('xauna-match', (event) => {
    const { title } = document
    ;(event as CustomEvent).detail.ready = import('./SaunaMatch').finally(() => {
      document.title = title
    })
  })
  const game = document.querySelector<HTMLTemplateElement>('#game')!
  const entry = document.createElement('script')
  entry.type = 'module'
  // Only the canonical production game may send events to our shared stream.
  if (import.meta.env.PROD && location.origin === 'https://xauna.app') {
    entry.dataset.measurement = import.meta.env.VITE_GA4_MEASUREMENT_ID ?? 'G-G9EJMVHLKH'
  }
  entry.src = '/sauna/main.js'
  document.body.replaceChildren(game.content, entry)
}
