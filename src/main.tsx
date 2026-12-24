const query = new URLSearchParams(location.search)
function enterSauna() {
  location.replace('/sauna/index.html' + location.search + location.hash)
}

if (query.has('google') || query.has('code') || query.has('alertPayment')) {
  void import('./accountReturn').then(({ handleReturn }) => {
    if (!handleReturn()) location.replace('/sauna/index.html')
  })
} else {
  enterSauna()
}
