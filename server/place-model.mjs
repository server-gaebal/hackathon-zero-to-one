import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Tokenizer } from '@huggingface/tokenizers'
import { InferenceSession, Tensor } from 'onnxruntime-node'

const path = name => join(process.cwd(), '.place-model', name)
const json = async name => JSON.parse(await readFile(path(name), 'utf8'))

async function load() {
  const tokenizer = new Tokenizer(await json('tokenizer.json'), await json('tokenizer_config.json'))
  const session = await InferenceSession.create(path('embed.onnx'), {
    intraOpNumThreads: 1, interOpNumThreads: 1, executionProviders: ['cpu'],
  })
  return { tokenizer, session }
}

let model
export async function embedPlace(text) {
  model ??= load().catch(error => { model = undefined; throw error })
  const { tokenizer, session } = await model
  // E5 uses the same query prefix for both sides of symmetric similarity.
  const { ids } = tokenizer.encode('query: ' + text)
  const tensor = values => new Tensor('int64', BigInt64Array.from(values, BigInt), [1, ids.length])
  const { last_hidden_state: hidden } = await session.run({
    input_ids: tensor(ids),
    attention_mask: tensor(ids.map(() => 1)),
    token_type_ids: tensor(ids.map(() => 0)),
  })
  try {
    const pooled = new Float64Array(384)
    if (hidden.dims[2] !== pooled.length) throw Error('Unexpected place model dimension')
    const data = hidden.data
    for (let i = 0; i < data.length; i++) pooled[i % pooled.length] += data[i]
    const length = Math.hypot(...pooled)
    if (!Number.isFinite(length) || length === 0) throw Error('Invalid place vector')
    return Array.from(pooled, value => value / length)
  } finally {
    hidden.dispose()
  }
}
