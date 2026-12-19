import { Camera, Star, Trophy } from 'lucide-react'
import type { RefObject } from 'react'
import { SnowGame } from './snow'
import { drawBall, drawPiles, drawTrail } from './drawSnow'
import { submit } from './Ranking'

type Walker = Parameters<SnowGame['roll']>[0]

export function controlSnow(game: SnowGame, active: () => boolean, update: (hint: string, score?: number) => void) {
  let held = false, rolls = 0, stack = false
  let previous = game.hint
  function clear() {
    held = stack = false
    rolls = 0
  }
  function action(code: string) {
    if (!active()) return
    if (code === 'KeyE' && game.phase !== 'ready') rolls++
    else stack = true
  }
  function press(e: KeyboardEvent) {
    if (!active() || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    if (e.code !== 'KeyE' && e.code !== 'KeyF') return
    e.preventDefault()
    if (e.code === 'KeyE') held = true
    action(e.code)
  }
  function release(e: KeyboardEvent) {
    if (e.code === 'KeyE') held = false
  }
  window.addEventListener('keydown', press)
  window.addEventListener('keyup', release)
  window.addEventListener('blur', clear)
  return {
    action,
    move(dt: number, player: Walker, reduced: boolean) {
      if (!active()) return clear()
      // Read the walking direction before acting on keys pressed in the same frame.
      for (let i = 0; i < rolls; i++) game.roll(player)
      rolls = 0
      const score = game.update(dt, player, reduced, held)
      if (stack) game.stack()
      stack = false
      if (score) submit('snow', score)
      if (game.hint !== previous || score) {
        previous = game.hint
        update(previous, score)
      }
    },
    close() {
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', clear)
    },
  }
}

export function paintSnow(
  ctx: CanvasRenderingContext2D, game: SnowGame, depth: number, reduced: boolean, behind: boolean,
) {
  const { piles } = game
  const front = piles.findIndex(p => p.v < depth)
  const split = front === -1 ? piles.length : front
  if (behind && !reduced) drawTrail(ctx, game)
  drawPiles(ctx, piles, behind ? 0 : split, behind ? split : piles.length, reduced)
  if ((game.ball.v > depth + 0.01) === behind) drawBall(ctx, game, reduced)
}

export function SnowControls({ canvas, hint, shortcut, action, photo, onRank, onWish, flying }: {
  canvas: RefObject<HTMLCanvasElement | null>
  hint: string
  shortcut?: string
  action: () => void
  photo: boolean
  onRank?: () => void
  onWish?: () => void
  flying?: boolean
}) {
  function save() {
    const link = document.createElement('a')
    link.href = canvas.current!.toDataURL('image/jpeg', 0.96)
    link.download = '눈사람-들판.jpg'
    link.click()
  }
  return (
    <div className="snow-controls">
      <button className="v-round" aria-label="눈사람 만들기 랭킹" title="눈사람 만들기 랭킹" onClick={onRank}>
        <Trophy />
      </button>
      <button className="snow-hint" aria-live="polite" disabled={!shortcut}
        aria-keyshortcuts={shortcut === 'F' ? 'E F' : shortcut} onClick={action}>
        {shortcut && <kbd>{shortcut === 'F' ? 'E / F' : hint === '눈 굴리기' ? '방향키 + E' : shortcut}</kbd>}
        {hint}
      </button>
      <button className="v-round" onClick={onWish} disabled={flying} title="소원 카드" aria-label="소원 카드">
        <Star />
      </button>
      {photo && (
        <button className="v-round" onClick={save} aria-label="들판 사진 저장" title="들판 사진 저장">
          <Camera />
        </button>
      )}
    </div>
  )
}
