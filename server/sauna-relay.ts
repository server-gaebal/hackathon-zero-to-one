import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { createClient, type WebSocketLikeConstructor } from '@supabase/supabase-js'
import { WebSocket } from 'ws'
import { sharedKey } from './sauna-directory.js'

export type Scope = number | string
export type Guest = { id: string; scope: Scope; a?: number[] }
export type Event = { node: string; seq: number; at: number } & (
  | { kind: 'snapshot'; guests: Guest[]; solo?: number[] }
  | { kind: 'message'; scope: Scope | null; packet: Record<string, unknown> }
)
export type Link = { send: (event: Event) => Promise<boolean>; close: () => void }
export type Connect = (
  receive: (event: Event) => void,
  status: (ready: boolean) => void,
) => Promise<Link>

// Only authenticated server envelopes pass between instances. The browser never subscribes.
export function realtime(keySource = sharedKey): Connect {
  return async (receive, status) => {
    const url = process.env.VITE_SUPABASE_URL
    const token = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
    if (!url || !token) throw Error('Realtime configuration missing')
    const key = Buffer.from(await keySource(), 'hex')
    if (key.length !== 32) throw Error('Relay configuration invalid')
    const topic = 'xauna-' + createHash('sha256').update(key).digest('hex')
    const client = createClient(url, token, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      realtime: { transport: WebSocket as unknown as WebSocketLikeConstructor },
    })
    const channel = client.channel(topic, { config: { broadcast: { ack: true, self: false } } })
    let ready = false,
      closed = false
    channel
      .on('broadcast', { event: 'relay' }, ({ payload }) => {
        let event: Event
        try {
          const data = Buffer.from(payload.body, 'base64')
          const open = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12))
          open.setAuthTag(data.subarray(12, 28))
          event = JSON.parse(
            Buffer.concat([open.update(data.subarray(28)), open.final()]).toString(),
          )
        } catch {
          return
        }
        if (!closed) receive(event)
      })
      .subscribe((state) => {
        ready = state === 'SUBSCRIBED'
        if (!closed) status(ready)
      })
    return {
      async send(event) {
        if (!ready || closed) return false
        const iv = randomBytes(12)
        const seal = createCipheriv('aes-256-gcm', key, iv)
        const bytes = Buffer.concat([seal.update(JSON.stringify(event)), seal.final()])
        const body = Buffer.concat([iv, seal.getAuthTag(), bytes]).toString('base64')
        return (
          (await channel.send({ type: 'broadcast', event: 'relay', payload: { body } })) === 'ok'
        )
      },
      close() {
        closed = true
        void client
          .removeAllChannels()
          .catch(() => {})
          .finally(() => client.realtime.disconnect())
      },
    }
  }
}
