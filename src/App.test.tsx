import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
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
})
