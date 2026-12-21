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
  const processing = screen.getByRole('checkbox', { name: /답변 처리/ })
  const matching = screen.getByRole('checkbox', { name: /성인임을 확인하고 기억 매칭에 참여/ })
  expect(matching).not.toBeChecked()
  await user.click(processing)
  expect(seal).toBeDisabled()
  await user.click(matching)
  await user.click(seal)
  const [answers] = onSeal.mock.calls[0]
  expect(answers.self.name).toBe(paired ? '이봄날' : '김가람')
  expect(answers.partner).not.toHaveProperty('birthday')
})

it('imports compatible local memories only on request and does not submit birthday or message', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  const stored = JSON.stringify({kind:'red',message:'개인 편지',memories:['봄이','달빛 카페','작가','동갑','2023-12-25','1년 반','12월 25일']})
  vi.stubGlobal('localStorage',{getItem:(key:string)=>key==='post.xletter'?stored:null})
  try {
    const user=userEvent.setup()
    const onSeal=vi.fn<(answers:Answers)=>Promise<undefined>>().mockResolvedValue(undefined)
    render(<Questions fromPost actor="A" signedIn busy={false} onBack={vi.fn()} onSeal={onSeal}/>)
    const click=(name:string)=>user.click(screen.getByRole('button',{name}))
    expect(screen.getByLabelText('상대의 이름')).toHaveValue('')
    await click('이 기기의 X 기억 불러오기')
    await user.type(screen.getByLabelText('나의 이름'), '하은')
    await click('다음')
    await click('카페')
    expect(screen.queryByRole('textbox')).toBeNull()
    await click('다음')
    await user.click(screen.getAllByText('학생')[0])
    await user.click(screen.getAllByText('직장인')[1])
    expect(screen.queryByRole('textbox')).toBeNull()
    for(let i=0;i<3;i++) await click('다음')
    await click('답변 확인')
    for (const checkbox of screen.getAllByRole('checkbox')) await user.click(checkbox)
    await click('기억 봉인하기')
    expect(onSeal).toHaveBeenCalledExactlyOnceWith({
      type:'A',self:{name:'하은',occupation:{type:'student'}},
      partner:{name:'봄이',ageRelation:'same',occupation:{type:'job'}},
      meetingPlace:{type:'cafe'},
      relationship:{startedAt:'2023-12',durationYears:1,durationMonths:6},
    })
  } finally {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
})

it('imports old drafts and saves only the categories and start month on confirmation', async () => {
  const categories = {
    self: { name: '하은', role: 'student' }, partner: { name: '봄이', role: 'job' },
    place: 'introduction', age: 'older', start: '2023-12', years: '1', months: '6',
  }
  const previous = JSON.stringify({
    ...categories, location: '카페', gap: '2', start: '2023-12-25',
    self: { ...categories.self, detail: '학교명' }, partner: { ...categories.partner, detail: '직업명' },
  })
  const setItem = vi.fn()
  vi.stubGlobal('localStorage', { getItem: () => previous, setItem })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  try {
    const user = userEvent.setup()
    render(<Questions actor="A" signedIn={false} paired busy={false} onBack={vi.fn()} onSeal={vi.fn()} />)
    const click = (name: string) => user.click(screen.getByRole('button', { name }))
    await click('저장한 답변 불러오기')
    for (let i = 0; i < 5; i++) await click('다음')
    await click('답변 확인')
    expect(screen.getByText('지인 소개')).toBeVisible()
    expect(screen.getByText('2023-12')).toBeVisible()
    expect(setItem).not.toHaveBeenCalled()
    await click('이 기기에만 저장하기')
    expect(setItem).toHaveBeenCalledOnce()
    expect(JSON.parse(setItem.mock.calls[0][1])).toEqual(categories)
  } finally {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
})
