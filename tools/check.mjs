import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import sharp from 'sharp'

const args = ['--enable-gpu']
if (process.platform === 'darwin') args.push('--use-angle=metal')
const browser = await chromium.launch({ args })
const server = await preview({ base: '/kazehana/', preview: { host: '127.0.0.1', port: 0 } })
const url = server.resolvedUrls.local[0]
const errors = []

async function checkMotion(page, region, label) {
  const capture = async () => sharp(await page.screenshot({ clip: region })).greyscale().raw().toBuffer()
  const before = await capture()
  await page.waitForTimeout(380)
  const after = await capture()
  const changed = before.reduce((n, value, i) => n + Number(Math.abs(value - after[i]) > 6), 0)
  assert.ok(changed / before.length > .005, `${label} wirkt bei stehender Kamera unbewegt`)
}

async function campaign(page) {
  const press = key => page.keyboard.press(key)
  const choose = name => page.getByRole('button', { name }).click()
  const state = () => page.evaluate(() => window.kazehana.story.state)
  async function go(x, z) {
    await page.evaluate(([x, z]) => window.kazehana.hero.warp(x, z), [x, z])
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  }
  async function triple() {
    for (let i = 1; i <= 3; i++) {
      await press('j')
      await page.waitForFunction(n => {
        const a = window.kazehana.battle.state
        return a.combo === n && a.progress > .65
      }, i)
    }
  }
  assert.equal((await state()).owned, 1)
  await press('e')
  await choose(/Brief annehmen/)
  await go(6, 10)
  await go(-12, -37)
  await go(42, -14)
  await press('f')
  await page.keyboard.down('Space')
  await page.waitForFunction(() => window.kazehana.hero.position.y >= 35)
  await page.keyboard.up('Space')
  await page.keyboard.down('w')
  await page.waitForFunction(() => window.kazehana.story.state.bells === 7)
  await page.keyboard.up('w')
  await go(6, 10)
  assert.equal((await state()).ore, 3, 'Doppelte Glockenbelohnung')
  await go(0, 40)
  await press('e')
  await choose(/Brief entziffern/)
  await choose(/Pflaumentee/)
  await press('Escape')
  await go(6, 42)
  await press('e')
  await choose(/Schmieden · 3 Erz/)
  const forged = await state()
  assert.deepEqual([forged.weapon, forged.ore, forged.coins, forged.tea], [1, 0, 20, 1])
  await go(7, 35)
  await press('e')
  await choose(/Übung starten/)
  await triple()
  assert.equal((await state()).training, 1)
  await go(-1040, -3356)
  await press('e')
  assert.equal(await page.getByRole('button', { name: /herausfordern/ }).count(), 0)
  await press('Escape')
  await go(-460, -357)
  await press('e')
  await choose(/Hüter herausfordern/)
  await page.waitForFunction(() => window.kazehana.battle.state.life < 100)
  await press('h')
  assert.equal(await page.evaluate(() => window.kazehana.battle.state.life), 100)
  await press('q')
  for (let i = 0; i < 32 && !(await page.locator('dialog').isVisible()); i++) {
    await press('j')
    await page.waitForTimeout(280)
  }
  await page.getByText('Eine Erinnerung').waitFor()
  const victory = await state()
  assert.deepEqual([victory.won, victory.ore, victory.coins, victory.tea], [1, 4, 80, 0])
  await page.evaluate(({stamps, mastery, ...legacy}) => {
    localStorage.setItem('kazehana.windbrief.1', JSON.stringify(legacy))
  }, victory)
  await page.reload()
  await page.waitForFunction(() => window.kazehana?.graphics.fps > 0)
  assert.deepEqual(await state(), victory, 'Fortschritt eines älteren Spielstands')
  await go(7, 35)
  await press('e')
  await choose(/Übung starten/)
  await press('k')
  await page.waitForFunction(() => window.kazehana.battle.state.progress > .7)
  assert.equal(await page.locator('#rhythm .done').count(), 0, 'Falsche Folge zählt')
  await press('e')
  assert.equal((await state()).coins, 80, 'Übungsabbruch kostet Münzen')
  await press('e')
  await choose(/Übung starten/)
  await press('Space')
  await page.waitForFunction(() => window.kazehana.battle.state.progress > .65)
  await press('k')
  await page.waitForFunction(() => window.kazehana.story.state.training === 2)
  assert.equal((await state()).coins, 50)
  await go(7, 35)
  await press('e')
  await choose(/Meisterprüfung starten/)
  await triple()
  await press('k')
  await page.waitForFunction(() => window.kazehana.story.state.mastery === 2)
  await go(864, -368)
  await press('e')
  await choose(/Poststempel holen/)
  await press('e')
  assert.equal(await page.getByRole('button', {name: /Poststempel holen/}).count(), 0)
  await press('Escape')
  const stamped = await state()
  assert.deepEqual([stamped.stamps, stamped.coins, stamped.ore], [1, 65, 6])
  await page.reload()
  await page.waitForFunction(() => window.kazehana?.graphics.fps > 0)
  assert.deepEqual(await state(), stamped, 'Dorfstempel und Meisterschaft nach Neuladen')
  await press('m')
  await choose(/Schnellreise · Ährenwind/)
  await page.waitForFunction(() => Math.abs(window.kazehana.hero.position.x - 864) < .1)
  await page.getByRole('button', { name: /Dorfpost · Ährenwind/ }).waitFor()
  await press('r')
  await press('m')
  await choose(/Schnellreise · Mooshain/)
  await page.waitForFunction(() => Math.abs(window.kazehana.hero.position.x + 460) < .1)
  await press('e')
  await page.getByRole('dialog', { name: 'Oru, der Wurzelkönig' }).waitFor()
  await press('Escape')
  await go(36000, -500)
  await press('f')
  await page.keyboard.down('Space')
  await page.waitForFunction(() => window.kazehana.hero.position.y > 125)
  await page.keyboard.up('Space')
  await page.keyboard.down('d')
  await page.keyboard.down('Shift')
  await page.waitForFunction(() => window.kazehana.hero.position.x > 36150)
  await page.keyboard.up('d')
  await page.keyboard.up('Shift')
  await press('r')
  await page.waitForFunction(() => window.kazehana.hero.position.z > 39)
}

