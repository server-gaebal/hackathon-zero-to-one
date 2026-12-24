// Google sign-in and matching live in the app bundle. src/main.tsx answers this event.
export async function loadMatch() {
  const request = {}
  window.dispatchEvent(new CustomEvent('xauna-match', { detail: request }))
  if (!request.ready) throw Error('Matching is unavailable')
  return request.ready
}

export async function openMatch(panel, show) {
  show('마음 보관함', '<div id="matchRoot" role="status">보관함을 여는 중이에요.</div>')
  const root = panel.querySelector('#matchRoot')
  try {
    const { mountMatch } = await loadMatch()
    if (!root.isConnected || !panel.open) return
    root.removeAttribute('role')
    mountMatch(root, panel)
  } catch {
    root.textContent = '보관함을 열지 못했어요. 닫고 다시 열어 주세요.'
  }
}
