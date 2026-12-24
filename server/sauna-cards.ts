import { createHash } from 'node:crypto'
import { get, put } from '@vercel/blob'

type Card = {
  id: number
  created: number
  owner: string
  message: string
  topic: number
  mood: number
  sticker: number
  flags: string[]
}
type Request = {
  key: string
  op: string
  before?: number
  filter?: string
  id?: number
  topic: number
  mood: number
  sticker: number
  message: string
}
const lifetime = 30 * 86400000
const path = 'sauna/' + (process.env.VERCEL_ENV || 'local') + '/postcards.json'
const valid = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max

export function postcards() {
  let local: Card[] = []
  const remote = Boolean(
    process.env.VERCEL || process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID,
  )
  return async function handle(m: Request, canWrite: boolean) {
    if (typeof m.key !== 'string' || !/^[0-9a-f]{32}$/.test(m.key))
      return { error: '저장소를 확인해 주세요.' }
    const owner = createHash('sha256').update(m.key).digest('hex')
    if (m.op !== 'list' && !canWrite) return { error: '익명 엽서로 이동한 뒤 작성해 주세요.' }
    const data = remote ? await get(path, { access: 'private', useCache: false }) : null
    if (data && data.statusCode !== 200) throw new Error('Postcards unavailable')
    const cards: Card[] = data ? ((await new Response(data.stream).json()) as Card[]) : local
    const now = Date.now()
    const rows = cards.filter((c) => c.created > now - lifetime)
    if (m.op === 'list') {
      const topic = Number(m.filter)
      return {
        rows: rows
          .filter(
            (c) =>
              (!Number.isSafeInteger(m.before) || c.id < Number(m.before)) &&
              (!valid(topic, 4) || c.topic === topic) &&
              (m.filter !== 'mine' || c.owner === owner),
          )
          .slice(0, 20)
          .map((c) => ({
            id: c.id,
            created: c.created,
            mine: c.owner === owner,
            message: c.message,
            topic: c.topic,
            mood: c.mood,
            sticker: c.sticker,
          })),
      }
    }
    if (m.op === 'publish') {
      if (
        !valid(m.topic, 4) ||
        !valid(m.mood, 4) ||
        !valid(m.sticker, 5) ||
        typeof m.message !== 'string' ||
        !m.message.trim() ||
        m.message.length > 280
      )
        return { error: '엽서 내용을 확인해 주세요.' }
      if (rows.some((c) => c.owner === owner && now - c.created < 5000))
        return { error: '5초 뒤에 다시 시도해 주세요.' }
      if (rows.length >= 5000) return { error: '지금은 우체통이 가득 찼어요.' }
      rows.unshift({
        id: Math.max(now, (rows[0]?.id ?? 0) + 1),
        created: now,
        owner,
        topic: m.topic,
        mood: m.mood,
        sticker: m.sticker,
        message: m.message.trim(),
        flags: [],
      })
    } else {
      const i = rows.findIndex((c) => c.id === m.id)
      if (i < 0) return { error: '이미 삭제된 엽서예요.' }
      const card = rows[i]
      if (m.op === 'delete' && card.owner === owner) rows.splice(i, 1)
      else if (m.op === 'report') {
        if (card.flags.includes(owner) || card.flags.length >= 50) return { reported: true }
        card.flags.push(owner)
      } else return { error: '엽서를 수정할 수 없어요.' }
    }
    // Conditional writes prevent two instances from overwriting one another.
    if (remote)
      await put(path, JSON.stringify(rows), {
        access: 'private',
        contentType: 'application/json',
        ttlDays: 30,
        addRandomSuffix: false,
        allowOverwrite: !!data,
        ifMatch: data?.blob.etag,
      })
    else local = rows
    return m.op === 'report' ? { reported: true } : { changed: true }
  }
}
