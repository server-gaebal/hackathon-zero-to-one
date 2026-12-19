import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCheck, ChevronRight, Heart, MailOpen, MessageCircle } from 'lucide-react'
import type { Actor } from './demo'
import { t } from './locale'
import { useRoomSync } from './useRoomSync'
import './notifications.css'

const paired = import.meta.env.VITE_MEMORY_MODE === 'paired'
export type Viewed = { expected: string; seen: number }
type Feed =
  | { state: 'unavailable' }
  | {
      state: 'candidate' | 'waiting' | 'connected'
      room: string
      count: number
      unread: number
      matchNew: boolean
      chatNew: boolean
    }

let google: Promise<typeof import('./google')> | undefined
function loadGoogle() {
  return (google ??= import('./google').catch((error) => {
    google = undefined
    throw error
  }))
}

async function fetchFeed(owner: string, actor: Actor, viewed?: Viewed) {
  const { client } = await loadGoogle()
  const session = (await client?.auth.getSession())?.data.session
  if (!client || !session || session.user.id !== owner) throw new Error('Account changed')
  const { data, error } = await client
    .rpc('memory_inbox_feed', {
      mode: paired ? 'paired' : 'demo',
      actor,
      ...viewed,
    })
    .setHeader('Authorization', 'Bearer ' + session.access_token)
  if (error || !data) throw new Error('Notifications unavailable')
  return data as Feed
}

export function useReadPosition(owner: string | null, actor: Actor, viewed?: Viewed) {
  const [retry, setRetry] = useState(false)
  useEffect(() => {
    let active = true
    if (owner && viewed)
      void fetchFeed(owner, actor, viewed).then(
        () => {
          if (active) setRetry(false)
        },
        () => {
          if (active) setRetry(true)
        },
      )
    return () => {
      active = false
    }
  }, [owner, actor, viewed])
  useRoomSync(!!owner && !!viewed && retry, 12000, async (active) => {
    if (!owner || !viewed) return
    try {
      await fetchFeed(owner, actor, viewed)
      if (active()) setRetry(false)
    } catch {
      /* Retry only while the same room is open. */
    }
  })
}

export function MailboxFeed({ live }: { live: boolean }) {
  const [owner, setOwner] = useState<string | null>()
  useEffect(() => {
    if (!live) return
    let active = true
    let unsubscribe: (() => void) | undefined
    void loadGoogle()
      .then(({ client }) => {
        if (!active) return
        if (!client) return setOwner(null)
        const listener = client.auth.onAuthStateChange((_, session) => {
          if (active) setOwner(session?.user.app_metadata.provider === 'google' ? session.user.id : null)
        })
        unsubscribe = () => listener.data.subscription.unsubscribe()
      })
      .catch(() => {
        if (active) setOwner(null)
      })
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [live])
  if (!live) return <p className="v-note">온라인 편지함에 연결하면 매칭과 새 메시지 알림을 확인할 수 있어요.</p>
  if (owner === undefined) return <p role="status">편지함을 확인하고 있어요.</p>
  if (!owner)
    return (
      <button className="v-choice green" onClick={() => location.assign('?mailbox=inbox&open=room')}>
        <MailOpen />
        로그인하고 알림 확인
        <ChevronRight />
      </button>
    )
  return (
    <Notifications
      key={owner}
      owner={owner}
      actor="A"
      onVisit={() => location.assign('?mailbox=inbox&open=room')}
    />
  )
}

export function Notifications({
  owner,
  actor,
  onVisit,
}: {
  owner: string
  actor: Actor
  onVisit: () => void
}) {
  const [feed, setFeed] = useState<Feed>()
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const version = useRef(0)
  const refresh = useCallback(
    async (read?: Viewed) => {
      if (!owner) return
      const id = ++version.current
      try {
        const next = await fetchFeed(owner, actor, read)
        if (id === version.current) {
          setFeed(next)
          setFailed(false)
        }
      } catch {
        if (id === version.current) setFailed(true)
      }
    },
    [owner, actor],
  )
  useEffect(() => {
    void refresh()
  }, [refresh])
  useRoomSync(!!owner && !saving, 12000, () => refresh())
  const room = feed && feed.state !== 'unavailable' ? feed : null
  const total = room ? Number(room.matchNew) + Number(room.chatNew) + room.unread : 0
  async function markAll() {
    if (!room) return
    setSaving(true)
    await refresh({ expected: room.room, seen: room.state === 'connected' ? 1 + room.count : 0 })
    setSaving(false)
  }
  const rows = room
    ? [
        ...(room.unread
          ? [
              {
                Icon: MessageCircle,
                label: t(
                  '새 메시지 ' + room.unread + '개',
                  room.unread + ' new messages',
                  '新着メッセージ ' + room.unread + '件',
                ),
                fresh: true,
              },
            ]
          : []),
        ...(room.state === 'connected'
          ? [
              {
                Icon: Heart,
                label: t(
                  '둘 다 수락해 대화가 열렸어요.',
                  'You both agreed to chat.',
                  'お互いに承諾し、チャットが始まりました。',
                ),
                fresh: room.chatNew,
              },
            ]
          : []),
        {
          Icon: MailOpen,
          label: t(
            '비슷한 기억을 담은 편지가 도착했어요.',
            'A letter matches your memories.',
            '似た思い出の手紙が届きました。',
          ),
          fresh: room.matchNew,
        },
      ]
    : []
  return (
    <section className="x-alerts" aria-label="매칭 소식">
      <h3>매칭 소식{total > 0 && <b aria-label={'읽지 않은 소식 ' + total + '개'}>{total}</b>}</h3>
      {failed ? (
        <>
          <p role="alert">
            {t(
              '알림을 불러오지 못했어요.',
              'Could not load notifications.',
              'お知らせを読み込めません。',
            )}
          </p>
          <button className="x-visit" onClick={() => void refresh()}>
            {t('다시 시도', 'Retry', '再試行')}
          </button>
        </>
      ) : !feed ? (
        <p>{t('확인 중…', 'Checking…', '確認中…')}</p>
      ) : !room ? (
        <p>
          {t(
            '아직 매칭된 편지가 없어요. 서로의 기억이 닿으면 여기서 알려드릴게요.',
            'No notifications yet. Matches will appear here.',
            'マッチするとここに表示されます。',
          )}
        </p>
      ) : (
        <>
          {rows.map(({ Icon, label, fresh }) => (
            <button className="x-event" data-new={fresh} key={label} onClick={onVisit}>
              <i>
                <Icon size={20} />
              </i>
              <span>{label}</span>
              <ChevronRight size={18} />
            </button>
          ))}
          <button className="x-read" disabled={saving || !total} onClick={markAll}>
            <CheckCheck size={18} />
            {total
              ? t('모두 읽음 처리', 'Mark all as read', 'すべて既読にする')
              : t('모두 읽었어요', 'All caught up', 'すべて既読です')}
          </button>
        </>
      )}
    </section>
  )
}
