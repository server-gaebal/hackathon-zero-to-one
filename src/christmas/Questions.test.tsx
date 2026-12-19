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
    expect(screen.getByLabelText('세부 정보')).toHaveValue('달빛 카페')
    await click('다음')
    await user.click(screen.getAllByText('학생')[0])
    await user.type(screen.getByLabelText('나의 학교명'), '눈꽃대학교')
    await user.click(screen.getAllByText('직업')[1])
    for(let i=0;i<3;i++) await click('다음')
    await click('답변 확인')
    for (const checkbox of screen.getAllByRole('checkbox')) await user.click(checkbox)
    await click('기억 봉인하기')
    expect(onSeal).toHaveBeenCalledExactlyOnceWith({
      type:'A',self:{name:'하은',occupation:{type:'student',name:'눈꽃대학교'}},
      partner:{name:'봄이',ageRelation:'same',occupation:{type:'job',name:'작가'}},
      meetingPlace:{type:'cafe',detail:'달빛 카페'},
      relationship:{startedAt:'2023-12-25',durationYears:1,durationMonths:6},
    })
  } finally {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
})
