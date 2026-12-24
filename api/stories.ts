import { get, put } from '@vercel/blob'
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { clientIp, perMinute } from '../server/request-limits.js'
import { report } from '../server/sauna-reports.js'
import { seeds } from '../src/village/storySeeds.js'

const day = 24 * 60 * 60 * 1000
const maxBytes = 12288
const retryRequest = perMinute(240)
const retryPost = perMinute(90)
const retryAuthor = perMinute(16)
const salt = randomBytes(32)
const exchange = 'exchange'
const dailyTopics = new Set(['하루 한 줄'])
const exchangeTopics = new Set(['한 줄 고민'])
const roomCategories = new Set(['자유게시판', '후기'])
const categories = new Set(['그리움', '미안해', '고마워', '재회 후기'])
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
type Entry = {
  id: string
  author: string
  owner: string | null
  created: number
  body: string
  hidden: Map<string, number>
}
type Story = Entry & {
  category: string
  title: string
  comments: Entry[]
  up: Map<string, number>
  down: Map<string, number>
}

// Keep the original, unscoped stories endpoint separate from the eight room boards.
const board: Story[] = seeds.map(({ category, title, body, author, comments }, i) => ({
  id: 'sample-' + i,
  category,
  title,
  body,
  author,
  owner: null,
  created: Date.now(),
  up: new Map(),
  down: new Map(),
  hidden: new Map(),
  comments: comments.map(({ author, body }, j) => ({
    id: 'sample-' + i + '-' + j,
    author,
    body,
    owner: null,
    created: Date.now(),
    hidden: new Map(),
  })),
}))

function prune(board: Story[]) {
  const cutoff = Date.now() - day
  function expire(map: Map<string, number>) {
    for (const [id, when] of map) if (when <= cutoff) map.delete(id)
  }
  for (let i = board.length - 1; i >= 0; i--) {
    const story = board[i]
    if (story.owner && story.created <= cutoff) {
      board.splice(i, 1)
      continue
    }
    // Only sample threads outlive the TTL of their interactions.
    if (!story.owner) {
      expire(story.up)
      expire(story.down)
      expire(story.hidden)
      story.comments = story.comments.filter(
        (comment) => !comment.owner || comment.created > cutoff,
      )
      for (const comment of story.comments) if (!comment.owner) expire(comment.hidden)
    }
  }
}
setInterval(() => prune(board), 60_000).unref()

function view(board: Story[], owner: string) {
  const visible = (entry: Entry) => !entry.hidden.has(owner)
  const fields = ({ id, author, body, owner: key }: Entry) => ({
    id,
    author,
    body,
    mine: key === owner,
  })
  return board.filter(visible).map((story) => ({
    ...fields(story),
    title: story.title,
    category: story.category,
    created: story.created,
    sample: !story.owner,
    up: story.up.size,
    down: story.down.size,
    vote: story.up.has(owner) ? 'up' : story.down.has(owner) ? 'down' : null,
    comments: story.comments.filter(visible).map(fields),
  }))
}

class Problem extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

function text(value: unknown, limit: number) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit) {
    throw new Problem(400, '빈칸 없이 ' + limit + '자 이내로 작성해 주세요.')
  }
  const normalized = value.normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/g, '')
  if (
    /[@]|https?\s*:|www\.|[a-z0-9-]+\.[a-z]{2,}\b|(?:\d[\s.()+-]*){9}|(?:카톡|카카오톡|인스타|텔레그램)\s*(?:아이디|id|[:：])|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}/i.test(
      normalized,
    )
  ) {
    throw new Problem(400, '연락처나 링크는 빼고 작성해 주세요.')
  }
  return value.trim()
}

async function read(req: IncomingMessage & { body?: unknown }) {
  const oversized = new Problem(413, '요청이 너무 커요.')
  if (Number(req.headers['content-length']) > maxBytes) throw oversized
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) {
    throw new Problem(415, 'JSON 형식으로 보내 주세요.')
  }
  // Vercel may have already parsed the JSON. Vite provides the raw stream.
  if (req.body !== undefined) {
    if (Buffer.byteLength(JSON.stringify(req.body)) > maxBytes) throw oversized
    return req.body
  }
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > maxBytes) {
      req.resume()
      throw oversized
    }
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
}

