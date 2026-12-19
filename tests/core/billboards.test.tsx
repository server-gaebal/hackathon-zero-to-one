import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Billboards, PromotionCard, useBillboards } from '../../src/village/Billboards'
import { inquiries, placements, type PublicPlaza } from '../../src/village/promotions'

afterEach(cleanup)

it.each(['common', 'snow', 'camp'] as const)('shows only the configured %s signs', (place: PublicPlaza) => {
  const select = vi.fn()
  function Scene() {
    return <Billboards place={place} boards={useBillboards()} onSelect={select} />
  }
  render(<Scene />)
  const ads = Object.values(placements[place])
  expect(screen.queryAllByRole('button')).toHaveLength(ads.length)
  expect(screen.queryByRole('link')).toBeNull()
  for (const ad of ads) {
    fireEvent.click(screen.getByRole('button', { name: `광고 · ${ad.name} ${ad.caption}` }))
    expect(select).toHaveBeenLastCalledWith(ad)
  }
})

it('keeps the inquiry destination specific to its plaza', () => {
  const ad = {name: 'Example', caption: 'Test', description: 'Example', color: '#115599', icon: 'book', url: 'https://example.org/'} as const
  const original = inquiries.common
  inquiries.common = 'https://example.org/inquire'
  try {
    const { rerender } = render(<PromotionCard ad={ad} place="common" title="중앙 광장" />)
    const [site, form] = screen.getAllByRole('link')
    expect(site).toHaveAttribute('href', ad.url)
    expect(site).toHaveAttribute('rel', 'noopener noreferrer sponsored')
    expect(form).toHaveAttribute('href', inquiries.common)
    rerender(<PromotionCard ad={ad} place="snow" title="눈사람 들판" />)
    expect(screen.queryByRole('link', { name: '중앙 광장 광고 문의' })).toBeNull()
  } finally {
    inquiries.common = original
  }
})
