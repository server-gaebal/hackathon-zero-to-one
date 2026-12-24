const query = new URLSearchParams(location.search)
if (query.has('google') || query.has('code') || query.has('alertPayment')) {
  void import('./accountReturn').then(({ handleReturn }) => {
    if (!handleReturn()) location.replace('/')
  })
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
  const game = document.querySelector<HTMLTemplateElement>('#game')!
  const entry = document.createElement('script')
  entry.type = 'module'
  entry.src = '/sauna/main.js'
  document.body.replaceChildren(game.content, entry)
}