function mark(map: Map<string, number>, owner: string) {
  if (map.has(owner)) return
  if (map.size >= 512) throw new Problem(429, '참여 인원이 가득 찼어요.')
  map.set(owner, Date.now())
}

function oneLine(value: unknown) {
  const body = text(value, 80)
  if (
    typeof value !== 'string' ||
    /[\r\n\u0085\u2028\u2029]/.test(value) ||
    !body.replace(/[\u200b-\u200f\ufeff]/g, '').trim()
  )
    throw new Problem(400, '한 줄로 작성해 주세요.')
  return body
}

function update(board: Story[], owner: string, payload: unknown, topics: Set<string>) {
  if (!payload || typeof payload !== 'object') throw new Problem(400, '요청을 확인해 주세요.')
  const data = payload as Record<string, unknown>
  const { action, category, id, commentId } = data
  const daily = topics === dailyTopics
  if (daily && !['write', 'report', 'remove'].includes(String(action)))
    throw new Problem(400, '한 줄만 남길 수 있어요.')
  if (
    daily &&
    action === 'write' &&
    (typeof data.keyNumber !== 'string' || !/^[0-9]{3}$/.test(data.keyNumber))
  )
    throw new Problem(400, '손목키 번호를 확인해 주세요.')
  const short = topics === exchangeTopics || daily
  if (short && !['write', 'comment', 'report', 'remove'].includes(String(action)))
    throw new Problem(400, '지원하지 않는 요청이에요.')
  const name = () => '익명 ' + randomUUID().slice(0, 4).toUpperCase()
  if (action === 'write') {
    if (typeof category !== 'string' || !topics.has(category))
      throw new Problem(400, '주제를 골라 주세요.')
    if (topics !== categories && board.length >= 160)
      throw new Problem(409, '게시판이 가득 찼어요. 잠시 후 다시 시도해 주세요.')
    board.unshift({
      id: randomUUID(),
      category,
      title: short ? category : text(data.title, 40),
      body: short ? oneLine(data.body) : text(data.body, 3000),
      owner,
      author: daily ? String(data.keyNumber) : name(),
      created: Date.now(),
      comments: [],
      hidden: new Map(),
      up: new Map(),
      down: new Map(),
    })
    if (topics === categories && board.length > 40 + seeds.length) board.splice(40, 1)
    return
  }
  const story = board.find((row) => row.id === id && !row.hidden.has(owner))
  if (!story) throw new Problem(404, '사연을 찾을 수 없어요.')
  if (short) {
    if (action === 'comment' && story.owner === owner)
      throw new Problem(403, '다른 분의 고민에 답해 주세요.')
    if (action === 'comment' && story.comments.length)
      throw new Problem(409, '이미 답변이 도착했어요. 다음 고민을 골라 주세요.')
    if (story.comments.length && story.owner !== owner && story.comments[0].owner !== owner)
      throw new Problem(404, '고민을 찾을 수 없어요.')
  }
  if (action === 'comment') {
    if (story.comments.length >= 30) throw new Problem(409, '댓글이 가득 찼어요.')
    const author =
      story.owner === owner ? story.author : story.comments.find((c) => c.owner === owner)?.author
    story.comments.push({
      id: randomUUID(),
      owner,
      author: author ?? name(),
      body: short ? oneLine(data.body) : text(data.body, 160),
      created: Date.now(),
      hidden: new Map(),
    })
  } else if ((action === 'up' || action === 'down') && commentId === undefined) {
    const votes = story[action]
    if (!votes.delete(owner)) {
      mark(votes, owner)
      story[action === 'up' ? 'down' : 'up'].delete(owner)
    }
  } else if (action === 'remove' || action === 'report') {
    const entry = commentId === undefined ? story : story.comments.find((c) => c.id === commentId)
    if (!entry) throw new Problem(404, '댓글을 찾을 수 없어요.')
    if (action === 'report') {
      if (entry.owner === owner || entry.hidden.has(owner))
        throw new Problem(400, '신고할 수 없는 글이에요.')
      mark(entry.hidden, owner)
      return {
        kind: entry === story ? 'post' : 'comment',
        target: entry.id,
        body: entry.body,
        title: story.title,
        alias: entry.author,
        sent: entry.created,
      }
    } else if (entry.owner !== owner) throw new Problem(403, '직접 쓴 글만 삭제할 수 있어요.')
    else if (entry === story) board.splice(board.indexOf(story), 1)
    else story.comments.splice(story.comments.indexOf(entry), 1)
  } else throw new Problem(400, '요청을 확인해 주세요.')
}

