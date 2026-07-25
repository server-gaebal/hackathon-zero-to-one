import { type FormEvent, useEffect, useState } from 'react'
import type { DemoEntryRepository } from './features/demo-board/demo-entry'

type AppProps = {
  repository: DemoEntryRepository
  mode: 'preview' | 'live'
  configurationMessage?: string
}

export function App({ repository, mode, configurationMessage }: AppProps) {
  const [entries, setEntries] = useState<Awaited<ReturnType<DemoEntryRepository['list']>>>([])
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [status, setStatus] = useState('')
  const [listError, setListError] = useState(false)
  const [listAttempt, setListAttempt] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [createError, setCreateError] = useState(false)

  useEffect(() => {
    let isActive = true
    setIsLoading(true)
    void repository.list().then(
      (loadedEntries) => {
        if (!isActive) return
        setEntries(loadedEntries)
        setListError(false)
      },
      () => {
        if (!isActive) return
        setListError(true)
      },
    ).finally(() => {
      if (isActive) setIsLoading(false)
    })

    return () => {
      isActive = false
    }
  }, [repository, listAttempt])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isLoading || isCreating) return

    setIsCreating(true)
    setCreateError(false)
    setStatus('')
    try {
      const entry = await repository.create({ title, detail })
      setEntries((current) => [entry, ...current])
      setTitle('')
      setDetail('')
      setStatus(
        mode === 'preview'
          ? 'Saved in preview. Connect Supabase to share it.'
          : 'Saved to your shared board.',
      )
    } catch {
      setCreateError(true)
    } finally {
      setIsCreating(false)
    }
  }

  function handleRetry() {
    setListError(false)
    setIsLoading(true)
    setListAttempt((attempt) => attempt + 1)
  }

  return (
    <main className="app-shell">
      <header className="masthead">
        <div className="masthead-bar">
          <p className="eyebrow">Demo momentum board</p>
          <p className={`mode-badge mode-badge--${mode}`}>
            <span aria-hidden="true" />
            {mode === 'preview' ? 'Preview mode' : 'Live mode'}
          </p>
        </div>
        <h1>Launchline</h1>
        <p className="hero-copy">Turn one crisp proof point into a demo story people can repeat.</p>
        {configurationMessage ? <p className="configuration-message">{configurationMessage}</p> : null}

        <ol className="runway" aria-label="Demo phases">
          <li>
            <strong>01</strong>
            <span>Frame</span>
          </li>
          <li>
            <strong>02</strong>
            <span>Build</span>
          </li>
          <li>
            <strong>03</strong>
            <span>Ship</span>
          </li>
        </ol>
      </header>

      <div className="board-layout">
        <section className="editor" aria-labelledby="new-moment-heading">
          <p className="section-kicker">Add a proof point</p>
          <h2 id="new-moment-heading">Capture the moment</h2>
          <p>Make the value visible in one sentence before the room asks how it works.</p>
          <form onSubmit={handleSubmit}>
            {mode === 'live' ? (
              <p className="configuration-message" role="note">
                Anything you save here is public on the internet. Do not enter sensitive information.
              </p>
            ) : null}
            <label>
              Moment title
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={80}
                required
              />
            </label>
            <label>
              Why it matters
              <textarea
                value={detail}
                onChange={(event) => setDetail(event.target.value)}
                maxLength={240}
                required
              />
            </label>
            <button type="submit" disabled={isLoading || isCreating}>
              Save moment
            </button>
          </form>
          {createError ? <p className="form-message form-message--error" role="alert">Could not save this moment.</p> : null}
          {status ? <p className="form-message form-message--success" role="status">{status}</p> : null}
        </section>

        <section className="moment-board" aria-labelledby="moments-heading">
          <div className="board-heading">
            <div>
              <p className="section-kicker">Runway log</p>
              <h2 id="moments-heading">Demo moments</h2>
            </div>
            <p className="entry-count">{entries.length} logged</p>
          </div>
          {listError ? (
            <div className="load-error" role="alert">
              <p>Could not load moments.</p>
              <button type="button" onClick={handleRetry} disabled={isLoading || isCreating}>
                Retry
              </button>
            </div>
          ) : null}
          {isLoading ? (
            <p className="loading-message">Loading demo moments…</p>
          ) : !listError && entries.length === 0 ? (
            <p className="empty-state">No demo moments yet. Add the first proof point.</p>
          ) : entries.length > 0 ? (
            <ul className="moment-list">
              {entries.map((entry) => (
                <li className="moment-card" key={entry.id}>
                  <div>
                    <h3>{entry.title}</h3>
                    <p>{entry.detail}</p>
                  </div>
                  <time dateTime={entry.createdAt}>{entry.createdAt.slice(0, 10)}</time>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>
    </main>
  )
}
