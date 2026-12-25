// Opens the game in a real browser and fails when the first screens do not start
// or the fitting room draws garments in the wrong colour. Vitest runs in jsdom,
// which cannot draw WebGL, so no other check sees these.
//
//   npm run test:render
//   RENDER_BROWSERS=chromium,webkit,firefox npm run test:render
import { createServer } from 'vite'
import * as playwright from 'playwright'
import { garmentProblem } from './lib/garment-color.mjs'

// A check must never reach a shared database or another server.
for (const name of [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
  'BLOB_READ_WRITE_TOKEN',
  'BLOB_STORE_ID',
  'XAUNA_SHARED',
  'VERCEL',
  'VERCEL_ENV',
])
  process.env[name] = ''

// Software rendering is slow on a small CI machine. The wait only runs out on a failure.
const wait = 120_000
// The reception desk lets a visitor who already holds a wrist key straight in
// (keyName in public/sauna/visit.js).
const wristKey = 'xauna.visit.key'
// Draw without a graphics card, so that a laptop and CI give the same result.
const software = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }
const known = ['chromium', 'webkit', 'firefox']

// page.evaluate waits for ever on a page that hangs, so it gets the same limit.
function within(answer) {
  let timer
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('no answer from the page in ' + wait / 1000 + ' s')), wait)
  })
  return Promise.race([answer, late]).finally(() => clearTimeout(timer))
}

// Runs inside the page: draws the fitting-room thumbnails and averages each one.
async function measure() {
  const T = await import('/sauna/three.js')
  const { studio } = await import('/sauna/closet.js')
  const { sets, towels, colors } = await import('/sauna/costumes.js')
  const renderer = new T.WebGLRenderer({ canvas: document.createElement('canvas') })
  const [tees, wraps] = studio(renderer).images
  renderer.dispose()
  async function average(url) {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
    const sum = [0, 0, 0]
    let count = 0
    for (let k = 0; k < data.length; k += 4) {
      // Leave out the transparent background and the soft edge.
      if (data[k + 3] < 200) continue
      for (let channel = 0; channel < 3; channel++) sum[channel] += data[k + channel]
      count++
    }
    return count ? sum.map((value) => Math.round(value / count)) : null
  }
  const garments = []
  for (const [k, set] of sets.entries())
    garments.push({ label: 'tee "' + set[1] + '"', hex: set[2], drawn: await average(tees[k]) })
  for (const [k, hex] of towels.entries())
    garments.push({ label: 'towel "' + colors[k] + '"', hex, drawn: await average(wraps[k]) })
  return garments
}

async function visit(page, origin, problems) {
  const step = async (failure, run) => {
    try {
      await run()
    } catch (error) {
      problems.push(failure + ' (' + String(error.message).split('\n')[0] + ')')
    }
  }

  await page.goto(origin, { timeout: wait })
  await step('the reception desk did not open on a first visit', () =>
    page.waitForSelector('#reception', { timeout: wait }),
  )

  await within(page.evaluate((key) => sessionStorage.setItem(key, '123'), wristKey))
  await page.reload({ timeout: wait })
  await step('the game did not start for a visitor who holds a wrist key', async () => {
    // The loading screen is added together with the canvas and removed after the first frame.
    await page.waitForSelector('#world', { state: 'attached', timeout: wait })
    await page.waitForSelector('#load', { state: 'detached', timeout: wait })
    // An error in the frame loop only shows once frames are running.
    await page.waitForTimeout(1500)
  })

  await step('the fitting room could not be drawn', async () => {
    for (const { label, hex, drawn } of await within(page.evaluate(measure))) {
      const problem = garmentProblem(drawn, hex)
      if (problem) problems.push(label + ' ' + problem)
    }
  })
}

async function check(name, origin) {
  let problems = []
  const browser = await playwright[name].launch(name === 'chromium' ? software : {})
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 720 } })
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push('console error: ' + message.text())
    })
    // The first uncaught error is the cause. Waiting on would only repeat it.
    const crash = new Promise((_, reject) =>
      page.once('pageerror', (error) => reject(new Error('page error: ' + error.message))),
    )
    await Promise.race([visit(page, origin, problems), crash])
  } catch (error) {
    // Closing the browser also fails the step in progress. Keep that out of the report.
    problems = [...problems, String(error.message).split('\n')[0]]
  } finally {
    await browser.close()
  }
  return problems
}

const names = (process.env.RENDER_BROWSERS || 'chromium')
  .split(',')
  .map((name) => name.trim())
  .filter(Boolean)
if (!names.length || names.some((name) => !known.includes(name))) {
  console.error(
    'RENDER_BROWSERS takes ' + known.join(', ') + ', separated by commas. Got: ' + process.env.RENDER_BROWSERS,
  )
  process.exit(1)
}
const server = await createServer({ server: { host: '127.0.0.1' }, logLevel: 'error' })
let failed = 0
try {
  await server.listen()
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
  for (const name of names) {
    const problems = await check(name, origin)
    if (problems.length) failed++
    console.log((problems.length ? 'FAIL ' : 'ok   ') + name)
    for (const problem of problems) console.log('  - ' + problem)
  }
} finally {
  await server.close()
}
// The game's own servers keep timers running.
process.exit(failed ? 1 : 0)
