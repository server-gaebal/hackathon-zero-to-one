const { chromium } = require('playwright'),
  fs = require('node:fs')
const dir = process.env.TAKES || '../tmp/web-takes'
fs.mkdirSync(dir, { recursive: true })
const base = 'http://127.0.0.1:5472/'
const wait = (ms) => new Promise((res) => setTimeout(res, ms))
async function shoot(b, i, url, prepare, action, seconds) {
  const p = await b.newPage({
    viewport: { width: 1280, height: 640 },
    deviceScaleFactor: 1.5,
    isMobile: false,
    hasTouch: false,
    locale: 'ko-KR',
  })
  p.setDefaultTimeout(2500)
  await p.addInitScript(() => {
    localStorage.setItem('post.nickname', '눈송이')
    localStorage.setItem('post.treats', '["soft","gold","cocoa"]')
    document.addEventListener(
      'pointerdown',
      (e) => {
        const dot = document.createElement('i')
        dot.style.cssText =
          'position:fixed;pointer-events:none;border:2px solid white;background:#ffb14388;box-shadow:0 0 8px #8442;border-radius:50%;width:32px;height:32px;z-index:2147483647;left:' +
          (e.clientX - 16) +
          'px;top:' +
          (e.clientY - 16) +
          'px'
        ;(document.querySelector('dialog[open]') || document.body).append(dot)
        dot
          .animate([{ transform: 'scale(.5)' }, { transform: 'scale(1.6)', opacity: 0 }], 400)
          .finished.then(() => dot.remove())
      },
      true,
    )
  })
  try {
    await p.goto(base + url)
    await wait(1000)
    const tap = async (s) => {
      const el = typeof s === 'string' ? p.getByText(s, { exact: true }).first() : s
      await el.click()
    }
    const run = async (steps) => {
      for (let a of steps)
        if (typeof a === 'number') await wait(a)
        else if (typeof a === 'function') await a(p)
        else if (a === 'common') {
          await p.evaluate(() => (location.hash = 'common'))
          await wait(700)
        } else await tap(a)
    }
    await run(prepare)
    await wait(400)
    await p.evaluate(() => document.fonts.ready)
    const session = await p.context().newCDPSession(p)
    await session.send('DOM.enable')
    await session.send('CSS.enable')
    await p.evaluate(() => {
      for (const el of document.querySelectorAll('body *')) {
        if (
          el.getClientRects().length &&
          [...el.childNodes].some((n) => n.nodeType === 3 && /[가-힣]/.test(n.textContent))
        )
          el.setAttribute('data-check-font', '')
      }
    })
    const { root } = await session.send('DOM.getDocument')
    const { nodeIds } = await session.send('DOM.querySelectorAll', {
      nodeId: root.nodeId,
      selector: '[data-check-font]',
    })
    const fonts = (
      await Promise.all(
        nodeIds.map(
          async (nodeId) => (await session.send('CSS.getPlatformFontsForNode', { nodeId })).fonts,
        ),
      )
    ).flat()
    console.log('Fonts', i, [...new Set(fonts.map((f) => f.familyName))])
    if (!fonts.some((f) => f.familyName.includes('Pretendard'))) throw Error('Pretendard missing')
    const layout = await p.evaluate(() =>
      [...document.querySelectorAll('[data-check-font]')].flatMap((el) => {
        const style = getComputedStyle(el)
        if (
          parseFloat(style.letterSpacing) < 0 ||
          (style.overflowX !== 'visible' &&
            el.clientWidth &&
            el.scrollWidth > el.clientWidth + 2 &&
            style.textOverflow !== 'ellipsis')
        )
          return [el.textContent.trim().slice(0, 40)]
        return []
      }),
    )
    if (layout.length) console.warn('Check text layout', i, layout)
    await session.detach()
    const t = performance.now(),
      frames = []
    let error
    const acting = run(action).catch((e) => (error = e))
    while (performance.now() - t < seconds * 1000 && !error) {
      const time = performance.now() - t
      const buf = await p.screenshot({ type: 'jpeg', quality: 94, timeout: 5000 })
      fs.writeFileSync(dir + '/' + i + '-' + frames.length + '.jpg', buf)
      frames.push(time)
      await wait(Math.max(0, time + 33 - (performance.now() - t)))
    }
    await acting
    if (error) throw error
    fs.writeFileSync(dir + '/' + i + '.json', JSON.stringify({ frames, seconds }))
    console.log(
      i,
      frames.length,
      (await p.locator('body').innerText()).replaceAll('\n', ' ').slice(-110),
    )
  } catch (e) {
    console.error(i, e.message.slice(0, 240), (await p.locator('body').innerText()).slice(-180))
    process.exitCode = 1
  } finally {
    await p.close()
  }
}
const send = (idx, msg) => async (p) => {
  const el = p.locator('input:visible').nth(idx)
  await el.fill(msg)
  await wait(260)
  await el.press('Enter')
}
const common = ['common']
const shots = [
  ['#xpost', [], [1100, '우체국 들어가기'], 2.4],
  [
    '?mailbox',
    ['기억 남기기', 450, (p) => p.locator('.question-example').first().click()],
    [500, '다음', 580, '다음', 540, '다음', 520, '다음', 520, '다음', 570, '답변 확인'],
    4.8,
  ],
  ['?match', [], [1150, '대화 수락', 620, '상대 입장에서 보기', 460, '대화 수락'], 3.3],
  [
    '?match',
    ['대화 수락', 300, '상대 입장에서 보기', 300, '대화 수락'],
    [200, send(0, '첫눈 오던 날 기억나?'), 700, send(1, '응, 같이 걷던 그 골목도.')],
    2.8,
  ],
  ['#station', ['사연 게시판'], [800, '미안해', 650, '고마워'], 2.3],
  ['#garden', ['마음등 띄우기'], [650, '어디에 있든 잘 지내길 바라.'], 2.8],
  [
    '#station',
    common,
    [(p) => p.keyboard.down('ArrowRight'), 950, (p) => p.keyboard.up('ArrowRight')],
    2,
  ],
  ['#station', [...common, '소개팅'], [1500, '가상 상대와 바로 매칭'], 2.25],
  [
    '?demo=date',
    [],
    [
      750,
      '채팅 승인하기',
      250,
      (p) =>
        p
          .getByText('따뜻한 코코아 한 잔 어때요?', { exact: true })
          .evaluate((e) => e.scrollIntoView({ block: 'center' })),
      520,
      '따뜻한 코코아 한 잔 어때요?',
    ],
    3.1,
  ],
  [
    '#station',
    [
      ...common,
      '편지 쓰기',
      420,
      '새로운 인연에게',
      400,
      (p) => p.getByLabel('편지 내용').fill('첫눈 오면 같이 걸을래?'),
      '마시멜로 선물 동봉하기',
    ],
    [
      550,
      (p) => p.locator('.treat-grid button').nth(2).click(),
      650,
      '편지 봉인하기',
      780,
      '내 편지 확인',
    ],
    3.6,
  ],
  [
    '#gift=gold&kind=green&message=' + encodeURIComponent('첫눈 오면 같이 걸을래?'),
    [],
    [540, '동봉된 선물 열기'],
    1.9,
  ],
  [
    '#station',
    [
      ...common,
      '소원 카드',
      450,
      (p) => p.getByLabel('소원', { exact: true }).fill('내년 첫눈도 너와 함께'),
    ],
    [1050, '소원카드 날리기'],
    3.8,
  ],
  [
    '#station',
    [(p) => p.getByLabel('캐릭터 선택').click()],
    [610, '준이', 300, (p) => p.keyboard.down('ArrowLeft'), 610, (p) => p.keyboard.up('ArrowLeft')],
    2.45,
  ],
]
;(async () => {
  const b = await chromium.launch()
  try {
    for (let i = 0; i < shots.length; i++)
      if (process.argv.length === 2 || process.argv.slice(2).includes(String(i)))
        await shoot(b, i, ...shots[i])
  } finally {
    await b.close()
  }
})()
