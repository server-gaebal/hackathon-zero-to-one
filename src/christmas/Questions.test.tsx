import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { Questions, type Answers } from './Questions'

vi.mock('./Guide', () => ({ Guide: () => null }))
afterEach(cleanup)

it.each([false, true])('reviews six synthetic answers and requires both consents (paired %s)', async paired => {
  const user = userEvent.setup()
  const onSeal = vi.fn<(answers: Answers) => Promise<undefined>>().mockResolvedValue(undefined)
  render(<Questions actor="A" signedIn={false} busy={false} onBack={vi.fn()} onSeal={onSeal}
    paired={paired} expiresAt="2027-01-02T03:00:00Z" />)
  const button = (name: string) => screen.getByRole('button', { name })
  expect(screen.queryByRole('button', { name: /B의 답변/ }) !== null).toBe(paired)
  await user.click(button('예시 입력 · ' + (paired ? 'B' : 'A') + '의 답변 6개'))
  for (let i = 0; i < 5; i++) await user.click(button('다음'))
  await user.click(button('답변 확인'))
  expect(screen.getByText(paired ? /2027/ : /30일/)).toBeVisible()
  expect(screen.getByRole('link', { name: '개인정보 처리방침' })).toHaveAttribute('href', '/privacy.html')
  const seal = button('Google로 가입하고 봉인하기')
  const [processing, matching] = screen.getAllByRole('checkbox')
  await user.click(processing)
  expect(seal).toBeDisabled()
  await user.click(matching)
  await user.click(seal)
  const [answers] = onSeal.mock.calls[0]
  expect(answers.self.name).toBe(paired ? '이봄날' : '김가람')
  expect(answers.partner).not.toHaveProperty('birthday')
})
