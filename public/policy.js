const links = [...document.querySelectorAll('nav a')]
const languages = links.map(link => link.lang)
let language = new URLSearchParams(location.search).get('lang')
if (!languages.includes(language)) {
  try { language = localStorage.getItem('merry-post-language') } catch { /* Storage may be blocked. */ }
}
if (!languages.includes(language)) language = 'ko'

document.documentElement.lang = language
for (const article of document.querySelectorAll('article')) {
  article.hidden = article.lang !== language
  if (!article.hidden) document.title = article.querySelector('h1').textContent + ' | Merry Post'
}
for (const link of links) {
  if (link.lang === language) link.setAttribute('aria-current', 'page')
}
for (const link of document.querySelectorAll('header > a, main a')) {
  link.search = (link.pathname === '/' ? '?mailbox&lang=' : '?lang=') + language
}
