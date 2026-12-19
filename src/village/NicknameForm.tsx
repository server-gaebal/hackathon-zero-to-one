import { useState } from 'react'
import { art } from './world'
import { validNickname } from './nickname'
import './nickname.css'

export function NicknameForm({ initial = '', notice, submit }: { initial?: string; notice?: string; submit: (name: string) => void }) {
  const [value, setValue] = useState(initial)
  const name = validNickname(value)
  return (
    <form className="winter-name" onSubmit={event => {
      event.preventDefault()
      if (name) submit(name)
    }}>
      {!initial && <strong className="winter-wordmark">x-mas</strong>}
      {!initial && <img src={art('sol-wave')} alt="" />}
      {notice && <p role="status">{notice}</p>}
      <h2 id="panel-title">{initial ? '닉네임 바꾸기' : '마을에서 뭐라고 부를까?'}</h2>
      <p>광장에서 다른 사람에게 보이는 이름이에요.<br />실명이나 연락처는 적지 마세요.</p>
      <input aria-label="닉네임" aria-describedby="name-guide" autoComplete="off" maxLength={8}
        placeholder="예) 첫눈송이" value={value} onChange={event => setValue(event.target.value)} />
      <small id="name-guide" aria-live="polite">
        {value && !name ? '한글이나 영문을 포함해 2~8자로 적어 주세요.' : '한글·영문·숫자 2~8자 · 이 브라우저에 저장돼요'}
      </small>
      <button disabled={!name}>{initial ? '이름 저장하기' : '마을 들어가기'}</button>
    </form>
  )
}
