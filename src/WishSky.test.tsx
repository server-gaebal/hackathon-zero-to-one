import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useWishSky } from './WishSky'

function Editor() {
  const { sky, launch, flying } = useWishSky('소원이 별이 됐어요.')
  return (
    <>
      <button disabled={flying} onClick={() => launch(document.createElement('canvas'))}>
        소원카드 날리기
      </button>
      {sky}
    </>
  )
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function setup(reduced: boolean) {
  const drawImage = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage, setTransform: vi.fn(), clearRect: vi.fn(), beginPath: vi.fn(),
    moveTo: vi.fn(), quadraticCurveTo: vi.fn(), fill: vi.fn(), save: vi.fn(),
    translate: vi.fn(), rotate: vi.fn(), scale: vi.fn(), roundRect: vi.fn(),
    clip: vi.fn(), restore: vi.fn(),
  } as unknown as CanvasRenderingContext2D)
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
  const frame = vi.fn<(cb: FrameRequestCallback) => number>().mockReturnValue(42)
  vi.stubGlobal('requestAnimationFrame', frame)
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  render(<Editor />)
  return { drawImage, frame, send: screen.getByRole('button', { name: '소원카드 날리기' }) }
}

it('flies the preview only once per click and leaves the star after releasing the card', () => {
  const { send, drawImage, frame } = setup(false)
  fireEvent.click(send)
  // The first draw takes a snapshot. The first animation frame paints that copy.
  expect(drawImage).toHaveBeenCalledTimes(2)
  expect(drawImage.mock.calls[1][0]).not.toBe(drawImage.mock.calls[0][0])
  expect(send).toBeDisabled()
  expect(document.querySelector('.wish-sky canvas')).not.toBeNull()
  act(() => frame.mock.calls[0][0](performance.now() + 4000))
  expect(document.querySelector('.wish-sky canvas')).toBeNull()
  expect(screen.getByRole('status')).toHaveTextContent('소원이 별이 됐어요.')
  expect(send).toBeEnabled()
  fireEvent.click(send)
  expect(document.querySelectorAll('.wish-light')).toHaveLength(2)
})

it('places the star immediately when reduced motion is enabled', () => {
  const { send, frame } = setup(true)
  fireEvent.click(send)
  expect(frame).not.toHaveBeenCalled()
  expect(document.querySelectorAll('.wish-light')).toHaveLength(1)
  expect(document.querySelector('.wish-night')).toBeNull()
  expect(send).toBeEnabled()
})
