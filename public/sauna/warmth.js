export const warmthHours = 5
export const interval = warmthHours * 60 * 60 * 1000
const oldInterval = 5 * 60 * 1000

// Freeze gross earnings once. Purchases are still deducted by the room ledger.
export function roomLedger(room, totalMs, storage = localStorage) {
  const key = 'xauna.warmth.v2.' + room
  const saved = storage.getItem(key)
  const legacy = saved === null ? Math.floor(totalMs / oldInterval) : Number(saved)
  if (saved === null) storage.setItem(key, String(legacy))
  const elapsed = (ms) => Math.max(0, ms - legacy * oldInterval)
  return {
    earned: (ms) => legacy + Math.floor(elapsed(ms) / interval),
    progress: (ms) => (elapsed(ms) % interval) / interval,
  }
}

export function clock(ms) {
  const seconds = Math.floor(ms / 1000)
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  const pad = (part) => String(part).padStart(2, '0')
  return (hours ? hours + ':' + pad(minutes) : minutes) + ':' + pad(seconds % 60)
}
