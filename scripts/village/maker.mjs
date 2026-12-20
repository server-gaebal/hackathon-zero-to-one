// JSON in and out. Use the same parser, asset routing and defaults as the editor.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { runnerImport } from 'vite'

const usage = {
  catalog: 'catalog',
  new: 'new OUTPUT.json [sample|empty]',
  inspect: 'inspect PLAN.json',
  edit: 'edit PLAN.json PATCH.json OUTPUT.json',
  preview: 'preview PLAN.json OUTPUT.html',
  render: 'render PLAN.json MODELS_DIRECTORY OUTPUT.blend',
  stdin: 'Use - for the patch. Indices refer to the original plan and start at zero.',
  patch: {
    set: { title: '마을', season: 'spring', event: 'cherry', ground: 'blank', brief: '' },
    update: [{ index: 0, x: 280, y: 360, flip: true }],
    remove: [1],
    add: [{ kind: 'bench', x: 310, y: 640, size: 150, label: '' }],
    removePaths: [0],
    addPaths: [
      [
        { x: 720, y: 940 },
        { x: 720, y: 360 },
      ],
    ],
  },
}
function check(ok, reason) {
  if (!ok) throw Error(reason)
}
function fields(value, allowed) {
  check(value && typeof value === 'object' && !Array.isArray(value), 'Expected a JSON object')
  for (const k of Object.keys(value)) check(allowed.includes(k), 'Unknown field ' + k)
}
function indices(ids, length) {
  check(
    ids.every((i) => Number.isInteger(i) && i >= 0 && i < length),
    'Index out of range',
  )
  check(new Set(ids).size === ids.length, 'Duplicate or conflicting indices')
}
function patch(plan, changes, api) {
  fields(changes, ['set', 'update', 'add', 'remove', 'removePaths', 'addPaths'])
  const { set = {}, update = [], add = [], remove = [], removePaths = [], addPaths = [] } = changes
  fields(set, ['title', 'brief', 'season', 'event', 'ground'])
  check([update, add, remove, removePaths, addPaths].every(Array.isArray), 'Expected arrays')
  const keys = ['kind', 'x', 'y', 'size', 'label', 'flip']
  update.forEach((i) => fields(i, [...keys, 'index']))
  add.forEach((i) => fields(i, keys))
  indices([...remove, ...update.map((i) => i.index)], plan.items.length)
  indices(removePaths, plan.paths.length)
  for (const { index, ...values } of update) Object.assign(plan.items[index], values)
  const items = plan.items.filter((_, i) => !remove.includes(i))
  for (const i of add) items.push({ ...api.item(i.kind, i.x, i.y), ...i })
  const paths = plan.paths.filter((_, i) => !removePaths.includes(i)).concat(addPaths)
  return api.parsePlan(JSON.stringify({ ...plan, ...set, items, paths }))
}

function inspect(plan, api) {
  const warnings = []
  const models = new Set()
  const items = plan.items.map((item, index) => {
    const { kind, x, y, size } = item
    if (kind === 'pin') return { index, ...item }
    const asset = api.source(kind, plan)
    check(existsSync('public' + asset), 'Missing sprite ' + asset)
    models.add(asset.split('/').pop().slice(6, -5) + '.blend')
    if (x < size * 0.45 || x > api.width - size * 0.45 || y < size * 0.86)
      warnings.push({ type: 'possible-crop', index })
    for (let j = 0; j < index; j++) {
      const other = plan.items[j]
      if (other.kind === 'pin' || other.kind === 'rink' || kind === 'rink') continue
      if (Math.hypot(x - other.x, 2 * (y - other.y)) < (size + other.size) * 0.22)
        warnings.push({ type: 'nearby-bases', indices: [j, index] })
    }
    return { index, ...item, name: api.pieceName(kind, plan.season), asset }
  })
  if (plan.ground !== 'blank') warnings.push({ type: 'blender-uses-seasonal-ground' })
  return { ...plan, items, models: [...models], warnings }
}
async function main([cmd, ...args]) {
  if (!cmd || cmd === '--help' || cmd === 'help') return usage
  check(Object.hasOwn(usage, cmd) && !['patch', 'stdin'].includes(cmd), 'Unknown command')
  const [file, second, third] = args
  const count = { catalog: 0, new: 1, inspect: 1, edit: 3, preview: 2, render: 3 }[cmd]
  check(args.length === count || (cmd === 'new' && args.length === 2), usage[cmd])
  const { module: api } = await runnerImport('./src/maker/plan.ts', { configFile: false })
  if (cmd === 'catalog')
    return {
      width: api.width,
      height: api.height,
      origin: 'top left, item coordinates at base centre',
      limits: {
        size: [60, 480],
        items: 200,
        paths: 100,
        points: [2, 500],
        title: 40,
        brief: 400,
        label: 30,
      },
      seasons: api.seasons,
      events: api.events,
      grounds: api.grounds,
      pieces: Object.fromEntries(
        Object.keys(api.seasons).map((s) => [
          s,
          Object.fromEntries([
            ...Object.keys(api.pieces).map((k) => [k, api.pieceName(k, s)]),
            ['pin', '메모'],
          ]),
        ]),
      ),
    }
  if (cmd === 'new') check(!second || ['sample', 'empty'].includes(second), usage.new)
  let plan = cmd === 'new' ? api[second || 'sample']() : api.parsePlan(readFileSync(file, 'utf8'))
  if (cmd === 'edit')
    plan = patch(plan, JSON.parse(readFileSync(second === '-' ? 0 : second, 'utf8')), api)
  const report = inspect(plan, api)
  if (cmd === 'inspect') return report
  const output = cmd === 'new' ? file : cmd === 'preview' ? second : third
  check(output.endsWith({ render: '.blend', preview: '.html' }[cmd] || '.json'), usage[cmd])
  check(!existsSync(output), 'Destination already exists')
  if (cmd === 'new' || cmd === 'edit') {
    writeFileSync(output, JSON.stringify(plan) + '\n', { flag: 'wx' })
  } else {
    const render = cmd === 'render'
    if (render) {
      check(!existsSync(output.slice(0, -6) + '.png'), 'PNG already exists')
      for (const model of report.models)
        check(existsSync(resolve(second, model)), 'Missing ' + model)
    }
    const mac = '/Applications/Blender.app/Contents/MacOS/Blender'
    const binary = render
      ? process.env.BLENDER || (existsSync(mac) ? mac : 'blender')
      : process.execPath
    const params = render
      ? [
          '-b',
          '--factory-startup',
          '--python-exit-code',
          '1',
          '-P',
          'scripts/village/assemble.py',
          '--',
          resolve(file),
          resolve(second),
          resolve(output),
        ]
      : ['scripts/village/standalone.mjs', resolve(output), '--maker', '--seed', resolve(file)]
    const run = spawnSync(binary, params, { stdio: ['ignore', 2, 2] })
    if (run.error) throw run.error
    check(run.status === 0 && existsSync(output), 'Generation failed')
  }
  return { output, items: plan.items.length, paths: plan.paths.length, warnings: report.warnings }
}
try {
  console.log(JSON.stringify(await main(process.argv.slice(2))))
} catch (error) {
  console.error(
    JSON.stringify({
      error: error.message || 'Invalid v1 map. Check catalog limits and field types.',
    }),
  )
  process.exitCode = 1
}
