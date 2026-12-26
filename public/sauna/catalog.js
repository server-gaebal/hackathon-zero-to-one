export const rooms = [
  ['재회', 639, '#ff6867', 'heart', '♡', '🌅'],
  ['짝사랑', 528, '#ff97bb', 'flower', '❀'],
  ['연락', 741, '#da92ff', 'mail', '✉'],
  ['마음 정리', 396, '#75caff', 'droplet', '♢'],
  ['행운', 777, '#ffcf45', 'clover', '♧'],
  ['금전운', 888, '#52edbc', 'coins', '₩'],
  ['숙면', 432, '#94aaff', 'moon', '☾'],
  ['자존감', 417, '#ffdfa3', 'flower-2', '✿'],
]

export const doorOrder = [0, 1, 2, 3, 6, 7, 4, 5]

// IDs 8–10 already belong to the lounge, lobby and private rooftop.
export const coolRooms = {
  11: ['편백나무방', '선선함', '#467459', 'flower-2', '목의 기운'],
  12: ['아이스방', '차가움', '#38759a', 'droplet', '수의 기운'],
}
export const roomHz = (id) => ({ 11: 285, 12: 963 })[id] ?? rooms[id]?.[1]
export const doors = { ...rooms, ...coolRooms }
export const doorRows = [...doorOrder.slice(0, 4).map((id, i) => [id, doorOrder[i + 4]]), [11, 12]]

export function doorSubtitle(id) {
  return coolRooms[id]?.[4] ?? rooms[id][1] + ' Hz'
}
