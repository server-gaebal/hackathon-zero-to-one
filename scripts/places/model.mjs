import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const base = 'https://huggingface.co/Xenova/multilingual-e5-small/resolve/761b726dd34fb83930e26aab4e9ac3899aa1fa78/'
const assets = [
  ['onnx/model_quantized.onnx', 'embed.onnx', 'f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193'],
  ['tokenizer.json', 'tokenizer.json', '0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39'],
  ['tokenizer_config.json', 'tokenizer_config.json', 'a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b'],
]
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
await mkdir('.place-model', { recursive: true })
for (const [source, file, expected] of assets) {
  const path = '.place-model/' + file
  const previous = await readFile(path).catch(() => null)
  if (previous && digest(previous) === expected) continue
  const response = await fetch(base + source, { signal: AbortSignal.timeout(120000) })
  if (!response.ok) throw Error('Place model download failed: ' + response.status)
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (digest(bytes) !== expected) throw Error('Unexpected place model file: ' + file)
  await writeFile(path, bytes)
}
