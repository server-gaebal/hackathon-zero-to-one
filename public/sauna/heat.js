// Thermal comfort is per visit. It never changes the room's saved warmth balance.
const clamp = (n) => Math.max(0, Math.min(1, n))
const approach = (from, to, dt, seconds) => from + (to - from) * (1 - Math.exp(-dt / seconds))

export function indoorFactor(id, z) {
  if (id === 0) return clamp((z + 4.55) / 1.1)
  if (id === 1) return clamp((z + 7.35) / 1.1)
  return id >= 2 && id <= 7 ? 1 : 0
}

export function heatCycle() {
  let skin = 0,
    steam = 0,
    phase = 0
  return (id, x, z, pouring, dt) => {
    const indoor = indoorFactor(id, z)
    const near = clamp(1 - (Math.hypot(x, z + 1) - 1.3) / 4.6)
    steam = approach(steam, pouring ? 1 : 0, dt, pouring ? 0.55 : 2.1)
    const target = indoor * (0.74 + near * 0.26)
    skin = approach(skin, target, dt, target < skin ? 3.5 : 21 - near * 8 - steam * 8)
    phase += dt * (1 + steam * 1.65)
    return {
      skin,
      steam,
      phase,
      indoor,
      warmth: clamp(indoor * (0.28 + near * 0.22 + steam * 0.32) + skin * 0.48),
    }
  }
}
