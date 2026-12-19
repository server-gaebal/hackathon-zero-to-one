const phrase =
  'Jingle bells jingle bells Jingle all the way Oh what fun it is to ride In a one horse open sleigh'
function words(text: string) {
  return (
    text
      .normalize('NFKC')
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu)
      ?.join(' ') ?? ''
  )
}
const expected = words(phrase + ' ' + phrase)
export const bytes = 44 + 2 * 24000 * 40
export function isRecording(wav: Buffer) {
  if (
    wav.length !== bytes ||
    wav.toString('ascii', 0, 4) !== 'RIFF' ||
    wav.readUInt32LE(4) !== bytes - 8 ||
    wav.toString('ascii', 8, 16) !== 'WAVEfmt ' ||
    wav.readUInt32LE(16) !== 16 ||
    wav.readUInt16LE(20) !== 1 ||
    wav.readUInt16LE(22) !== 1 ||
    wav.readUInt32LE(24) !== 24000 ||
    wav.readUInt32LE(28) !== 48000 ||
    wav.readUInt16LE(32) !== 2 ||
    wav.readUInt16LE(34) !== 16 ||
    wav.toString('ascii', 36, 40) !== 'data' ||
    wav.readUInt32LE(40) !== bytes - 44
  )
    return false
  let energy = 0
  for (let i = 44; i < bytes; i += 2) energy += wav.readInt16LE(i) ** 2
  return energy / (24000 * 40) >= 32 ** 2
}

export async function checkVoice(wav: Buffer, key: string) {
  const signal = AbortSignal.timeout(30000)
  const headers = { Authorization: 'Bearer ' + key }
  const form = new FormData()
  form.append('model', 'gpt-transcribe')
  form.append('file', new Blob([new Uint8Array(wav)], { type: 'audio/wav' }), 'voice.wav')
  const audio = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers,
    body: form,
    signal,
    redirect: 'error',
  })
  if (!audio.ok) throw Error('Transcription unavailable')
  const data = (await audio.json()) as { text?: unknown }
  if (typeof data?.text !== 'string') throw Error('Incomplete transcript')
  const text = data.text
  if (!text.trim()) return 'lyrics'
  const result = await fetch('https://api.openai.com/v1/moderations', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'omni-moderation-latest', input: text }),
    signal,
    redirect: 'error',
  })
  if (!result.ok) throw Error('Moderation unavailable')
  const { results } = (await result.json()) as { results?: { flagged?: unknown }[] }
  if (!Array.isArray(results) || results.length !== 1 || typeof results[0]?.flagged !== 'boolean')
    throw Error('Incomplete moderation')
  if (results[0].flagged) return 'unsafe'
  return words(text) === expected ? 'allow' : 'lyrics'
}
