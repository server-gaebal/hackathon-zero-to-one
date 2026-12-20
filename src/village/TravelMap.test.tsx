import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TravelMap } from './TravelMap'
import { plazaFromHash, plazas } from './plazas'
import { roastResult } from './treats'

afterEach(cleanup)

it('keeps every village destination reachable and identifies the current stop', () => {
  const close = vi.fn()
  const stories = vi.fn()
  const dates = vi.fn()
  render(<TravelMap place="garden" close={close} stories={stories} dates={dates} />)
  const links = screen.getAllByRole('link')
  expect(links).toHaveLength(6)
  for (const [id, label] of Object.entries(plazas)) {
    const link = screen.getByRole('link', { name: new RegExp(label) })
    expect(link.getAttribute('href')).toBe('#' + id)
    expect(link.getAttribute('aria-current')).toBe(id === 'garden' ? 'location' : null)
    expect(plazaFromHash('#' + id)).toBe(id)
  }
  fireEvent.click(screen.getByRole('link', { name: /재회의 정원/ }))
  fireEvent.click(screen.getByText('사연 게시판'))
  fireEvent.click(screen.getByText('소개팅'))
  for (const action of [close, stories, dates]) expect(action).toHaveBeenCalledOnce()
  expect(plazaFromHash('#constructor')).toBe('post')
  expect(plazaFromHash('#unknown')).toBe('post')
})

it('reports the direction of the timing error without changing the ranking unit', () => {
  expect(roastResult(3.3)).toEqual({ id: 'gold', score: 0, feedback: '정확해요!' })
  expect(roastResult(3.1)).toMatchObject({ score: 200, feedback: '200ms 빨랐어요' })
  expect(roastResult(3.5)).toMatchObject({ score: 200, feedback: '200ms 늦었어요' })
})
