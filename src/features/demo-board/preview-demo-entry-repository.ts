import type { DemoEntry, DemoEntryRepository } from './demo-entry'

const previewEntries: DemoEntry[] = [
  {
    id: 'frame',
    title: 'Frame the outcome',
    detail: 'Name the one visible win before showing the system behind it.',
    createdAt: '2026-07-25T09:00:00.000Z',
  },
  {
    id: 'build',
    title: 'Build the proof',
    detail: 'Keep the critical interaction real enough to demo without explanation.',
    createdAt: '2026-07-25T09:15:00.000Z',
  },
  {
    id: 'ship',
    title: 'Ship the story',
    detail: 'End on the result your team can share with confidence.',
    createdAt: '2026-07-25T09:30:00.000Z',
  },
]

export function createPreviewDemoEntryRepository(): DemoEntryRepository {
  const entries = [...previewEntries]

  return {
    async list() {
      return [...entries]
    },
    async create(input) {
      const entry: DemoEntry = {
        id: crypto.randomUUID(),
        title: input.title,
        detail: input.detail,
        createdAt: new Date().toISOString(),
      }
      entries.unshift(entry)
      return entry
    },
  }
}
