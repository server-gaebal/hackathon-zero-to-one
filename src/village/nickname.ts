export function validNickname(value: unknown): string {
  if (typeof value !== 'string') return ''
  const name = value.normalize('NFC').trim()
  return /^(?=.*[가-힣a-zA-Z])[가-힣a-zA-Z0-9]{2,8}$/.test(name) ? name : ''
}

let current: string | undefined
export function readNickname() {
  if (current !== undefined) return current
  try {
    current = validNickname(localStorage.getItem('post.nickname'))
  } catch {
    current = ''
  }
  return current
}

export function saveNickname(name: string) {
  current = validNickname(name)
  try {
    localStorage.setItem('post.nickname', current)
    return true
  } catch {
    return false
  }
}
