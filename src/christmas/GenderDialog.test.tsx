import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { GenderDialog } from './GenderDialog'

beforeEach(() => {
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) { this.open = true },
    close(this: HTMLDialogElement) { this.open = false },
  })
})

afterEach(cleanup)

it('opens without choosing a gender and allows skipping without saving', () => {
  const save = vi.fn()
  const dismiss = vi.fn()
  render(<GenderDialog current={null} editing={false} onSave={save} onDismiss={dismiss} />)
  expect(screen.getByRole('dialog', { name: '성별 설정' })).toBeVisible()
  expect(screen.queryByRole('radio', { checked: true })).toBeNull()
  expect(screen.getByRole('button', { name: '저장하고 계속' })).toBeDisabled()
  fireEvent.click(screen.getByText('나중에'))
  expect(dismiss).toHaveBeenCalledOnce()
  expect(save).not.toHaveBeenCalled()
})

it('keeps the choice on failure, allows retry and blocks dismissal during save', async () => {
  const save = vi.fn().mockRejectedValueOnce(new Error()).mockReturnValueOnce(new Promise(() => {}))
  const dismiss = vi.fn()
  render(<GenderDialog current={null} editing={false} onSave={save} onDismiss={dismiss} />)
  fireEvent.click(screen.getByRole('radio', { name: '여성' }))
  fireEvent.click(screen.getByText('저장하고 계속'))
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(screen.getByRole('radio', { name: '여성' })).toBeChecked()
  fireEvent.click(screen.getByText('저장하고 계속'))
  expect(save).toHaveBeenNthCalledWith(2, 'female')
  expect(screen.getByText('나중에')).toBeDisabled()
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
  expect(dismiss).not.toHaveBeenCalled()
})

it('preselects the saved gender and only clears it on confirmation', () => {
  const save = vi.fn()
  render(<GenderDialog current="male" editing onSave={save} onDismiss={vi.fn()} />)
  expect(screen.getByRole('radio', { name: '남성' })).toBeChecked()
  fireEvent.click(screen.getByRole('radio', { name: '설정 지우기' }))
  expect(save).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('저장'))
  expect(save).toHaveBeenCalledWith(null)
})
