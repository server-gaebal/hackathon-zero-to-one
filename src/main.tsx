const query = new URLSearchParams(location.search)
if (query.has('google') || query.has('code') || query.has('alertPayment')) {
  void import('./accountReturn').then(({ handleReturn }) => {
    if (!handleReturn()) location.replace('/')
  })
} else {
  const game = document.querySelector<HTMLTemplateElement>('#game')!
  const entry = document.createElement('script')
  entry.type = 'module'
  entry.src = '/sauna/main.js'
  document.body.replaceChildren(game.content, entry)
}
