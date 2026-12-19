import { useState } from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Billboards, PromotionCard, useBillboards } from '../../src/village/Billboards'
import { inquiries, placements, type Promotion, type PublicPlaza } from '../../src/village/promotions'

afterEach(cleanup)

it.each(['common', 'snow', 'camp'] as const)('shows only the configured %s signs', (place: PublicPlaza) => {
  const select = vi.fn()
  function Scene() {
    return <Billboards place={place} boards={useBillboards()} onSelect={select} />
  }
  render(<Scene />)
  const ads = Object.values(placements[place]).flat()
  expect(screen.queryAllByRole('button')).toHaveLength(ads.length)
  expect(screen.queryByRole('link')).toBeNull()
  for (const ad of ads) {
    fireEvent.click(screen.getByRole('button', { name: `광고 · ${ad.name} ${ad.caption}` }))
    expect(select).toHaveBeenLastCalledWith(ad)
  }
})

it('opens each central plaza ad with its own thumbnail and destination', () => {
  function Square() {
    const [ad, select] = useState<Promotion>()
    return (
      <>
        <Billboards place="common" boards={useBillboards()} onSelect={select} />
        {ad && <PromotionCard ad={ad} place="common" title="중앙 광장" />}
      </>
    )
  }
  render(<Square />)
  const destinations = {
    인프런: 'https://www.inflearn.com/',
    YAPP: 'https://www.yapp.co.kr/',
    구름: 'https://goorm.co/',
    제로초TV: 'https://www.youtube.com/channel/UCp-vBtwvBmDiGqjvLjChaJw',
  }
  const thumbnails = new Set<string>()
  for (const [name, url] of Object.entries(destinations)) {
    const button = screen.getByRole('button', { name: new RegExp(name) })
    const thumbnail = within(button).getByAltText<HTMLImageElement>('')
    expect(thumbnail.src).toBeTruthy()
    thumbnails.add(thumbnail.src)
    fireEvent.click(button)
    expect(screen.getByText('중앙 광장 · 광고 시안')).toBeVisible()
    const detail = within(screen.getByRole('heading')).getByAltText<HTMLImageElement>('')
    expect(detail.src).toBe(thumbnail.src)
    expect(screen.getByRole('link')).toHaveAttribute('href', url)
  }
  expect(thumbnails.size).toBe(4)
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
