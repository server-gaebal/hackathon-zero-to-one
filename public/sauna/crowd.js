// Soft bodies: standing characters nudge each other apart instead of sharing the same spot.
// Every player only moves themselves, so two real players each step back from the other.
export function crowd({ gap = 0.85, stiffness = 16, maxSpeed = 3.2 } = {}) {
  // Two people on exactly the same spot need different ways out.
  const tie = Math.random() * 2 * Math.PI
  return (player, actors, dt) => {
    let x = 0,
      z = 0
    for (const actor of actors) {
      if (actor.seated) continue
      const dx = player.x - actor.position.x,
        dz = player.z - actor.position.z
      const distance = Math.hypot(dx, dz)
      if (distance >= gap) continue
      const push = (gap - distance) * stiffness
      x += push * (distance > 0.001 ? dx / distance : Math.sin(tie))
      z += push * (distance > 0.001 ? dz / distance : Math.cos(tie))
    }
    const speed = Math.hypot(x, z)
    const step = speed ? (Math.min(speed, maxSpeed) / speed) * dt : 0
    return { x: x * step, z: z * step }
  }
}
