import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Christmas } from './Christmas'

const { rpc, user } = vi.hoisted(() => {
  vi.stubEnv('VITE_MEMORY_MODE', 'demo')
  return { rpc: vi.fn(), user: vi.fn(async (): Promise<string | null> => 'test') }
})
vi.mock('./GenderSetting', () => ({ GenderSetting: () => null }))
vi.mock('./Guide', () => ({ Guide: () => null }))
vi.mock('./google', () => ({
  client: { rpc },
  currentGoogleUser: user,
  requireGoogle: async () => 'test',
  onAccountChange: () => undefined,
}))

afterEach(() => {
  cleanup()
  history.replaceState(null, '', '/')
  vi.restoreAllMocks()
  rpc.mockReset()
})

it.each([false, true])(
  'shows consent only when the second sealed letter returns a match (%s)',
  async (matches) => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    history.replaceState(null, '', '/?mailbox=memory')
    const letter = {
      self: '이**',
      partner: '김**',
      place: 'cafe',
      sealedAt: '2026-12-19T00:00:00Z',
    }
    const box = {
      letters: { A: { ...letter, id: 'a' }, B: { ...letter, id: 'b' } },
      released: false,
      room: { state: 'unavailable' },
    }
    rpc
      .mockResolvedValueOnce({ data: { ...box, letters: { A: box.letters.A } } })
      .mockResolvedValueOnce({ data: { ...box, room: matches ? { state: 'candidate', room: 'test' } : box.room } })
    render(<Christmas />)
    const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
    fireEvent.click(await screen.findByText('상대 입장에서 편지 쓰기'))
    expect(screen.queryByRole('group', { name: '데모 참여자' })).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.queryByText(/가상 인물만 사용해 주세요/)).toBeNull()
    expect(screen.queryByText('시작하기')).toBeNull()
    const tree = (n: number) => {
      expect(document.querySelectorAll('.memory-steps span')).toHaveLength(6)
      expect(screen.getByAltText('기억 트리 · 장식 ' + n + '/6')).toHaveAttribute(
        'src',
        expect.stringContaining('memory-tree-' + n + '.webp'),
      )
    }
    tree(0)
    const fill = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } })
    expect(screen.queryByText(/예시 입력|하은|도현/)).toBeNull()
    fill('나의 이름', '이봄날')
    fill('상대의 이름', '김가람')
    tree(1)
    click('다음')
    click('학교')
    click('도서관')
    tree(2)
    expect(screen.getByLabelText('세부 정보')).toHaveValue('도서관')
    click('직장')
    tree(1)
    expect(screen.getByLabelText('세부 정보')).toHaveValue('')
    click('학교')
    click('강의실')
    click('다음')
    fireEvent.click(screen.getAllByText('직업')[0])
    fill('나의 직업명', '작가')
    fireEvent.click(screen.getAllByText('학생')[1])
    fill('상대의 학교명', '가상학교')
    tree(3)
    click('다음')
    click('연상')
    fill('몇 살 연상인가요?', '0')
    tree(3)
    click('다음')
    expect(screen.getByRole('alert')).toHaveTextContent('나이 차이')
    click('동갑')
    expect(screen.queryByLabelText(/몇 살/)).toBeNull()
    click('연하')
    expect(screen.getByLabelText('몇 살 연하인가요?')).toHaveValue('')
    fill('몇 살 연하인가요?', '3')
    tree(4)
    click('다음')
    expect(screen.queryByRole('button', { name: /12-25/ })).toBeNull()
    fill('사귀기 시작한 날', '2023-04-12')
    tree(5)
    click('다음')
    click('6개월')
    tree(6)
    click('답변 확인')
    tree(6)
    expect(screen.getByText('3살 연하')).toBeVisible()
    fireEvent.click(screen.getAllByText('수정')[3])
    fill('몇 살 연하인가요?', '')
    tree(5)
    click('수정 취소')
    tree(6)
    for (const checkbox of screen.getAllByRole('checkbox')) fireEvent.click(checkbox)
    click('기억 봉인하기')
    if (matches) await screen.findByText('대화 수락')
    else {
      await screen.findByText('현재 매칭된 편지가 없어요.')
      expect(screen.queryByText('대화 수락')).toBeNull()
    }
    expect(screen.queryByText('편지 철회·삭제')).toBeNull()
    expect(screen.getByText('상대 입장에서 보기')).toBeVisible()
    expect(rpc.mock.calls.map(([, arg]) => arg.command.action)).toEqual(['read', 'seal'])
  },
)

it('opens the inbox without starting a new letter when signed out', async () => {
  history.replaceState(null, '', '/?mailbox=inbox')
  user.mockResolvedValueOnce(null)
  render(<Christmas />)
  expect(await screen.findByText('Google로 내 편지 찾기')).toBeVisible()
  expect(screen.queryByText('시작하기')).toBeNull()
  expect(rpc).not.toHaveBeenCalled()
})

it('distinguishes a failed account lookup from an empty inbox and retries', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  history.replaceState(null, '', '/?mailbox=inbox')
  rpc.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({
    data: { letters: {}, released: false, room: { state: 'unavailable' } },
  })
  render(<Christmas />)
  expect(await screen.findByRole('alert')).toHaveTextContent('연결하지 못했어요')
  fireEvent.click(screen.getByText('다시 불러오기'))
  expect(await screen.findByText(/아직 봉인한 편지가 없어요/)).toBeVisible()
  expect(screen.queryByText('시작하기')).toBeNull()
  fireEvent.click(screen.getByText('X 정보 입력'))
  expect(screen.getByText('질문 1 / 6')).toBeVisible()
})

it('shows the sealed account letter directly from the inbox', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  history.replaceState(null, '', '/?mailbox=inbox')
  rpc.mockResolvedValueOnce({
    data: {
      letters: {
        A: {
          id: 'one',
          self: '가**',
          partner: '나**',
          place: 'school',
          sealedAt: '2026-12-01T00:00:00Z',
        },
      },
      released: false,
      room: { state: 'unavailable' },
    },
  })
  render(<Christmas />)
  expect(await screen.findByText('가** · 나**')).toBeVisible()
  expect(screen.getByText('편지 철회·삭제')).toBeEnabled()
  expect(screen.getByText('현재 매칭된 편지가 없어요.')).toBeVisible()
  expect(screen.getByRole('button', { name: /매칭 이메일 알림 · 1,100원 체험/ })).toBeVisible()
  expect(screen.getByText(/결제와 이메일 발송을/)).toBeVisible()
  expect(screen.queryByRole('timer')).toBeNull()
  expect(screen.queryByRole('button', { name: /결제/ })).toBeNull()
  expect(screen.queryByText('시작하기')).toBeNull()
})

it('opens X questions directly for a guest without a start or sign-in step', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  history.replaceState(null, '', '/?mailbox=memory')
  user.mockResolvedValueOnce(null)
  render(<Christmas />)
  expect(await screen.findByText('질문 1 / 6')).toBeVisible()
  expect(screen.getByRole('main')).not.toHaveTextContent(/두 사람의 이야기를|가상 인물|시작하기|Google/)
  expect(screen.queryByTitle('X우체국 알림')).toBeNull()
  expect(rpc).not.toHaveBeenCalled()
})
