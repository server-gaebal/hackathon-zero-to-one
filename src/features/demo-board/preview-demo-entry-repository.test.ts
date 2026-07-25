import { describe, expect, it } from 'vitest'
import { createPreviewDemoEntryRepository } from './preview-demo-entry-repository'

describe('createPreviewDemoEntryRepository', () => {
  it('starts with three hackathon moments across the runway', async () => {
    const entries = await createPreviewDemoEntryRepository().list()

    expect(entries).toHaveLength(3)
    expect(entries.map((entry) => entry.title)).toEqual([
      'Frame the outcome',
      'Build the proof',
      'Ship the story',
    ])
  })

  it('adds a preview moment to the top of its local board', async () => {
    const repository = createPreviewDemoEntryRepository()

    const created = await repository.create({
      title: 'A one-click result',
      detail: 'Show the value before the architecture.',
    })

    await expect(repository.list()).resolves.toEqual([
      created,
      expect.anything(),
      expect.anything(),
      expect.anything(),
    ])
  })
})
