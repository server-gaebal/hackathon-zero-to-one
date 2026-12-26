import { expect, it } from 'vitest'
import { doorSubtitle, doors, roomHz, rooms } from '../../public/sauna/catalog.js'
import { songs } from '../../public/sauna/music.js'

it.each([
  [11, '목의 기운', 285, '초록빛 낮잠', 60],
  [12, '수의 기운', 963, '눈송이 한 모금', 82],
] as const)(
  'keeps the door label and playback frequency separate for room %i',
  (id, label, hz, title, bpm) => {
    expect(doorSubtitle(id)).toBe(label)
    expect(roomHz(id)).toBe(hz)
    expect(songs[id]?.slice(0, 2)).toEqual([title, bpm])
  },
)

it('covers every sauna door without assigning music to the rooftop', () => {
  for (const id of Object.keys(doors).map(Number)) {
    expect(songs[id]).toBeTruthy()
    if (rooms[id]) expect(doorSubtitle(id)).toBe(roomHz(id) + ' Hz')
  }
  expect(songs[10]).toBeNull()
  expect(roomHz(10)).toBeUndefined()
})
