import { Mail } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { t } from './locale'
import './genderDialog.css'

export type Gender = import('../types/database.types').ProfileGender
type Props = {
  current: Gender | null
  editing: boolean
  onSave: (value: Gender | null) => Promise<void>
  onDismiss: () => void
}

export function GenderDialog({ current, editing, onSave, onDismiss }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [choice, choose] = useState<Gender | null>(editing ? current : null)
  const [status, setStatus] = useState<'ready' | 'saving' | 'error'>('ready')
  const saving = status === 'saving'
  const options: [Gender | null, string][] = [
    ['male', t('남성', 'Male', '男性')],
    ['female', t('여성', 'Female', '女性')],
  ]
  if (editing && current) options.push([null, t('설정 지우기', 'Clear selection', '設定を削除')])

  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    node.querySelector<HTMLInputElement>('input:checked')?.focus()
    return () => node.close()
  }, [])

  async function save() {
    if (saving || choice === current) return
    setStatus('saving')
    try {
      await onSave(choice)
    } catch {
      setStatus('error')
    }
  }

  return (
    <dialog ref={dialog} className="gender-dialog" aria-labelledby="gender-title" aria-describedby="gender-note"
      onCancel={event => {
        event.preventDefault()
        if (!saving) onDismiss()
      }}>
      <h2 id="gender-title"><Mail aria-hidden="true" />{t('성별 설정', 'Gender', '性別の設定')}</h2>
      <p id="gender-note" className="muted">{t(
        '내 계정에만 저장돼요. 다른 사람에게 공개되지 않고 매칭에도 영향을 주지 않아요.',
        'Only you can see this setting. It stays in your account and doesn’t affect matching.',
        'ご自身のアカウントにのみ保存されます。他の人には表示されず、マッチングにも影響しません。'
      )}</p>
      <fieldset disabled={saving} aria-labelledby="gender-title">
        {options.map(([value, label]) => (
          <label key={value ?? 'clear'}>
            <input type="radio" name="gender" value={value ?? ''} checked={choice === value}
              onChange={() => { choose(value); setStatus('ready') }} />
            {label}
          </label>
        ))}
      </fieldset>
      {status === 'error' && <p role="alert" className="error">{t(
        '저장하지 못했어요. 다시 시도해 주세요.', 'Could not save. Please try again.', '保存できませんでした。もう一度お試しください。'
      )}</p>}
      <div className="actions">
        <button type="button" disabled={saving} onClick={onDismiss}>
          {editing ? t('취소', 'Cancel', 'キャンセル') : t('나중에', 'Later', 'あとで')}
        </button>
        <button type="button" className="primary" disabled={saving || choice === current} onClick={save}>
          {saving ? t('저장 중…', 'Saving…', '保存中…') : editing
            ? t('저장', 'Save', '保存') : t('저장하고 계속', 'Save and continue', '保存して続ける')}
        </button>
      </div>
    </dialog>
  )
}
