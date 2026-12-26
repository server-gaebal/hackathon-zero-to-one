import { randomUUID } from 'node:crypto'
import type { Connect, Guest, Event, Link, Scope } from './sauna-relay.js'

export function network(
  connect: Connect | undefined,
  guests: () => Guest[],
  changed: () => void,
  emit: (scope: Scope | null, packet: Record<string, unknown>) => void,
  soloCounts: () => number[] = () => [],
) {
  const node = randomUUID()
  let seq = 0,
    ready = !connect,
    starting = false,
    link: Link | undefined
  const peers = new Map<string, { seen: number; guests: Guest[]; solo: number[]; version: number }>()
  const recent = new Map<string, number>()
  let timer: NodeJS.Timeout | undefined
  let last = '',
    lastAt = 0
  function snapshot(force = false) {
    if (!link || !ready) return
    const at = Date.now()
    const current = guests()
    const solo = soloCounts()
    const raw = JSON.stringify([current, solo])
    if (!force && at - lastAt < 2000 && (!peers.size || raw === last)) return
    last = raw
    lastAt = at
    void link.send({ kind: 'snapshot', node, seq: ++seq, at, guests: current, solo }).catch(() => {})
  }
  function receive(event: Event) {
    const now = Date.now()
    if (event.node === node || Math.abs(now - event.at) > 10000) return
    if (event.kind === 'message') {
      const id = event.node + ':' + event.seq
      if (recent.has(id)) return
      recent.set(id, now)
      emit(event.scope, event.packet)
      return
    }
    const old = peers.get(event.node)
    if (old && old.version >= event.seq) return
    peers.set(event.node, { seen: now, version: event.seq, guests: event.guests, solo: event.solo ?? [] })
    for (const g of old?.guests ?? []) {
      if (!event.guests.some((next) => next.id === g.id && next.scope === g.scope))
        emit(g.scope, { id: g.id, gone: true })
    }
    for (const g of event.guests) if (g.a) emit(g.scope, { id: g.id, a: g.a })
    if (
      !old ||
      old.guests.length !== event.guests.length ||
      old.guests.some((g, i) => g.scope !== event.guests[i]?.scope)
    )
      changed()
    if (!old) snapshot(true)
  }
  let retry = 0
  async function start() {
    if (!connect || starting || link || Date.now() < retry) return
    starting = true
    try {
      const next = await connect(receive, (online) => {
        if (!timer) return
        ready = online
        changed()
        if (online) snapshot(true)
      })
      if (!timer) next.close()
      else {
        link = next
        snapshot(true)
      }
    } catch {
      retry = Date.now() + 5000
    } finally {
      starting = false
    }
  }
  function tick() {
    const now = Date.now()
    for (const [k, t] of recent) if (now - t > 20000) recent.delete(k)
    for (const [name, p] of peers)
      if (now - p.seen > 7000) {
        peers.delete(name)
        for (const g of p.guests) emit(g.scope, { id: g.id, gone: true })
        changed()
      }
    if (!link) void start()
    else snapshot()
  }
  return {
    ready: () => ready,
    solo: () => [soloCounts(), ...Array.from(peers.values(), p => p.solo)],
    others: () => Array.from(peers.values()).flatMap((p) => p.guests),
    open() {
      if (connect && !timer) {
        timer = setInterval(tick, 200)
        timer.unref()
        void start()
      }
    },
    update: () => snapshot(true),
    async message(scope: Scope | null, packet: Record<string, unknown>) {
      if (!connect) return true
      if (!link || !ready) return false
      try {
        return await link.send({ kind: 'message', node, seq: ++seq, at: Date.now(), scope, packet })
      } catch {
        return false
      }
    },
    close() {
      clearInterval(timer)
      timer = undefined
      ready = !connect
      link?.close()
      link = undefined
      peers.clear()
      recent.clear()
    },
  }
}
