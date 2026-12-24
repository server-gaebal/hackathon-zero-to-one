import { put } from '@vercel/blob'
import { randomUUID } from 'node:crypto'

type Evidence = {
  kind: string
  target: string
  scope: string | number | null
  body: string
  title?: string
  alias?: string
  sent?: number
  outfit?: unknown
}
const local: Evidence[] = []
export async function report(evidence: Evidence) {
  const record = { ...evidence, received: Date.now() }
  if (!process.env.VERCEL && !process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
    local.push(record)
    if (local.length > 500) local.shift()
    return
  }
  await put(
    'sauna/' + (process.env.VERCEL_ENV || 'local') + '/reports/' + randomUUID() + '.json',
    JSON.stringify(record),
    {
      access: 'private',
      contentType: 'application/json',
      ttlDays: 7,
      addRandomSuffix: false,
      allowOverwrite: false,
    },
  )
}