async function play(fallback) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1200 } })
  page.setDefaultTimeout(15000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error' || /GL_INVALID|validation error/i.test(m.text())) errors.push(m.text())
  })
  page.on('response', r => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`)
  })
  await page.goto(`${url}?debug${fallback ? '&webgl' : ''}`)
  await page.waitForFunction(() => window.kazehana?.graphics.fps > 0)
  const gpu = await page.evaluate(() => window.kazehana.gpu)
  if (fallback) assert.equal(gpu, false)
  const image = await page.locator('canvas').screenshot()
  const stats = await sharp(image).extract({ left: 350, top: 240, width: 1120, height: 630 }).png().toBuffer()
  assert.ok((await sharp(stats).stats()).channels[1].stdev > 15, 'Kein sichtbares Spielbild')
  await checkMotion(page, { x: 50, y: 840, width: 500, height: 200 }, 'Blumenwiese')
  await page.keyboard.down('w')
  await page.waitForFunction(() => window.kazehana.hero.position.z < 37 && window.kazehana.activity.birds > 0)
  await page.keyboard.up('w')
  await page.keyboard.press('f')
  await page.waitForFunction(() => window.kazehana.hero.position.y > 17)
  await page.keyboard.down('w')
  const measured = await page.evaluate(() => new Promise(resolve => {
    let start, frames = 0
    function measure(now) {
      start ??= now
      if (now - start < 3000) {
        frames++
        requestAnimationFrame(measure)
      } else {
        const { graphics } = window.kazehana
        const { width, height } = document.querySelector('canvas')
        resolve({ profile: graphics.profile, width, height, fps: +(1000 * frames / (now - start)).toFixed(1) })
      }
    }
    requestAnimationFrame(measure)
  }))
  console.log(gpu ? 'WebGPU' : 'WebGL 2', measured)
  await page.keyboard.up('w')
  await page.waitForFunction(() => window.kazehana.hero.position.z < 18)
  await page.keyboard.press('f')
  await page.waitForFunction(() => !window.kazehana.hero.flying && window.kazehana.hero.position.y < 5)
  await page.waitForFunction(() => window.kazehana.hero.position.y <= 0)
  await checkMotion(page, { x: 530, y: 830, width: 290, height: 190 }, 'Wasser')
  await page.keyboard.press('r')
  await page.mouse.move(600, 500)
  await page.mouse.down()
  await page.mouse.move(990, 510, { steps: 5 })
  await page.mouse.up()
  await page.keyboard.down('w')
  await page.waitForFunction(() => window.kazehana.hero.position.x > 1)
  await page.keyboard.up('w')
  if (gpu) {
    await page.keyboard.press('r')
    await page.keyboard.press('f')
    await page.keyboard.down('Space')
    await page.waitForFunction(() => window.kazehana.hero.position.y > 32)
    await page.keyboard.up('Space')
    await page.keyboard.down('Shift')
    await page.keyboard.down('d')
    await page.waitForFunction(() => window.kazehana.hero.position.x > 93)
    await page.keyboard.up('d')
    await page.keyboard.up('Shift')
    await page.keyboard.press('f')
    await page.waitForFunction(() => !window.kazehana.hero.flying)
    await page.keyboard.press('f')
    await page.waitForFunction(() => window.kazehana.hero.position.y > 28)
    await page.keyboard.down('w')
    await page.waitForFunction(() => window.kazehana.hero.position.z < 23)
    await page.keyboard.down('c')
    await page.waitForFunction(() => window.kazehana.hero.position.y < 23)
    await page.keyboard.up('c')
    await page.waitForFunction(() => window.kazehana.activity.leaves > 24)
    await page.keyboard.up('w')
    await page.keyboard.down('Space')
    await page.waitForFunction(() => window.kazehana.hero.position.y > 103)
    await page.keyboard.up('Space')
    assert.equal(await page.evaluate(() => window.kazehana.activity.leaves), 0)
  }
  for (const name of ['Niedrig', 'Mittel', 'Hoch', 'Ultra']) {
    await page.selectOption('#quality select', name)
    await page.waitForFunction(value => window.kazehana.graphics.profile === value, name)
  }
  if (!fallback) {
    await page.keyboard.press('r')
    await page.locator('#interact').waitFor()
    await campaign(page)
  }
  await page.close()
  assert.deepEqual(errors, [])
}

try {
  await play(false)
  await play(true)
} finally {
  await browser.close()
  await server.close()
}
