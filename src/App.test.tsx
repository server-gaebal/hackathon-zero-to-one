import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import type { DemoEntry, DemoEntryRepository, NewDemoEntry } from './features/demo-board/demo-entry'
import { createPreviewDemoEntryRepository } from './features/demo-board/preview-demo-entry-repository'

afterEach(cleanup)

describe('App', () => {
  it('adds a demo moment in preview mode', async () => {
    const user = userEvent.setup()
    const bundledEntries: DemoEntry[] = [
      {
        id: 'frame-1',
        title: 'A clear first frame',
        detail: 'The demo opens on the outcome, not the setup.',
        createdAt: '2026-07-25T09:00:00.000Z',
      },
    ]
    const repository: DemoEntryRepository = {
      list: async () => bundledEntries,
      create: async (input: NewDemoEntry) => ({
        id: 'new-1',
        ...input,
        createdAt: '2026-07-25T10:00:00.000Z',
      }),
    }

    render(<App repository={repository} mode="preview" />)

    expect(await screen.findByText('A clear first frame')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Moment title'), 'A one-click result')
    await user.type(
      screen.getByLabelText('Why it matters'),
      'Show the value before the architecture',
    )
    await user.click(screen.getByRole('button', { name: 'Save moment' }))

    expect(await screen.findByText('A one-click result')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Saved in preview. Connect Supabase to share it.',
    )
  })

  it('renders a newly created preview moment exactly once', async () => {
    const user = userEvent.setup()
    const title = 'A single preview proof'

    render(<App repository={createPreviewDemoEntryRepository()} mode="preview" />)

    expect(await screen.findByText('Frame the outcome')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Moment title'), title)
    await user.type(
      screen.getByLabelText('Why it matters'),
      'One submit produces one visible card.',
    )
    await user.click(screen.getByRole('button', { name: 'Save moment' }))

    expect(await screen.findAllByRole('heading', { name: title })).toHaveLength(1)
  })

  it('shows a useful empty invitation', async () => {
    const repository: DemoEntryRepository = {
      list: async () => [],
      create: async (input) => ({
        id: 'new-1',
        ...input,
        createdAt: '2026-07-25T10:00:00.000Z',
      }),
    }

    render(<App repository={repository} mode="preview" />)

    expect(await screen.findByText('No demo moments yet. Add the first proof point.')).toBeInTheDocument()
  })

  it('shows loading progress while moments are requested', () => {
    const repository: DemoEntryRepository = {
      list: () => new Promise(() => undefined),
      create: async (input) => ({
        id: 'new-1',
        ...input,
        createdAt: '2026-07-25T10:00:00.000Z',
      }),
    }

    render(<App repository={repository} mode="preview" />)

    expect(screen.getByText('Loading demo moments…')).toBeInTheDocument()
  })

  it('warns only live boards that saved content is public', () => {
    const repository: DemoEntryRepository = {
      list: () => new Promise(() => undefined),
      create: async (input) => ({
        id: 'new-1',
        ...input,
        createdAt: '2026-07-25T10:00:00.000Z',
      }),
    }
    const { rerender } = render(<App repository={repository} mode="live" />)

    expect(screen.getByRole('note')).toHaveTextContent(
      'Anything you save here is public on the internet. Do not enter sensitive information.',
    )

    rerender(<App repository={repository} mode="preview" />)

    expect(screen.queryByRole('note')).not.toBeInTheDocument()
  })

  it('waits for list completion before accepting a save', async () => {
    const user = userEvent.setup()
    let resolveList: (entries: DemoEntry[]) => void = () => undefined
    const list = new Promise<DemoEntry[]>((resolve) => {
      resolveList = resolve
    })
    const create = vi.fn(async (input: NewDemoEntry): Promise<DemoEntry> => ({
      id: 'new-1',
      ...input,
      createdAt: '2026-07-25T10:00:00.000Z',
    }))
    const repository: DemoEntryRepository = {
      list: async () => list,
      create,
    }

    render(<App repository={repository} mode="preview" />)
    await user.type(screen.getByLabelText('Moment title'), 'A race-free save')
    await user.type(
      screen.getByLabelText('Why it matters'),
      'The initial list cannot overwrite a new card.',
    )

    const saveButton = screen.getByRole('button', { name: 'Save moment' })
    expect(saveButton).toBeDisabled()
    await user.click(saveButton)
    expect(create).not.toHaveBeenCalled()
    expect(screen.queryByRole('heading', { name: 'A race-free save' })).not.toBeInTheDocument()

    resolveList([])
    await screen.findByText('No demo moments yet. Add the first proof point.')
    expect(saveButton).toBeEnabled()
    await user.click(saveButton)

    expect(create).toHaveBeenCalledOnce()
    expect(await screen.findByRole('heading', { name: 'A race-free save' })).toBeInTheDocument()
  })

  it('ignores a stale StrictMode list result after a save', async () => {
    const user = userEvent.setup()
    let resolveFirstList: (entries: DemoEntry[]) => void = () => undefined
    let resolveSecondList: (entries: DemoEntry[]) => void = () => undefined
    const firstList = new Promise<DemoEntry[]>((resolve) => {
      resolveFirstList = resolve
    })
    const secondList = new Promise<DemoEntry[]>((resolve) => {
      resolveSecondList = resolve
    })
    let listCalls = 0
    const list = vi.fn(() => {
      listCalls += 1
      return listCalls === 1 ? firstList : secondList
    })
    const repository: DemoEntryRepository = {
      list,
      create: async (input) => ({
        id: 'new-1',
        ...input,
        createdAt: '2026-07-25T10:00:00.000Z',
      }),
    }

    render(
      <StrictMode>
        <App repository={repository} mode="preview" />
      </StrictMode>,
    )

    expect(list).toHaveBeenCalledTimes(2)
    const saveButton = screen.getByRole('button', { name: 'Save moment' })
    expect(saveButton).toBeDisabled()

    await act(async () => {
      resolveSecondList([])
      await secondList
    })
    expect(saveButton).toBeEnabled()

    await user.type(screen.getByLabelText('Moment title'), 'A StrictMode-safe save')
    await user.type(
      screen.getByLabelText('Why it matters'),
      'The stale first request cannot overwrite this card.',
    )
    await user.click(saveButton)
    expect(
      await screen.findAllByRole('heading', { name: 'A StrictMode-safe save' }),
    ).toHaveLength(1)

    await act(async () => {
      resolveFirstList([
        {
          id: 'stale-1',
          title: 'A stale first result',
          detail: 'This request belongs to the cleaned-up StrictMode effect.',
          createdAt: '2026-07-25T09:00:00.000Z',
        },
      ])
      await firstList
    })

    expect(
      screen.queryAllByRole('heading', { name: 'A StrictMode-safe save' }),
    ).toHaveLength(1)
    expect(screen.queryByText('A stale first result')).not.toBeInTheDocument()
  })

  it('does not show the empty invitation after a list failure', async () => {
    const repository: DemoEntryRepository = {
      list: async () => {
        throw new Error('network unavailable')
      },
      create: async (input) => ({
        id: 'new-1',
        ...input,
        createdAt: '2026-07-25T10:00:00.000Z',
      }),
    }

    render(<App repository={repository} mode="preview" />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load moments.')
    expect(
      screen.queryByText('No demo moments yet. Add the first proof point.'),
    ).not.toBeInTheDocument()
  })

  it('replaces a list error with loading while retry is pending', async () => {
    const user = userEvent.setup()
    let attempts = 0
    let resolveRetry: (entries: DemoEntry[]) => void = () => undefined
    const retry = new Promise<DemoEntry[]>((resolve) => {
      resolveRetry = resolve
    })
    const repository: DemoEntryRepository = {
      list: () => {
        attempts += 1
        return attempts === 1 ? Promise.reject(new Error('network unavailable')) : retry
      },
      create: async (input) => ({
        id: 'new-1',
        ...input,
        createdAt: '2026-07-25T10:00:00.000Z',
      }),
    }

    render(<App repository={repository} mode="preview" />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load moments.')
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(screen.getByText('Loading demo moments…')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    resolveRetry([
      {
        id: 'ship-1',
        title: 'A retry that finishes',
        detail: 'Loading owns the board until the retry resolves.',
        createdAt: '2026-07-25T10:00:00.000Z',
      },
    ])
    expect(await screen.findByText('A retry that finishes')).toBeInTheDocument()
  })

  it('keeps the screen usable and retries after a list failure', async () => {
    const user = userEvent.setup()
    let attempts = 0
    const repository: DemoEntryRepository = {
      list: async () => {
        attempts += 1
        if (attempts === 1) throw new Error('network unavailable')
        return [
          {
            id: 'ship-1',
            title: 'A real deployment',
            detail: 'The board becomes shared when Supabase is connected.',
            createdAt: '2026-07-25T10:00:00.000Z',
          },
        ]
      },
      create: async (input) => ({
        id: 'new-1',
        ...input,
        createdAt: '2026-07-25T10:00:00.000Z',
      }),
    }

    render(<App repository={repository} mode="preview" />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load moments.')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('A real deployment')).toBeInTheDocument()
  })

  it('disables retry while creation is pending after a list failure', async () => {
    const user = userEvent.setup()
    let resolveCreation: (entry: DemoEntry) => void = () => undefined
    const creation = new Promise<DemoEntry>((resolve) => {
      resolveCreation = resolve
    })
    const repository: DemoEntryRepository = {
      list: async () => {
        throw new Error('network unavailable')
      },
      create: async () => creation,
    }

    render(<App repository={repository} mode="preview" />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load moments.')
    await user.type(screen.getByLabelText('Moment title'), 'A guarded save')
    await user.type(
      screen.getByLabelText('Why it matters'),
      'Retry waits for the current write to finish.',
    )
    await user.click(screen.getByRole('button', { name: 'Save moment' }))

    expect(screen.getByRole('button', { name: 'Retry' })).toBeDisabled()

    resolveCreation({
      id: 'new-1',
      title: 'A guarded save',
      detail: 'Retry waits for the current write to finish.',
      createdAt: '2026-07-25T10:00:00.000Z',
    })
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Saved in preview. Connect Supabase to share it.',
    )
  })

  it('disables the save action while creation is pending', async () => {
    const user = userEvent.setup()
    let resolveCreation: (entry: DemoEntry) => void = () => undefined
    const creation = new Promise<DemoEntry>((resolve) => {
      resolveCreation = resolve
    })
    const repository: DemoEntryRepository = {
      list: async () => [],
      create: async () => creation,
    }

    render(<App repository={repository} mode="preview" />)
    await screen.findByText('No demo moments yet. Add the first proof point.')
    await user.type(screen.getByLabelText('Moment title'), 'A dependable save')
    await user.type(screen.getByLabelText('Why it matters'), 'The form protects against duplicates')
    await user.click(screen.getByRole('button', { name: 'Save moment' }))

    expect(screen.getByRole('button', { name: 'Save moment' })).toBeDisabled()

    resolveCreation({
      id: 'new-1',
      title: 'A dependable save',
      detail: 'The form protects against duplicates',
      createdAt: '2026-07-25T10:00:00.000Z',
    })
  })

  it('keeps the editor usable after a creation failure', async () => {
    const user = userEvent.setup()
    const repository: DemoEntryRepository = {
      list: async () => [],
      create: async () => {
        throw new Error('write unavailable')
      },
    }

    render(<App repository={repository} mode="live" />)
    await screen.findByText('No demo moments yet. Add the first proof point.')
    await user.type(screen.getByLabelText('Moment title'), 'A safe retry')
    await user.type(screen.getByLabelText('Why it matters'), 'The editor remains available')
    await user.click(screen.getByRole('button', { name: 'Save moment' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save this moment.')
    expect(screen.getByRole('button', { name: 'Save moment' })).toBeEnabled()
  })

  it('clears an earlier success message before a failed save', async () => {
    const user = userEvent.setup()
    let attempts = 0
    const repository: DemoEntryRepository = {
      list: async () => [],
      create: async (input) => {
        attempts += 1
        if (attempts > 1) throw new Error('write unavailable')
        return {
          id: 'new-1',
          ...input,
          createdAt: '2026-07-25T10:00:00.000Z',
        }
      },
    }

    render(<App repository={repository} mode="preview" />)
    await screen.findByText('No demo moments yet. Add the first proof point.')

    await user.type(screen.getByLabelText('Moment title'), 'A successful save')
    await user.type(screen.getByLabelText('Why it matters'), 'The first request succeeds.')
    await user.click(screen.getByRole('button', { name: 'Save moment' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Saved in preview. Connect Supabase to share it.',
    )

    await user.type(screen.getByLabelText('Moment title'), 'A failed save')
    await user.type(screen.getByLabelText('Why it matters'), 'The next request fails.')
    await user.click(screen.getByRole('button', { name: 'Save moment' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save this moment.')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
