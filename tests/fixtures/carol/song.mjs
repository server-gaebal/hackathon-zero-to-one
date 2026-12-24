export const beat = 60 / 96
const verse = [
  [
    [0, 'Jin'],
    [1, 'gle '],
    [2, 'bells, '],
    [4, 'jin'],
    [5, 'gle '],
    [6, 'bells'],
  ],
  [
    [8, 'Jin'],
    [9, 'gle '],
    [10, 'all '],
    [11.5, 'the '],
    [12, 'way!'],
  ],
  [
    [16, 'Oh, '],
    [17, 'what '],
    [18, 'fun '],
    [19, 'it '],
    [20, 'is '],
    [21, 'to '],
    [22, 'ride'],
  ],
  [
    [23, 'In '],
    [23.5, 'a '],
    [24, 'one-'],
    [25, 'horse '],
    [26, 'o'],
    [27, 'pen '],
    [28, 'sleigh'],
  ],
]
export const seconds = 64 * beat
export const lines = [0, 32].flatMap((offset) =>
  verse.map((line) => line.map(([count, text]) => ({ at: (offset + count) * beat, text }))),
)
export const chorus = lines.map((line) => line.map((s) => s.text).join('')).join('\n')