const localRooms = new Map<string, Story[]>()

async function roomStories(room: string, owner: string, payload?: unknown) {
  const remote = !!(
    process.env.VERCEL ||
    process.env.BLOB_READ_WRITE_TOKEN ||
    process.env.BLOB_STORE_ID
  )
  const path = 'sauna/' + (process.env.VERCEL_ENV || 'local') + '/board-' + room + '.json'
  const data = remote ? await get(path, { access: 'private', useCache: false }) : null
  if (data && data.statusCode !== 200) throw new Problem(503, '게시판을 불러오지 못했어요.')
  const rows: Story[] = data
    ? JSON.parse(await new Response(data.stream).text(), (key, value) =>
        ['hidden', 'up', 'down'].includes(key) ? new Map(value) : value,
      )
    : structuredClone(localRooms.get(room) ?? [])
  prune(rows)
  if (payload !== undefined) {
    const evidence = update(
      rows,
      owner,
      payload,
      room === 'daily' ? dailyTopics : room === exchange ? exchangeTopics : roomCategories,
    )
    if (evidence) await report({ ...evidence, scope: room })
    if (remote) {
      const body = JSON.stringify(rows, (_, value) => (value instanceof Map ? [...value] : value))
      if (Buffer.byteLength(body) > 3500000) throw new Problem(409, '게시판이 가득 찼어요.')
      try {
        await put(path, body, {
          access: 'private',
          contentType: 'application/json',
          ttlDays: 1,
          addRandomSuffix: false,
          allowOverwrite: !!data,
          ifMatch: data?.blob.etag,
        })
      } catch {
        throw new Problem(409, '저장하지 못했어요. 잠시 후 다시 시도해 주세요.')
      }
    } else localRooms.set(room, rows)
  }
  if (room === 'daily')
    return view(rows, owner).map(({ id, body, mine, author }) => ({ id, body, mine, author }))
  if (room === exchange) {
    // Filter on the server before serializing. Never return a pair to a third reader.
    const visible = rows.filter(
      (row) => !row.comments.length || row.owner === owner || row.comments[0].owner === owner,
    )
    return view(visible, owner).map(({ id, body, mine, comments }) => ({
      id,
      body,
      mine,
      comments: comments.map(({ id, body, mine }) => ({ id, body, mine })),
    }))
  }
  return view(rows, owner)
}

export async function stories(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  try {
    const ip = clientIp(req)
    const key = req.headers['x-story-key']
    const wait = retryRequest(ip) || (req.method === 'POST' && retryPost(ip))
    if (wait) {
      res.setHeader('Retry-After', wait)
      throw new Problem(429, '잠시 후 다시 시도해 주세요.')
    }
    if (typeof key !== 'string' || !uuid.test(key))
      throw new Problem(400, '브라우저 키를 확인해 주세요.')
    const room = req.headers['x-sauna-room']
    if (
      room !== undefined &&
      (typeof room !== 'string' || (room !== 'daily' && room !== exchange && !/^[0-7]$/.test(room)))
    )
      throw new Problem(400, '싸우나를 확인해 주세요.')
    const owner =
      room === undefined
        ? createHmac('sha256', salt).update(key).digest('hex')
        : createHash('sha256')
            .update(room + ':' + key)
            .digest('hex')
    let payload: unknown
    if (req.method === 'POST') {
      const retry = retryAuthor(owner)
      if (retry) {
        res.setHeader('Retry-After', retry)
        throw new Problem(429, '잠시 후 다시 시도해 주세요.')
      }
      payload = await read(req)
    } else if (req.method !== 'GET') throw new Problem(405, '지원하지 않는 요청이에요.')
    if (room !== undefined) {
      res.end(JSON.stringify({ stories: await roomStories(room, owner, payload) }))
      return
    }
    prune(board)
    if (req.method === 'POST') update(board, owner, payload, categories)
    res.end(JSON.stringify({ stories: view(board, owner) }))
  } catch (error) {
    const problem = error instanceof Problem ? error : new Problem(400, '요청을 확인해 주세요.')
    res.writeHead(problem.status).end(JSON.stringify({ error: problem.message }))
  }
}
export default stories
