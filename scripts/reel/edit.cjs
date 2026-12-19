const { chromium } = require('playwright'),
  fs = require('node:fs'),
  { spawn, execFileSync } = require('node:child_process'),
  { once } = require('node:events')
const titles = require('./titles.json'),
  dir = process.env.TAKES || '../tmp/web-takes'
async function matte([[label, line], index, total]) {
  const face = new FontFace('Pretendard Variable', 'url(/fonts/PretendardVariable.woff2)', {
    weight: '100 900',
  })
  document.fonts.add(await face.load())
  const c = document.createElement('canvas')
  c.width = 1920
  c.height = 120
  const g = c.getContext('2d')
  const grad = g.createLinearGradient(0, 0, 1920, 0)
  grad.addColorStop(0, '#102438')
  grad.addColorStop(0.55, '#1c4948')
  grad.addColorStop(1, '#0b202d')
  g.fillStyle = grad
  g.fillRect(0, 0, c.width, c.height)
  g.textBaseline = 'middle'
  g.fillStyle = '#f7d79a'
  g.font = '700 32px "Pretendard Variable"'
  g.fillText('✦  ' + label, 52, 60)
  g.textAlign = 'center'
  g.fillStyle = '#fff9ec'
  g.font = '850 52px "Pretendard Variable"'
  if (g.measureText(line).width > 1080) throw Error('Caption too long')
  g.fillText(line, 960, 60)
  for (let n = 0; n < total; n++) {
    g.fillStyle = n <= index ? '#fad88e' : '#ffffff36'
    g.beginPath()
    g.roundRect(1870 - (total - n) * 20, 57, 15, 6, 3)
    g.fill()
  }
  return c.toDataURL().split(',')[1]
}
async function render() {
  const browser = await chromium.launch()
  try {
    const p = await browser.newPage()
    await p.goto('http://127.0.0.1:5472/typography.css')
    for (const [i, title] of titles.entries()) {
      const file = dir + '/matte' + i + '.png'
      fs.writeFileSync(file, Buffer.from(await p.evaluate(matte, [title, i, titles.length]), 'base64'))
    }
  } finally {
    await browser.close()
  }
}
async function cut(i) {
  const { frames, seconds } = JSON.parse(fs.readFileSync(dir + '/' + i + '.json'))
  const count = Math.round(titles[i][2] * 30)
  const proc = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      '30',
      '-vcodec',
      'mjpeg',
      '-i',
      '-',
      '-i',
      dir + '/matte' + i + '.png',
      '-filter_complex',
      '[0:v]scale=1920:960:out_range=tv,format=yuv420p,pad=1920:1080:0:120[v];[v][1:v]overlay=0:0:format=yuv420',
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      dir + '/' + i + '.mp4',
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  )
  const done = once(proc, 'close')
  let k = 0
  for (let j = 0; j < count; j++) {
    const time = (j / count) * seconds * 1000
    while (k + 1 < frames.length && frames[k + 1] <= time) k++
    if (!proc.stdin.write(fs.readFileSync(dir + '/' + i + '-' + k + '.jpg')))
      await once(proc.stdin, 'drain')
  }
  proc.stdin.end()
  if ((await done)[0]) throw Error('Encoding ' + i)
  console.log('Rendered', i)
}
;(async () => {
  if (!process.env.REUSE) await render()
  if (process.env.MATTES) return
  for (let i = 0; i < titles.length; i++)
    if (process.argv.length === 2 || process.argv.slice(2).includes(String(i))) await cut(i)
  const out = process.env.OUT || '../output/x-mas-web-demo.mp4'
  fs.mkdirSync(require('node:path').dirname(out), { recursive: true })
  const expected = titles.reduce((n, t) => n + Math.round(t[2] * 30), 0)
  if (expected < 900 || expected > 1350) throw Error('Expected 30–45 seconds')
  for (const i of titles.keys()) fs.accessSync(dir + '/' + i + '.mp4')
  fs.writeFileSync(dir + '/list.txt', titles.map((_, i) => 'file ' + i + '.mp4').join('\n'))
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-f',
    'concat',
    '-i',
    dir + '/list.txt',
    '-an',
    '-c',
    'copy',
    '-movflags',
    '+faststart',
    out,
  ])
  const { streams } = JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', out]),
  )
  const [v] = streams
  if (
    streams.length !== 1 ||
    v.codec_name !== 'h264' ||
    v.width !== 1920 ||
    v.height !== 1080 ||
    Number(v.nb_frames) !== expected ||
    v.r_frame_rate !== '30/1'
  )
    throw Error('Unexpected export')
  console.log(out, v.duration, 'seconds', v.nb_frames, 'frames, silent')
})()
