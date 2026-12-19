import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { GenderDialog, type Gender } from './GenderDialog'
import { client } from './google'
import { t } from './locale'

type State = 'check' | 'edit' | 'closed' | 'error' | { current: Gender | null; editing: boolean }
const laterKey = 'merry-post.gender.later'

function initialState(owner: string): State {
  try {
    if (sessionStorage.getItem(laterKey) === owner) return 'closed'
  } catch {
    /* Storage can be disabled in private browsing. */
  }
  return 'check'
}

export function GenderSetting({ owner, busy }: { owner: string; busy: boolean }) {
  const [state, setState] = useState<State>(() => initialState(owner))

  useEffect(() => {
    if (state !== 'check' && state !== 'edit') return
    let active = true
    async function load() {
      const result = await client?.rpc('memory_profile_gender', { expected_owner: owner })
      const value = result?.data
      if (!result || result.error || (value !== null && value !== 'male' && value !== 'female')) {
        throw new Error('Profile unavailable')
      }
      if (active)
        setState(
          state === 'check' && value !== null ? 'closed' : { current: value, editing: state === 'edit' },
        )
    }
    void load().catch(() => {
      if (active) setState('error')
    })
    return () => {
      active = false
    }
  }, [owner, state])

  function close(later: boolean) {
    try {
      if (later) sessionStorage.setItem(laterKey, owner)
      else sessionStorage.removeItem(laterKey)
    } catch {
      /* Only the reminder depends on tab storage. */
    }
    setState('closed')
  }

  async function save(value: Gender | null) {
    const result = await client?.rpc('set_memory_profile_gender', {
      expected_owner: owner,
      selected_gender: value,
    })
    if (!result || result.error || result.data !== value) throw new Error('Profile not saved')
    close(value === null)
  }

  return (
    <>
      <button
        type="button"
        disabled={busy || state === 'check' || state === 'edit'}
        onClick={() => setState('edit')}
      >
        {state === 'error'
          ? t('성별 설정 다시 불러오기', 'Retry gender settings', '性別設定を再読み込み')
          : t('성별 설정', 'Gender settings', '性別の設定')}
      </button>
      {!busy &&
        typeof state === 'object' &&
        createPortal(
          <GenderDialog {...state} onSave={save} onDismiss={() => close(state.current === null)} />,
          document.body,
        )}
    </>
  )
}
