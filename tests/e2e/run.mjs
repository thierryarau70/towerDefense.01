/**
 * Testes de ponta a ponta em Chromium, contra a versão gerada em .output/public.
 * Uso: npm run generate && npm run test:e2e [nome do cenário]
 * Requer Playwright com Chromium na máquina (não é dependência do projeto).
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync, cpSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve } from '../../scripts/serve.mjs'
import { localCloud } from '../helpers/cloud.ts'
const { chromium, devices } = createRequire(import.meta.url)('playwright')

const root = new URL('../..', import.meta.url).pathname
const OUT = join(root, '.output/public')
if (!existsSync(OUT)) throw new Error('Rode "npm run generate" antes dos testes de ponta a ponta.')
const shots = process.env.SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const IGNORE = /ReadPixels|GPU stall|Service Worker registration blocked/

const ok = (v, msg) => { if (!v) throw new Error(msg) }
const phone = (name) => { const { defaultBrowserType: _, ...d } = devices[name]; return { ...d, deviceScaleFactor: 1 } }

const light = async (page) => {
  // sem placa de vídeo, a qualidade baixa mantém o teste em tempo real
  await page.evaluate(() => {
    __EB.engine.applySettings({ ...__EB.engine.settings, quality: 'baixa' })
    // e desenha um a cada seis quadros: o jogo corre igual, a CPU agradece
    const P = Object.getPrototypeOf(__EB.engine.scene)
    const draw = P.render
    let n = 0
    let dt = 0
    P.render = function (a, d) { dt += d; if (n++ % 6 === 0) { draw.call(this, a, dt); dt = 0 } }
  })
}

/** liga a página ao servidor de contas embutido, no lugar do verdadeiro */
const CLOUD = '**/functions/v1/eternal-bastion**'
const wire = async (page, cloud, log = []) => page.route(CLOUD, async (r) => {
  const body = r.request().postData()
  log.push(JSON.parse(body).acao)
  const a = await cloud.fetch(new Request('http://nuvem/', { method: 'POST', body }))
  await r.fulfill({ status: a.status, headers: Object.fromEntries(a.headers), body: await a.text() })
})

/** navegadores abertos por cenário: um que falha no meio fecha os seus, senão eles disputam a máquina com os seguintes */
const open = new AsyncLocalStorage()

async function boot(url, o = {}) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  open.getStore()?.push(browser)
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 576 }, locale: 'pt-BR', serviceWorkers: 'block', ...o })
  const page = await ctx.newPage()
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !IGNORE.test(m.text())) errors.push(m.text()) })
  await page.goto(`${url}/?debug=1`)
  await menu(page)
  await light(page)
  return { browser, ctx, page, errors, url }
}
const menu = p => p.waitForFunction(() => window.__EB?.store.screen.value === 'menu', null, { timeout: 30000 })
const world = (p, f, a) => p.evaluate(`((w, e, s, a) => (${f})(w, e, s, a))(__EB.engine.world, __EB.engine, __EB.store, ${JSON.stringify(a ?? null)})`)
/** retrato do jogo para explicar uma falha */
const state = p => world(p, (w, e, s) => JSON.stringify({ tela: s.screen.value, painel: s.panel.value, pausas: [...e.pauses], wave: [w.wave.n, w.wave.phase, w.wave.timer | 0], heroi: [w.hero.x | 0, w.hero.z | 0, w.hero.hp | 0], mira: w.input.aim, ataca: [e.input.attack, w.input.attack], inimigos: w.enemies.filter(x => !x.camp).slice(0, 3).map(x => [x.def, x.x | 0, x.z | 0, x.hp | 0]), mortes: w.stats.kills }))
const until = async (p, f, what, ms = 12000, arg) => {
  const t = Date.now()
  while (!(await world(p, f, arg))) { if (Date.now() - t > ms) throw new Error(`não aconteceu: ${what} ${await state(p)}`); await p.waitForTimeout(80) }
}
/** adianta a simulação sem desenhar */
const skip = (p, s, o = {}) => world(p, (w, _e, _s, { s, o }) => {
  for (let i = 0; i < s * 30; i++) {
    if (o.safe) { w.hero.hp = w.hero.maxHp; w.castle.hp = w.castle.maxHp }
    // só o herói luta: torres e castelo não causam dano
    if (o.alone) w.mods.towerDmgPct = -100
    if (o.near && w.enemies.some(x => !x.camp && Math.hypot(x.x - w.hero.x, x.z - w.hero.z) < o.near)) break
    w.step(1 / 30)
    w.events.length = 0
  }
}, { s, o })
const begin = async (p, cls = 'guerreiro', keep = false) => {
  await p.click('[data-teste=jogar]')
  await p.click(`[data-teste=classe-${cls}]`)
  await p.click('[data-teste=comecar]')
  if (await p.waitForSelector('[data-teste=pular-tutorial]', { timeout: 6000 }).catch(() => null)) await p.click('[data-teste=pular-tutorial]')
  await until(p, (_w, e) => e.mode === 'jogo' && !e.paused, 'partida iniciada')
  // a vantagem inicial fica recolhida, como faria quem quer o campo livre
  if (!keep && await p.waitForSelector('[data-teste=cartao-evento]', { timeout: 3000 }).catch(() => null)) await p.click('[data-teste=cartao-evento] [aria-label=Recolher]')
}

const scenarios = {
  async 'partida no computador'(url) {
    const t = await boot(url)
    const p = t.page
    await begin(p)
    // movimento relativo à câmera
    const a = await world(p, w => [w.hero.x, w.hero.z])
    await p.keyboard.down('d')
    await p.waitForTimeout(900)
    await p.keyboard.up('d')
    const b = await world(p, w => [w.hero.x, w.hero.z])
    ok(Math.hypot(b[0] - a[0], b[1] - a[1]) > 1.5, 'o herói não andou com o teclado')
    await p.waitForTimeout(500)
    ok(await world(p, w => w.soldiers.filter(s => !s.summoned).every(s => Math.hypot(s.x - w.hero.x, s.z - w.hero.z) < 14)), 'os soldados não acompanharam o herói')
    // construir com prévia
    await world(p, (w) => { Object.assign(w.res, { gold: 5000, wood: 5000, stone: 5000, crystals: 40 }) })
    const n = await world(p, w => w.buildings.length)
    await p.keyboard.press('b')
    // no mouse a lista anda com a roda e arrastando, e arrastar não escolhe a obra
    const strip = p.locator('.rolagem-x', { has: p.locator('[data-teste=obra-torre_arqueiros]') })
    const left = () => strip.evaluate(e => [Math.round(e.scrollLeft), e.scrollWidth - e.clientWidth])
    const box = await strip.boundingBox()
    await p.mouse.move(box.x + box.width * 0.7, box.y + 60)
    await p.mouse.wheel(0, 300)
    await p.waitForTimeout(200)
    const [rolled, room] = await left()
    ok(room > 0 && rolled > 0, `a roda não moveu a lista de torres (${rolled} de ${room})`)
    await p.mouse.down()
    await p.mouse.move(box.x + box.width * 0.9, box.y + 60, { steps: 5 })
    await p.mouse.move(box.x + box.width * 0.98, box.y + 60, { steps: 5 })
    await p.mouse.up()
    ok((await left())[0] < rolled, 'arrastar não moveu a lista de torres')
    ok(await world(p, (_w, e) => !e.build), 'arrastar a lista escolheu uma obra')
    await p.mouse.wheel(0, -3000)
    await p.click('[data-teste=obra-torre_arqueiros]')
    for (const [x, y] of [[704, 336], [336, 376], [704, 416], [320, 264]]) {
      await p.mouse.move(x, y)
      await p.waitForTimeout(250)
      if (await world(p, (_w, e) => e.build && !e.build.err)) { await p.mouse.click(x, y); break }
    }
    await until(p, `w => w.buildings.length === ${n + 1}`, 'torre construída')
    // recrutar e evoluir a base pela interface
    const army = await world(p, w => w.soldiers.length)
    await p.keyboard.press('t')
    await p.click('[data-teste=recrutar-recruta]')
    ok(await world(p, w => w.soldiers.length) === army + 1, 'o recruta não entrou no exército')
    await p.keyboard.press('Escape')
    await world(p, (w, _e, s) => { s.openBuilding(w.castle.id) })
    await p.click('[data-teste=evoluir]')
    await until(p, w => w.castle.level === 2, 'castelo no nível 2')
    await until(p, (_w, _e, s) => s.panel.value === null, 'painel fechado durante a cena da evolução')
    await until(p, (_w, e) => !e.paused, 'câmera devolvida depois da evolução')

    // combate com o mouse
    await p.keyboard.press('n')
    await until(p, w => w.wave.phase === 'combate', 'wave chamada')
    await world(p, (w) => { w.soldiers.length = 0 })
    await skip(p, 40, { near: 4, safe: 1, alone: 1 })
    ok(await world(p, w => w.enemies.some(x => !x.camp)), 'nenhum inimigo chegou')
    for (let i = 0; i < 24 && await world(p, w => w.stats.kills === 0); i++) {
      // mira com o cursor em cima do inimigo mais próximo, como uma pessoa faria
      const at = await world(p, (w, e) => {
        w.mods.towerDmgPct = -100
        const f = w.enemies.filter(x => !x.camp).sort((q, r) => Math.hypot(q.x - w.hero.x, q.z - w.hero.z) - Math.hypot(r.x - w.hero.x, r.z - w.hero.z))[0]
        if (Math.hypot(f.x - w.hero.x, f.z - w.hero.z) > 3) { w.hero.x = f.x + 1.6; w.hero.z = f.z + 1.6 }
        const c = e.scene.camera.cam
        const v = c.position.clone().set(f.x, 0.8, f.z).project(c)
        return [Math.min(900, Math.max(100, (v.x + 1) * e.canvas.clientWidth / 2)), Math.min(480, Math.max(100, (1 - v.y) * e.canvas.clientHeight / 2))]
      })
      await p.mouse.move(at[0], at[1])
      if (!i) await p.mouse.down()
      await p.waitForTimeout(250)
    }
    await p.mouse.up()
    ok(await world(p, w => w.stats.kills > 0), `o herói não derrotou ninguém com o mouse ${await state(p)}`)
    // experiência → cartas
    await world(p, (w) => {
      w.hero.xp = 1e4
      w.enemies.filter(x => !x.camp).forEach(x => __EB.damage(w, x, 1e6, { type: 'fisico', hero: true }))
    })
    await p.waitForSelector('[data-teste=carta]')
    ok(await world(p, (_w, e) => e.paused), 'as cartas não pausaram o combate')
    ok((await p.$$('[data-teste=carta]')).length === 3, 'não vieram três cartas')
    if (shots) await p.screenshot({ path: join(shots, 'cartas.png') })
    for (let i = 0; i < 40 && await p.$('[data-teste=carta]'); i++) { await p.waitForTimeout(500); await p.keyboard.press('1'); await p.waitForTimeout(330); if (i === 1) await world(p, w => { w.pendingLevels = Math.min(1, w.pendingLevels) }) }
    ok(await world(p, w => Object.keys(w.cards).length > 0), 'a carta escolhida não foi aplicada')
    // no nível 8 aparece a escolha de caminho
    if (await world(p, w => w.hero.level >= 8 && !w.spec)) {
      await p.click('[data-teste=caminho-ok]')
      await until(p, w => !!w.spec, 'caminho escolhido')
    }
    // as três evoluções pendentes vêm uma depois da outra
    if (await world(p, w => !!w.spec)) {
      await world(p, (w) => { w.hero.level = Math.max(60, w.hero.level); w.recalc() })
      for (const n of [1, 2, 3]) {
        await p.waitForSelector('[data-teste=evo-ok]:not([disabled])')
        await p.click('[data-teste=evo-ok]')
        await p.waitForFunction(k => window.__EB.engine.world.evos.length === k, n)
      }
      ok(await world(p, w => w.hero.maxHp > 0 && w.evos.length === 3), 'as evoluções não foram aplicadas')
    }
    // sem escolher, a carta sai sozinha em dez segundos
    const had = await world(p, (w) => { w.pendingLevels = 1; return Object.values(w.cards).reduce((t, n) => t + n, 0) })
    await p.waitForSelector('[data-teste=carta-tempo]')
    await p.waitForFunction(k => Object.values(window.__EB.engine.world.cards).reduce((t, n) => t + n, 0) > k, had, { timeout: 20000 })
    // salvar, sair, recarregar e continuar
    await p.keyboard.press('p')
    const before = await world(p, w => ({ n: w.wave.n, l: w.hero.level, b: w.buildings.length, c: Object.keys(w.cards).length }))
    await p.click('[data-teste=sair]')
    await p.waitForSelector('[data-teste=continuar]')
    await p.reload()
    await menu(p)
    await light(p)
    await p.click('[data-teste=continuar]')
    await p.click('[data-teste=retomar]')
    const after = await world(p, w => ({ n: w.wave.n, l: w.hero.level, b: w.buildings.length, c: Object.keys(w.cards).length }))
    ok(JSON.stringify(before) === JSON.stringify(after), `a partida voltou diferente: ${JSON.stringify([before, after])}`)
    return t
  },

  async 'celular deitado'(url) {
    const t = await boot(url, phone('iPhone 13 landscape'))
    const p = t.page
    await begin(p, 'arqueiro')
    const cdp = await t.ctx.newCDPSession(p)
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) })
    const vp = p.viewportSize()
    // a placa da horda é pequena e guarda os detalhes atrás de um toque
    const plate = await (await p.$('[data-teste=placa]')).boundingBox()
    ok(plate.height < vp.height * 0.13 && plate.width < vp.width * 0.34, `a placa da horda ocupa demais: ${JSON.stringify(plate)}`)
    ok(!(await p.$('[data-teste=era]')), 'a era aparece sem pedir')
    await p.tap('[data-teste=placa]')
    ok((await p.textContent('[data-teste=placa-detalhes]')).includes('Era da'), 'os detalhes da horda não abriram')
    await p.tap('[data-teste=placa-detalhes]')
    const a = await world(p, w => [w.hero.x, w.hero.z])
    // dois dedos ao mesmo tempo: andar e atacar
    const atk = await (await p.$('[data-teste=atacar]')).boundingBox()
    await touch('touchStart', [[120, vp.height - 90, 1]])
    await touch('touchMove', [[190, vp.height - 90, 1]])
    await touch('touchStart', [[190, vp.height - 90, 1], [atk.x + 30, atk.y + 30, 2]])
    await p.waitForTimeout(900)
    ok(await world(p, (_w, e) => e.touchAttack), 'o segundo dedo não acionou o ataque')
    const b = await world(p, w => [w.hero.x, w.hero.z])
    await touch('touchEnd', [])
    ok(Math.hypot(b[0] - a[0], b[1] - a[1]) > 1.5, 'o joystick não moveu o herói')
    await p.waitForTimeout(300)
    ok(await world(p, (_w, e) => !e.touchAttack && Math.hypot(e.input.moveX, e.input.moveY) < 0.01), 'os controles ficaram presos ao soltar')
    // pinça aproxima a câmera
    const z = await world(p, (_w, e) => e.scene.camera.zoomGoal ?? e.scene.camera.zoom)
    await touch('touchStart', [[380, 200, 1], [440, 200, 2]])
    for (let i = 1; i <= 6; i++) await touch('touchMove', [[380 - i * 10, 200, 1], [440 + i * 10, 200, 2]])
    await touch('touchEnd', [])
    await p.waitForTimeout(400)
    ok(await world(p, (_w, e) => e.scene.camera.zoomGoal ?? e.scene.camera.zoom) !== z, 'a pinça não mudou o zoom')
    // construir pelo toque
    const n = await world(p, w => w.buildings.length)
    await p.tap('[data-teste=construir]')
    await p.tap('[data-teste=obra-torre_arqueiros]')
    await p.tap('[data-teste=confirmar]')
    await until(p, `w => w.buildings.length === ${n + 1}`, 'torre construída pelo toque')
    // nada essencial fora da tela
    await p.waitForSelector('[data-teste=obra-torre_arqueiros]', { state: 'detached' })
    const out = await p.$$eval('button', (els, v) => els.filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -2 || r.top < -2 || r.right > v.width + 2 || r.bottom > v.height + 2) }).map(e => e.getAttribute('aria-label') ?? e.textContent), vp)
    ok(!out.length, `botões fora da tela: ${out}`)
    const small = await p.$$eval('button', els => els.filter(e => { const r = e.getBoundingClientRect(); return r.width && Math.min(r.width, r.height) < 24 }).map(e => e.getAttribute('aria-label') ?? e.textContent))
    ok(!small.length, `alvos de toque pequenos: ${small}`)
    // joystick fixo: tocar longe dele não cria outro; no modo móvel, nasce sob o dedo
    const base = () => p.$eval('[data-teste=joystick] > div', (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)] })
    const home = await base()
    await touch('touchStart', [[250, 150, 1]])
    await p.waitForTimeout(150)
    ok(String(await base()) === String(home), 'o joystick fixo saiu do lugar')
    await touch('touchEnd', [])
    // (o toque pode ter caído em uma construção e aberto o painel dela)
    await world(p, (_w, _e, s) => { s.openPanel(null) })
    await p.waitForTimeout(400)
    await p.tap('[data-teste=pausa]')
    await p.tap('text=Configurações')
    await p.tap('[data-teste=joystick-movel]')
    await p.tap('[aria-label=Fechar]')
    if (await p.$('[data-teste=retomar]')) await p.tap('[data-teste=retomar]')
    await until(p, (_w, e) => !e.paused, 'partida retomada depois dos ajustes')
    await touch('touchStart', [[250, 200, 1]])
    for (let i = 0; i < 20 && String(await base()) === String(home); i++) await p.waitForTimeout(150)
    ok(String(await base()) !== String(home), 'o joystick móvel não acompanhou o dedo')
    await touch('touchEnd', [])
    // menu recolhido da tela limpa
    ok(!(await p.$('[data-teste=inventario]')), 'a tela limpa deixou o inventário à mostra')
    await p.tap('[data-teste=mais]')
    await p.tap('[data-teste=inventario]')
    await until(p, (_w, _e, s) => s.panel.value === 'inventario', 'inventário aberto pelo menu')
    await p.tap('[aria-label=Fechar]')
    await until(p, (_w, e) => !e.paused, 'inventário fechado')
    // segurar o dedo explica a habilidade
    const e = await (await p.$('[data-teste=habilidade-e]')).boundingBox()
    await touch('touchStart', [[e.x + 20, e.y + 20, 1]])
    await p.waitForSelector('[data-teste=dica]')
    await touch('touchEnd', [])
    await p.waitForSelector('[data-teste=dica]', { state: 'detached' })
    // girar para retrato e voltar sem perder a cena
    await p.evaluate(() => document.fullscreenElement && document.exitFullscreen())
    await p.waitForTimeout(200)
    await p.setViewportSize({ width: 390, height: 780 })
    await p.waitForTimeout(500)
    ok(await world(p, (_w, e) => e.pauses.has('girar')), 'em pé, a partida não esperou girar o celular')
    await p.tap('[data-teste=ficar-em-pe]')
    await until(p, (_w, e) => !e.paused, 'partida em pé')
    const cv = await p.$eval('canvas', c => [c.clientWidth, c.clientHeight])
    ok(cv[0] === 390 && cv[1] === 780, 'o campo de batalha não acompanhou a rotação')
    const out2 = await p.$$eval('button', els => els.filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -2 || r.right > 392 || r.bottom > 782) }).map(e => e.getAttribute('aria-label') ?? e.textContent))
    ok(!out2.length, `botões fora da tela em retrato: ${out2}`)
    return t
  },

  async 'menu vivo: aparência, céu e cenas'(url) {
    const { browser, page: p, errors } = await boot(url)
    const look = () => p.evaluate(() => { const m = __EB.engine.menu; return { map: m.world.map.def.id, cls: m.world.hero.cls, castle: m.world.castle.level, clock: m.clock, take: m.name, still: m.still, cut: m.cut } })
    const first = await look()
    ok(first.castle === 5 && first.cls === 'guerreiro', `conta nova: castelo ${first.castle}, ${first.cls}`)
    await p.click('[data-teste=menu-cena]')
    await p.waitForFunction(t => __EB.engine.menu.name !== t, first.take)
    await p.click('[data-teste=menu-aparencia]')
    ok(await p.locator('[data-teste=menu-heroi-mago]').isDisabled(), 'herói bloqueado não pode ser escolhido')
    await p.click('[data-teste=ceu-noite]')
    await p.waitForFunction(() => __EB.engine.menu.clock > 0.6)
    await p.selectOption('[data-teste=menu-mapa]', 'gelida')
    await p.waitForFunction(() => __EB.engine.menu?.world.map.def.id === 'gelida')
    await p.click('[data-teste=menu-heroi-arqueiro]')
    await p.waitForFunction(() => __EB.engine.menu?.world.hero.cls === 'arqueiro')
    await p.click('[data-teste=menu-parada]')
    await p.click('[data-teste=menu-pular]')
    await p.waitForFunction(() => __EB.engine.menu.still && __EB.engine.menu.cut)
    ok(await p.locator('[data-teste=menu-cena]').count() === 0, 'sem botão de próxima cena com a câmera parada')
    if (shots) await p.screenshot({ path: `${shots}/menu-vivo.png` })
    await p.waitForTimeout(600)
    await p.reload()
    await menu(p)
    await light(p)
    const again = await look()
    ok(again.map === 'gelida' && again.cls === 'arqueiro' && again.clock > 0.6 && again.still && again.cut, `a aparência ficou salva: ${JSON.stringify(again)}`)
    // sem cenas, o chefe chega e a batalha segue, sem cartão por cima
    await begin(p)
    await world(p, (w) => { w.eventT = 1e9; const f = w.wave.plan.spawns[0]; w.wave.plan.spawns = [{ ...f, id: 'ignarys', boss: true, delay: 0 }]; w.wave.plan.boss = 'ignarys'; w.wave.timer = 0.1; w.hero.invulnT = 1e9 })
    await p.waitForSelector('[data-teste=partes]')
    ok(await p.evaluate(() => !/para pular/.test(document.body.innerText) && !__EB.engine.pauses.has('cena')), 'pular cenas: chefe sem interrupção')
    ok(/Asas\s*100%/.test(await p.textContent('[data-teste=partes]')), 'partes do dragão na barra do chefe')
    return { browser, page: p, errors }
  },
  async 'interface: mapa, alertas, ordens, teclas e conforto'(url) {
    const t = await boot(url)
    const p = t.page
    await begin(p)
    await world(p, (w) => { w.eventT = 1e9; w.wave.timer = 300 })
    // setas: um chefe longe da tela aparece na borda, e tocar leva a câmera até ele
    await world(p, (w, e) => {
      w.wave.phase = 'combate'
      const r = { x: 0, z: 88 }
      w.era.rifts.push({ x: r.x, z: r.z, seal: 0 })
      e.hooks.hud()
    })
    const seta = p.locator('[data-teste=alerta][aria-label^=Fenda]')
    await seta.waitFor()
    const b = await seta.boundingBox()
    ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= 1024 && b.y + b.height <= 576, 'a seta saiu da tela')
    await seta.click()
    await until(p, (_w, e) => e.scene.look?.z === 88 && e.scene.camera.center.z > 40, 'a câmera foi até a fenda')
    await p.keyboard.down('d')
    await until(p, (_w, e) => !e.scene.look, 'andar devolve a câmera')
    await p.keyboard.up('d')
    await world(p, (w) => { w.era.rifts.length = 0; w.wave.phase = 'prep'; w.wave.timer = 300 })
    // castelo e mapa
    await p.keyboard.press('h')
    await p.waitForSelector('[data-teste=voltar-heroi]')
    await p.click('[data-teste=voltar-heroi]')
    await until(p, (_w, e) => !e.scene.look, 'voltar ao herói')
    await p.click('[data-teste=minimapa]')
    await p.waitForSelector('[data-teste=mapa-grande]')
    ok(await world(p, (_w, e) => e.paused), 'o mapa não pausou')
    const m = await p.locator('[data-teste=mapa-grande]').boundingBox()
    await p.mouse.click(m.x + m.width * 0.25, m.y + m.height * 0.5)
    if (shots) await p.screenshot({ path: join(shots, 'mapa.png') })
    await p.click('[data-teste=ver-ponto]')
    await until(p, (_w, e) => e.scene.look && e.scene.look.x < -40 && !e.paused, 'ver o ponto do mapa')
    await world(p, (_w, e) => e.lookAt(null))
    // menu circular: a tecla abre, o tempo desacelera, a direção escolhe
    await p.mouse.move(500, 300)
    await p.keyboard.down('Backquote')
    await p.waitForSelector('[data-teste=radial]')
    ok(await world(p, (_w, e) => e.ordering), 'o tempo não desacelerou')
    const alvo = await p.locator('[data-teste=radial] [data-teste^=radial-]').nth(2).evaluate(x => { const r = x.getBoundingClientRect(); return [x.dataset.teste.slice(7), r.left + r.width / 2, r.top + r.height / 2] })
    await p.mouse.move(alvo[1], alvo[2], { steps: 3 })
    if (shots) await p.screenshot({ path: join(shots, 'radial.png') })
    await p.keyboard.up('Backquote')
    await until(p, (_w, e) => !e.ordering, 'o menu fechou')
    ok(await world(p, (w, _e, _s, id) => w.command === id, alvo[0]), `a ordem ${alvo[0]} não foi dada`)
    // trocar tecla: esquiva no J, que passa a valer na hora e aparece no botão
    await p.keyboard.press('p')
    await p.click('[data-teste=ajustes]')
    await p.click('[data-teste=tecla-esquiva]')
    await p.keyboard.press('Digit1')
    await p.waitForSelector('text=Escolha outra')
    await p.keyboard.press('j')
    ok(/^J$/.test((await p.textContent('[data-teste=tecla-esquiva]')).trim()), 'a tecla não trocou')
    await p.click('[data-teste=calma]')
    await p.click('[data-teste=letra]')
    await p.click('[data-teste=cores-verde]')
    // estilo da partida: começa no clássico, muda na hora e volta, com a mesma batalha
    ok(await world(p, (_w, e) => !e.scene.pixel && e.canvas.style.imageRendering === 'auto'), 'a partida não começou no gráfico clássico')
    await world(p, (w) => { window.__mesmo = w })
    await p.click('[data-teste=estilo-pixel]')
    await until(p, (w, e) => !!e.scene.pixel && e.canvas.style.imageRendering === '' && w === window.__mesmo, 'o pixel art ligar')
    await p.click('[data-teste=estilo-classico]')
    await until(p, (w, e) => !e.scene.pixel && w === window.__mesmo, 'o clássico voltar')
    await p.click('[data-teste=leitura-facil]')
    await p.click('[data-teste=barFoes-sempre]')
    await p.click('[data-teste=barWorks-nunca]')
    ok(await p.evaluate(() => document.documentElement.classList.contains('contraste')), 'o alto contraste não valeu')
    ok(await world(p, (_w, e) => { const o = e.scene.overlay; return o.look.uSize.value === 1.5 && o.look.uMarks.value === 1 && o.numSize === 1.3 && o.show.foes === 'sempre' && o.show.works === 'nunca' }), 'as barras de vida não mudaram na cena')
    if (shots) await p.screenshot({ path: join(shots, 'conforto.png') })
    ok(await p.evaluate(() => document.documentElement.className.includes('calma') && document.documentElement.className.includes('letra-simples')), 'conforto não valeu na página')
    ok(await world(p, (_w, e) => e.scene.calm && e.scene.camera.shakeScale === 0 && e.scene.effects.danger === '#ffd400'), 'conforto não valeu na cena')
    await p.keyboard.press('Escape')
    await until(p, (_w, e) => !e.paused, 'fechou as configurações')
    await world(p, (w) => { w.hero.energy = 100 })
    await p.keyboard.press('j')
    await until(p, w => w.hero.energy < 99, 'a tecla nova esquiva')
    // velocidades: o mundo acompanha 1x, 1,5x, 2x e 3x do relógio de parede
    for (const k of [1, 1.5, 2, 3]) {
      const r = await world(p, async (w, e, _s, k) => { e.speed = k; const t = w.time; const n = performance.now(); await new Promise(f => setTimeout(f, 2500)); return (w.time - t) / ((performance.now() - n) / 1000) }, k)
      ok(Math.abs(r - k) < k * 0.15, `a ${k}x o mundo correu a ${r.toFixed(2)}x`)
    }
    // sair da janela não pausa: nem sem foco, nem escondida, quando o navegador deixa de pedir quadros
    const away = await world(p, async (w, e) => {
      const real = window.requestAnimationFrame
      const wait = ms => new Promise(f => setTimeout(f, ms))
      window.dispatchEvent(new Event('blur'))
      let next
      window.requestAnimationFrame = (f) => { next = f; return 0 }
      await wait(200)
      const t0 = w.time
      await wait(600)
      const frozen = w.time - t0
      const hide = (v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')) }
      hide(true)
      const t1 = w.time
      const n = performance.now()
      await wait(3000)
      const rate = (w.time - t1) / ((performance.now() - n) / 1000)
      hide(false)
      window.requestAnimationFrame = real
      real(next)
      await wait(300)
      return { frozen, rate, speed: e.speed, paused: e.paused }
    })
    ok(away.frozen === 0, 'o teste não parou os quadros')
    ok(Math.abs(away.rate - away.speed) < away.speed * 0.15 && !away.paused, `escondida, a partida devia seguir a ${away.speed}x: ${JSON.stringify(away)}`)
    await world(p, (_w, e) => { e.speed = 1 })
    for (const k of [1.5, 2, 3, 1]) { await p.keyboard.press('g'); await until(p, (_w, e, _s, k) => e.speed === k, `o botão de velocidade foi a ${k}x`, 12000, k) }
    // as escolhas continuam depois de recarregar
    await p.waitForTimeout(400)
    await p.reload()
    await menu(p)
    await light(p)
    ok(await p.evaluate(() => document.documentElement.classList.contains('calma') && __EB.engine.settings.keys.esquiva === 'KeyJ' && __EB.engine.settings.barSize === 1.5 && __EB.engine.settings.barFoes === 'sempre'), 'as configurações não foram guardadas')
    return t
  },

  async 'toque: três dedos, menu circular e controles no lugar'(url) {
    const t = await boot(url, phone('iPhone 13 landscape'))
    const p = t.page
    await begin(p)
    await world(p, (w, e) => { w.eventT = 1e9; w.wave.timer = 300; e.applySettings({ ...e.settings, autoAttack: false, autoSkills: false }) })
    const cdp = await t.ctx.newCDPSession(p)
    const mid = async (q) => { const b = await p.locator(q).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
    const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, id) => ({ x: q.x, y: q.y, id: q.id ?? id })) })
    const j = await mid('[data-teste=joystick] > div')
    const atk = await mid('[data-teste=atacar]')
    const sk = await mid('[data-teste=habilidade-q]')
    const x0 = await world(p, w => w.hero.x)
    await world(p, (w) => { w.hero.mana = w.hero.stats.mana; window.__cast = 0; for (const k in w.hero.cds) w.hero.cds[k] = 0 })
    await send('touchStart', [j])
    await send('touchMove', [{ x: j.x + 50, y: j.y }])
    await send('touchStart', [{ x: j.x + 50, y: j.y }, atk])
    await until(p, (w, e) => w.input.attack && Math.hypot(w.input.mx, w.input.mz) > 0.8, 'andar e atacar ao mesmo tempo')
    await send('touchStart', [{ x: j.x + 50, y: j.y }, atk, sk])
    await until(p, w => w.hero.mana < w.hero.stats.mana - 1, 'usar a habilidade com os outros dois dedos na tela')
    ok(await world(p, (w, e) => e.touchAttack && Math.hypot(w.input.mx, w.input.mz) > 0.8), 'a habilidade soltou o analógico ou o ataque')
    await send('touchEnd', [])
    await until(p, (w, e) => !e.touchAttack && Math.hypot(w.input.mx, w.input.mz) < 0.1, 'soltar os dedos para o herói')
    ok(Math.abs(await world(p, w => w.hero.x) - x0) > 0.5, 'o herói não andou')
    // as oito direções chegam inteiras ao mundo
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      await send('touchStart', [j])
      await send('touchMove', [{ x: j.x + Math.cos(a) * 50, y: j.y + Math.sin(a) * 50 }])
      const d = await p.evaluate(() => [__EB.engine.input.joy.x, __EB.engine.input.joy.y])
      ok(Math.abs(d[0] - Math.cos(a)) < 0.05 && Math.abs(d[1] + Math.sin(a)) < 0.05, `direção ${i} errada: ${d}`)
      await send('touchEnd', [])
    }
    // o aparelho às vezes não entrega o fim do toque: o dedo seguinte assume o analógico em vez de ser ignorado
    await p.evaluate(({ x, y }) => document.querySelector('[data-teste=joystick]').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 991, pointerType: 'touch', clientX: x + 40, clientY: y, bubbles: true, cancelable: true })), j)
    ok(await world(p, (_w, e) => e.input.joy.x > 0.5), 'o toque perdido não foi simulado')
    await send('touchStart', [j])
    await send('touchMove', [{ x: j.x, y: j.y - 50 }])
    ok(await world(p, (_w, e) => e.input.joy.y > 0.9 && Math.abs(e.input.joy.x) < 0.1), 'o analógico ficou preso no toque perdido')
    await send('touchEnd', [])
    ok(await world(p, (_w, e) => Math.hypot(e.input.joy.x, e.input.joy.y) === 0), 'o analógico não voltou ao centro')
    // outro caso: o dedo some e o próximo toque é em outro lugar da tela
    await p.evaluate(({ x, y }) => document.querySelector('[data-teste=joystick]').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 992, pointerType: 'touch', clientX: x + 40, clientY: y, bubbles: true, cancelable: true })), j)
    await send('touchStart', [sk])
    await send('touchEnd', [])
    ok(await world(p, (_w, e) => Math.hypot(e.input.joy.x, e.input.joy.y) === 0), 'o herói continuou andando sozinho')
    // subir de nível recolhe o menu de opções, e um toque fora também
    await p.tap('[data-teste=mais]')
    await p.waitForSelector('[data-teste=mapa]')
    await world(p, (w) => { w.pendingLevels = 1 })
    await p.waitForSelector('[data-teste=carta]')
    ok(!await p.$('[data-teste=mapa]'), 'o menu continuou aberto sobre as cartas')
    await until(p, (w, e, s) => { if (w.cardChoices) s.pick(w.cardChoices[0].id); return !w.cardChoices && !e.paused }, 'carta escolhida')
    await p.tap('[data-teste=mais]')
    await p.waitForSelector('[data-teste=mapa]')
    await p.touchscreen.tap(j.x, j.y)
    await p.waitForSelector('[data-teste=mapa]', { state: 'detached' })
    // segurar o botão de ordens e arrastar escolhe; o outro polegar continua andando
    const o = await mid('[data-teste=ordens]')
    await send('touchStart', [j])
    await send('touchMove', [{ x: j.x + 50, y: j.y }])
    await send('touchStart', [{ x: j.x + 50, y: j.y }, o])
    await p.waitForSelector('[data-teste=radial]')
    await send('touchMove', [{ x: j.x + 48, y: j.y }, { x: o.x, y: o.y - 90 }])
    if (shots) await p.screenshot({ path: join(shots, 'radial-celular.png') })
    const want = await p.locator('[data-teste=radial] .ligado').getAttribute('data-teste')
    ok(await world(p, (w, e) => e.ordering && Math.hypot(w.input.mx, w.input.mz) > 0.8), 'o menu parou o analógico')
    // o protocolo do navegador só solta todos os dedos de uma vez
    await send('touchEnd', [])
    await p.waitForSelector('[data-teste=radial]', { state: 'detached' })
    ok(await world(p, (w, _e, _s, id) => w.command === id, want.slice(7)), `a ordem ${want} não foi dada`)
    // toque rápido abre a fileira
    await p.tap('[data-teste=ordens]')
    await p.waitForSelector('[aria-label="Ordens das tropas. Segure e arraste para o menu circular"].ligado')
    await p.tap('[data-teste=ordens]')
    // mudar de lugar e de tamanho
    await p.tap('[data-teste=pausa]')
    await p.tap('[data-teste=ajustes]')
    await p.waitForSelector('[data-teste=editar-controles]').catch(async () => { throw new Error('configurações não abriram: ' + await state(p) + await p.evaluate(() => document.body.innerText.slice(-400))) })
    await p.tap('[data-teste=editar-controles]')
    const a0 = await mid('[data-teste=mover-acoes]')
    await send('touchStart', [a0])
    await send('touchMove', [{ x: a0.x - 120, y: a0.y - 10 }])
    await send('touchMove', [{ x: a0.x - 160, y: a0.y - 20 }])
    await send('touchEnd', [])
    await p.locator('[data-teste=editor-controles] input[type=range]').first().fill('0.9')
    if (shots) await p.screenshot({ path: join(shots, 'editor.png') })
    await p.tap('[data-teste=salvar-controles]')
    await p.waitForSelector('[data-teste=editor-controles]', { state: 'detached' })
    await p.tap('[aria-label=Fechar]')
    await until(p, (_w, e) => !e.paused, 'voltou à partida')
    const b = await mid('[data-teste=atacar]')
    ok(b.x < atk.x - 90, `o ataque não mudou de lugar (${atk.x | 0} → ${b.x | 0})`)
    if (shots) await p.screenshot({ path: join(shots, 'controles.png') })
    await p.touchscreen.tap(b.x, b.y)
    // com o canhoto ligado, nada fica fora da tela nem um sobre o outro
    for (const left of [false, true]) {
      await p.evaluate((left) => { const s = __EB.engine.settings; __EB.engine.applySettings({ ...s }); window.__set({ padPos: {}, padSize: 1.3, leftHanded: left }) }, left)
      await p.waitForTimeout(250)
      const r = await p.evaluate(() => Object.fromEntries(['joystick', 'atacar', 'exercito', 'ordens', 'construir', 'esquivar', 'habilidade-q', 'habilidade-r'].map((k) => { const q = document.querySelector(`[data-teste=${k}]`); const b = (k === 'joystick' ? q.firstElementChild : q).getBoundingClientRect(); return [k, [b.left, b.top, b.right, b.bottom]] })))
      const ks = Object.keys(r)
      for (const k of ks) ok(r[k][0] >= -1 && r[k][1] >= -1 && r[k][2] <= 845 && r[k][3] <= 391, `${k} fora da tela (canhoto ${left}): ${r[k]}`)
      for (const x of ks) for (const y of ks) if (x < y) ok(!(r[x][0] < r[y][2] - 3 && r[y][0] < r[x][2] - 3 && r[x][1] < r[y][3] - 3 && r[y][1] < r[x][3] - 3), `${x} sobre ${y} (canhoto ${left}): ${r[x].map(Math.round)} / ${r[y].map(Math.round)}`)
      if (shots) await p.screenshot({ path: join(shots, `canhoto-${left}.png`) })
    }
    return t
  },

  async 'conta: progresso em dois aparelhos'(url) {
    const cloud = await localCloud()
    const log = []
    const t = await boot(url)
    const p = t.page
    await wire(p, cloud, log)
    const sign = async (p, mode, nick, pass) => {
      await p.click('[data-teste=menu-conta]')
      await p.click(`[data-teste=modo-${mode}]`)
      await p.fill('[data-teste=campo-apelido]', nick)
      await p.fill('[data-teste=campo-senha]', pass)
      await p.click('[data-teste=enviar-conta]')
    }
    const synced = (p, x = 'Tudo salvo') => p.waitForFunction(x => document.querySelector('[data-teste=situacao]')?.textContent.includes(x), x, { timeout: 15000 })
    const saved = async () => JSON.parse((await cloud.pg.query('select data from eternal_bastion.saves')).rows[0]?.data ?? 'null')
    await sign(p, 'criar', 'Defensor', 'senha-do-forte')
    const code = await p.textContent('[data-teste=codigo]')
    if (shots) await p.screenshot({ path: join(shots, 'conta-codigo.png') })
    await p.click('[data-teste=guardei]')
    await synced(p)
    if (shots) await p.screenshot({ path: join(shots, 'conta.png') })
    await p.click('[aria-label=Fechar]')
    // luta: vários salvamentos locais, no máximo um envio; ao voltar ao menu, a partida sobe
    await begin(p)
    log.length = 0
    await world(p, (w) => { w.wave.n = 5; w.res.gold = 777 })
    for (let i = 0; i < 4; i++) { await world(p, (_w, e) => e.hooks.save()); await p.waitForTimeout(1500) }
    ok(log.filter(x => x === 'enviar').length <= 1, `envios demais durante a batalha: ${log}`)
    await world(p, (_w, _e, s) => s.openPanel('pausa'))
    await p.click('[data-teste=sair]')
    for (let i = 0; (await saved())?.run?.wave.n !== 5; i++) { ok(i < 60, 'a partida não chegou à nuvem'); await p.waitForTimeout(250) }
    // segundo aparelho, vazio: recebe tudo sem perguntar
    const u = await boot(url, phone('iPhone 13 landscape'))
    const q = u.page
    await wire(q, cloud)
    await sign(q, 'entrar', 'defensor', 'senha-errada')
    await q.waitForSelector('[data-teste=erro-conta]')
    if (shots) await q.screenshot({ path: join(shots, 'conta-celular.png') })
    await q.fill('[data-teste=campo-senha]', 'senha-do-forte')
    await q.click('[data-teste=enviar-conta]')
    await synced(q)
    await q.click('[aria-label=Fechar]')
    await q.click('[data-teste=continuar]')
    await until(q, w => w.wave.n === 5 && w.res.gold >= 777, 'a partida do outro aparelho')
    await world(q, (w) => { w.wave.n = 6 }) // continuar já abre a pausa
    await q.click('[data-teste=sair]')
    for (let i = 0; (await saved())?.run?.wave.n !== 6; i++) { ok(i < 60, 'o segundo aparelho não enviou'); await q.waitForTimeout(250) }
    // o primeiro mudou sem saber: pergunta qual manter, e reabrir não perde a pergunta
    await p.click('[data-teste=continuar]')
    await until(p, w => w.wave.n === 5, 'continuar no primeiro')
    await world(p, (w) => { w.wave.n = 9 }) // continuar já abre a pausa
    await p.click('[data-teste=sair]')
    await p.waitForSelector('[data-teste=manter-nuvem]', { timeout: 15000 })
    if (shots) await p.screenshot({ path: join(shots, 'conta-escolha.png') })
    await p.waitForFunction(() => document.querySelector('[aria-label^=Escolha]')?.textContent.includes('na wave 9'))
    ok((await saved()).run.wave.n === 6, 'o conflito gravou por cima')
    await p.click('[data-teste=manter-nuvem]')
    await p.waitForSelector('[data-teste=manter-nuvem]', { state: 'detached' })
    ok((await p.textContent('[data-teste=continuar]')).includes('wave 6'), 'a escolha da nuvem não entrou')
    // sem rede o jogo segue; quando volta, envia sozinho. A sessão sobrevive a recarregar.
    await p.unroute(CLOUD)
    await p.route(CLOUD, r => r.abort())
    await p.reload()
    await menu(p)
    await light(p)
    await p.click('[data-teste=continuar]')
    await until(p, w => w.wave.n === 6, 'jogar sem o servidor')
    await world(p, (w) => { w.wave.n = 7 }) // continuar já abre a pausa
    await p.click('[data-teste=sair]')
    await p.click('[data-teste=menu-conta]')
    await synced(p, 'Sem conexão')
    await p.unroute(CLOUD)
    await wire(p, cloud)
    await p.evaluate(() => window.dispatchEvent(new Event('online')))
    await synced(p)
    ok((await saved()).run.wave.n === 7, 'não enviou quando a rede voltou')
    // sair mantém o progresso local; o código recupera a conta
    await p.click('[data-teste=sair-conta]')
    await p.click('[data-teste=esqueci]')
    await p.fill('[data-teste=campo-apelido]', 'Defensor')
    await p.fill('[data-teste=campo-codigo]', code)
    await p.fill('[data-teste=campo-senha]', 'senha-nova-forte')
    await p.click('[data-teste=enviar-conta]')
    await p.waitForSelector('[data-teste=codigo]')
    ok(await p.textContent('[data-teste=codigo]') !== code, 'o código não foi trocado')
    t.errors = t.errors.filter(e => !/Failed to load resource/.test(e))
    ok(!u.errors.filter(e => !/Failed to load resource/.test(e)).length, `erros no segundo aparelho: ${u.errors.join(' | ')}`)
    await u.browser.close()
    return t
  },
  async 'tutorial da primeira partida'(url) {
    for (const mobile of [false, true]) {
      const t = await boot(url, mobile ? { ...phone('iPhone 13 landscape') } : {})
      const p = t.page
      const title = async (x) => { await p.waitForFunction(x => document.querySelector('[data-teste=tutorial] .titulo')?.textContent.includes(x), x) ; if (shots) await p.screenshot({ path: `${shots}/tutorial-${mobile ? 'cel' : 'pc'}-${x.split(' ')[0]}.png` }) }
      const tap = s => mobile ? p.tap(s) : p.click(s)
      const go = async () => { await tap('[data-teste=jogar]'); await tap('[data-teste=classe-guerreiro]'); await tap('[data-teste=comecar]') }
      await go()
      await title('Proteja')
      const timer = await world(p, w => w.wave.timer)
      await tap('[data-teste=proximo-tutorial]')
      await title('Ande')
      if (mobile) await world(p, (w) => { w.hero.setPos(w.hero.x + 6, w.hero.z) })
      else { await p.keyboard.down('d'); await title('Aproxime'); await p.keyboard.up('d') }
      await title('Aproxime')
      await tap('[data-teste=zoom-menos]')
      await title('Ataque')
      const atk = mobile ? await p.locator('[data-teste=atacar]').boundingBox() : { x: 500, y: 330, width: 60, height: 60 }
      if (mobile) await p.locator('[data-teste=atacar]').dispatchEvent('pointerdown')
      else { await p.mouse.move(atk.x, atk.y); await p.mouse.down() }
      await title('Use')
      if (mobile) await p.locator('[data-teste=atacar]').dispatchEvent('pointerup')
      else await p.mouse.up()
      await tap('[data-teste=habilidade-q]')
      await title('Desvie')
      await tap('[data-teste=esquivar]')
      await title('Erga')
      await tap('[data-teste=construir]')
      await p.waitForFunction(() => document.querySelector('[data-teste=tutorial] p')?.textContent.includes('Torre de Arqueiros'))
      if (shots) await p.screenshot({ path: `${shots}/tutorial-${mobile ? 'cel' : 'pc'}-obras.png` })
      await tap('[data-teste=obra-torre_arqueiros]')
      if (mobile) {
        for (const [dx, dz] of [[0, 0], [8, 0], [0, 8], [-8, 4], [8, 10]]) {
          await world(p, (w, e, _s, [dx, dz]) => { e.build.x = w.hero.x + dx; e.build.z = w.hero.z + dz }, [dx, dz])
          await p.waitForTimeout(350)
          if (await p.locator('[data-teste=confirmar]:not([disabled])').count()) break
        }
        await tap('[data-teste=confirmar]')
      } else {
        for (const [x, y] of [[704, 336], [336, 376], [704, 416], [320, 264], [600, 440]]) {
          await p.mouse.move(x, y)
          await p.waitForTimeout(300)
          if (await world(p, (_w, e) => e.build && !e.build.err)) { await p.mouse.click(x, y); break }
        }
      }
      await title('Melhore')
      // a torre erguida muda de lugar entre as waves, de graça
      await world(p, w => { for (const b of w.buildings) b.buildT = 0 })
      const tower = await world(p, (w, _e, s) => { const t = w.buildings.filter(b => b.type === 'torre_arqueiros').at(-1); s.openBuilding(t.id); return { id: t.id, cx: t.cx, cz: t.cz, gold: w.res.gold } })
      await tap('[data-teste=mover]')
      await until(p, (_w, e) => e.build?.move !== undefined, 'torre na mão')
      for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3], [5, 5], [-5, -5]]) {
        await world(p, (_w, e, _s, [x, z]) => { e.build.cx = x; e.build.cz = z; e.checkBuild() }, [tower.cx + dx, tower.cz + dz])
        if (await world(p, (_w, e) => !e.build.err && e.confirmBuild())) break
      }
      ok(await world(p, (w, e, _s, t) => { const b = w.buildingById.get(t.id); return !e.build && (b.cx !== t.cx || b.cz !== t.cz) && w.res.gold >= t.gold }, tower), 'a torre não mudou de lugar')
      await tap('[data-teste=proximo-tutorial]')
      await title('Conheça')
      ok(Math.abs(await world(p, w => w.wave.timer) - timer) < 0.01, 'a horda não esperou o tutorial')
      await tap('[data-teste=exercito]')
      await until(p, (_w, _e, s) => s.panel.value === 'exercito', 'painel do exército')
      await p.waitForTimeout(400)
      await world(p, (_w, _e, s) => s.openPanel('exercito'))
      await title('Dê ordens')
      await tap('[data-teste=proximo-tutorial]')
      await title('Explore')
      await tap('[data-teste=minimapa]')
      await until(p, (_w, _e, s) => s.panel.value === 'mapa', 'mapa aberto')
      await world(p, (_w, _e, s) => s.openPanel('mapa'))
      await title('Equipe')
      await tap('[data-teste=proximo-tutorial]')
      await title('Seus recursos')
      await tap('[data-teste=proximo-tutorial]')
      await title('Chame')
      await tap('[data-teste=chamar-wave]')
      await title('Agora')
      await tap('[data-teste=proximo-tutorial]')
      await p.waitForSelector('[data-teste=tutorial]', { state: 'detached' })
      ok(await world(p, w => !w.hold && w.wave.phase === 'combate'), 'a wave não começou depois do tutorial')
      // na segunda partida não aparece; pela ajuda volta, e Pular encerra na hora
      await world(p, (_w, _e, s) => s.toMenu())
      await menu(p)
      await go()
      await tap('[data-teste=comecar]')
      await until(p, (_w, e) => e.mode === 'jogo' && !e.paused, 'segunda partida')
      await p.waitForTimeout(700)
      ok(!(await p.locator('[data-teste=tutorial]').count()), 'o tutorial apareceu de novo sozinho')
      await world(p, (_w, _e, s) => s.openPanel('ajuda'))
      await tap('[data-teste=rever-tutorial]')
      await title('Proteja')
      await tap('[data-teste=pular-tutorial]')
      await p.waitForSelector('[data-teste=tutorial]', { state: 'detached' })
      const a = await world(p, w => w.wave.timer)
      await until(p, `w => w.wave.timer < ${a}`, 'contagem da horda depois de pular')
      if (mobile) return t
      ok(!t.errors.length, `erros no console: ${t.errors.join(' | ')}`)
      await t.browser.close()
    }
  },
  async 'novidades: dicas, noite, eventos, construtor, conquistas e chefe'(url) {
    const t = await boot(url)
    const p = t.page
    await begin(p)
    await world(p, (w) => { Object.assign(w.res, { gold: 5000, wood: 5000, stone: 5000, crystals: 40 }) })
    await p.hover('[data-teste=habilidade-q]')
    await p.waitForSelector('[data-teste=dica]')
    const tip = await p.textContent('[data-teste=dica]')
    ok(/Investida/.test(tip) && /Atordoa/.test(tip) && /14/.test(tip) && /7 s/.test(tip), `carta incompleta: ${tip}`)
    ok(await p.locator('[data-teste=dica] img').evaluate(async (i) => { await i.decode(); return i.naturalWidth }) === 200, 'a pintura da habilidade não carregou')
    if (shots) await p.screenshot({ path: join(shots, 'carta.png') })
    await p.mouse.move(500, 300)
    await p.waitForSelector('[data-teste=dica]', { state: 'detached' })
    // construtor contratado conserta sozinho
    await p.keyboard.press('t')
    await p.click('[data-teste=contratar-construtor]')
    ok(await world(p, w => w.builders.length) === 1, 'o construtor não foi contratado')
    await p.keyboard.press('Escape')
    const hp = await world(p, (w) => { const b = w.buildings.find(x => x.type === 'torre_arqueiros'); b.hp = b.maxHp * 0.3; return b.hp })
    await skip(p, 25)
    ok(await world(p, w => w.buildings.find(x => x.type === 'torre_arqueiros').hp) > hp * 1.5, 'o construtor não reparou a torre')
    // com o castelo evoluído, a obra já nasce no mesmo nível
    await world(p, (w) => { w.castle.level = 3; Object.assign(w.res, { gold: 9000, wood: 9000, stone: 9000 }) })
    await p.keyboard.press('b')
    ok(/Nível 3/.test(await p.textContent('[data-teste=nivel-obra]')), 'o painel não ofereceu o nível do castelo')
    await p.click('[data-teste=nivel-obra] [aria-label^=Diminuir]')
    await p.click('[data-teste=nivel-obra] [aria-label^=Aumentar]')
    await p.click('[data-teste=obra-torre_arqueiros]')
    const spot = await world(p, (w, e) => {
      for (let r = 4; r < 26; r += 1) for (let a = 0; a < 6.3; a += 0.3) {
        e.moveBuild(w.hero.x + Math.sin(a) * r, w.hero.z + Math.cos(a) * r)
        if (!e.build.err) return e.build.level
      }
      return 0
    })
    ok(spot === 3, `a prévia não saiu no nível 3 (${spot})`)
    await world(p, (_w, e) => e.confirmBuild())
    ok(await world(p, w => w.buildings.at(-1).type === 'torre_arqueiros' && w.buildings.at(-1).level === 3), 'a torre não nasceu no nível 3')
    // a câmera se afasta até ver o reino inteiro
    for (let i = 0; i < 14; i++) await p.mouse.wheel(0, 400)
    ok(await world(p, (_w, e) => e.scene.camera.zoomGoal) > 100, 'o afastamento da câmera continua curto')
    for (let i = 0; i < 9; i++) await p.mouse.wheel(0, -400)
    // evento de mundo: só depois da primeira wave, que a pausa de um minuto ainda estaria segurando
    await p.keyboard.press('n'); await until(p, w => w.wave.n > 0, 'primeira wave')
    await world(p, (w) => { w.eventT = 0 })
    await p.waitForSelector('[data-teste=evento]')
    // a noite cai e o relógio acompanha
    await world(p, (w) => { w.dayT = 0 })
    await skip(p, 150, { safe: 1 })
    ok(await world(p, w => w.night), 'não anoiteceu')
    await p.waitForSelector('[data-teste=relogio][aria-label^=Noite]')
    if (shots) await p.screenshot({ path: join(shots, 'noite.png') })
    // conquista na hora, uma única vez
    // a placa espera as cartas: quem subiu de nível enquanto anoitecia escolhe antes
    await until(p, (w, e, s) => { if (w.cardChoices) s.pick(w.cardChoices[0].id); return !w.cardChoices && !e.paused }, 'cartas escolhidas')
    await world(p, (w) => { w.stats.kills = Math.max(w.stats.kills, 120) })
    await until(p, (w, e, s) => { if (w.cardChoices) s.pick(w.cardChoices[0].id); return !!document.querySelector('[data-teste=conquista]') }, 'placa de conquista').catch(async (x) => { throw new Error(x.message.split('\n')[0] + JSON.stringify(await world(p, (w, e, s) => ({ kills: w.stats.kills, earned: w.earned, wave: w.wave.n, over: w.over, boss: !!s.hud.value.boss, panel: s.panel.value, pauses: [...e.pauses], ask: w.event?.id, cards: !!w.cardChoices })))) })
    ok(await world(p, w => new Set(w.earned).size === w.earned.length && w.earned.length > 0), 'conquista repetida')
    // chefe: a interface some e o chefe fica dentro do quadro
    await world(p, (w, e) => {
      w.cardChoices = null
      w.pendingLevels = 0
      e.resume('cartas')
      w.enemies.length = 0
      w.wave.queue && (w.wave.queue.length = 0)
      const f = w.wave.plan.spawns[0]
      w.wave.plan.spawns = [{ ...f, delay: 0 }, { ...f, id: 'brakk', boss: true, delay: 0 }]
      w.wave.phase = 'prep'
      w.wave.timer = 0.05
    })
    await until(p, (w, e) => { w.pendingLevels = 0; return e.pauses.has('cena') }, 'cena do chefe', 20000)
    ok(await world(p, (_w, e) => e.pauses.has('cena')), `o chefe não apareceu ${await state(p)}`)
    await p.waitForTimeout(1500)
    const at = await world(p, (w, e) => { const b = w.enemies.find(x => x.boss); const c = e.scene.camera.cam; const f = e.scene.units.frame(b.def, 1); const v = c.position.clone().set(b.x, e.scene.units.unitY(w, b, b.x, b.z) + f.mid, b.z).project(c); return [v.x, v.y, v.z] })
    ok(Math.abs(at[0]) < 0.5 && Math.abs(at[1]) < 0.6 && at[2] < 1, `chefe fora do quadro: ${at}`)
    ok(await p.$eval('[data-teste=habilidade-q]', (e) => { for (let n = e; n; n = n.parentElement) if (Number(getComputedStyle(n).opacity) < 0.1) return true; return false }).catch(() => true), 'a interface ficou por cima da cena do chefe')
    if (shots) await p.screenshot({ path: join(shots, 'chefe.png') })
    await until(p, (_w, e) => !e.pauses.has('cena'), 'câmera devolvida depois do chefe', 20000)
    return t
  },

  async 'carregamento, o que mudou, castelo alto e venda em lote'(url) {
    // a abertura animada aparece antes do jogo e some sozinha
    const t = await boot(url)
    const p = t.page
    await p.waitForSelector('#abertura', { state: 'detached' })
    ok(!(await p.locator('[data-teste=fechar-novidades]').count()), 'quem está começando não precisa ver as novidades')
    await p.goto(`${url}/?debug=1`, { waitUntil: 'commit' })
    await p.waitForSelector('#abertura .castelo')
    // aqui o menu ainda está na qualidade cheia: sem placa de vídeo a foto demora
    if (shots) { await p.waitForTimeout(900); await p.screenshot({ path: join(shots, 'abertura.png'), timeout: 45000 }) }
    await menu(p)
    await light(p)
    await p.waitForSelector('#abertura', { state: 'detached' })
    // começar mostra a pintura do herói e o tempo do jogo espera
    await p.click('[data-teste=jogar]')
    await p.click('[data-teste=classe-guerreiro]')
    await p.click('[data-teste=comecar]')
    await p.waitForSelector('[data-teste=carregando]')
    ok(/Guerreiro/.test(await p.textContent('[data-teste=carregando]')), 'o carregamento não diz quem vai lutar')
    if (shots) { await p.waitForTimeout(350); await p.screenshot({ path: join(shots, 'carregando.png') }) }
    await p.waitForSelector('[data-teste=carregando]', { state: 'detached' })
    ok(await world(p, w => w.stats.time) < 1.5, 'a partida correu escondida atrás do carregamento')
    await p.click('[data-teste=pular-tutorial]')
    // castelo acima do nível 5
    await world(p, (w, _e, s) => { w.castle.level = 5; Object.assign(w.res, { gold: 90000, wood: 90000, stone: 90000, crystals: 900 }); s.openBuilding(w.castle.id) })
    await p.click('[data-teste=evoluir]')
    await until(p, w => w.castle.level === 6, 'castelo no nível 6')
    ok(await world(p, w => w.buildingName(w.castle)) === 'Castelo Imperial', 'o castelo não mudou de nome')
    await until(p, (_w, e) => !e.pauses.has('cena'), 'fim da cena do castelo')
    // mochila inteira vendida de uma vez, sem mexer no que está equipado
    await world(p, (w) => { w.bag = Array.from({ length: 9 }, (_, i) => ({ uid: `t${i}`, kind: 'anel', name: `Anel ${i}`, icon: 'ring', rarity: i < 5 ? 'comum' : 'epico', ilvl: 5, plus: 0, stats: {} })) })
    await p.keyboard.press('i')
    await p.click('[data-teste=vender-todos]')
    if (shots) await p.screenshot({ path: join(shots, 'vender.png') })
    ok(await p.locator('[data-teste=vender-lote]').count() === 2, 'faltou a opção de vender só os comuns')
    const gold = await world(p, w => w.res.gold)
    await p.locator('[data-teste=vender-lote]').nth(1).click()
    ok(await world(p, w => w.bag.length) === 4, 'os comuns não foram vendidos')
    await p.click('[data-teste=vender-todos]')
    await p.locator('[data-teste=vender-lote]').first().click()
    ok(await world(p, w => w.bag.length) === 0 && await world(p, w => w.res.gold) > gold, 'a mochila não foi vendida')
    // voltar ao menu também tem carregamento
    await p.keyboard.press('Escape')
    await p.keyboard.press('p')
    await p.click('[data-teste=sair]')
    await p.waitForSelector('[data-teste=carregando]')
    await p.waitForSelector('[data-teste=carregando]', { state: 'detached' })
    await p.waitForSelector('[data-teste=continuar]')
    // depois de uma atualização, a lista abre uma única vez
    await p.evaluate(() => new Promise((res, rej) => {
      const r = indexedDB.open('eternal-bastion')
      r.onsuccess = () => {
        const s = r.result.transaction('dados', 'readwrite').objectStore('dados')
        const g = s.get('ajustes')
        g.onsuccess = () => {
          const data = { ...g.result.data, news: 1 }
          let h = 0x811C9DC5
          for (const c of JSON.stringify(data)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193)
          s.put({ ...g.result, data, sum: h >>> 0 }, 'ajustes').onsuccess = () => { r.result.close(); res() }
        }
      }
      r.onerror = rej
    }))
    await p.reload()
    await menu(p)
    await light(p)
    await p.waitForSelector('[data-teste=novidade-2] >> text=Novo')
    ok(!(await p.locator('[data-teste=novidade-1] >> text=Novo').count()), 'novidade já vista marcada como nova')
    await p.waitForSelector('#abertura', { state: 'detached' })
    if (shots) await p.screenshot({ path: join(shots, 'novidades.png') })
    await p.click('[data-teste=fechar-novidades]')
    await p.waitForTimeout(400)
    await p.reload()
    await menu(p)
    await light(p)
    await p.waitForSelector('#abertura', { state: 'detached' })
    ok(!(await p.locator('[data-teste=fechar-novidades]').count()), 'as novidades abriram de novo')
    await p.click('[data-teste=menu-novidades]')
    await p.waitForSelector('[data-teste=novidade-1]')
    return t
  },
  async 'instalação e funcionamento offline'(url) {
    const t = await boot(url, { serviceWorkers: 'allow' })
    const p = t.page
    const m = await p.evaluate(() => fetch('/manifest.webmanifest').then(r => r.json()))
    ok(m.name === 'Eternal Bastion' && m.short_name === 'Bastion' && m.start_url === '/' && m.scope === '/' && m.display === 'standalone' && m.orientation === 'landscape' && m.background_color === '#120c1e' && m.theme_color === '#120c1e' && m.lang === 'pt-BR', 'manifesto incompleto')
    for (const i of m.icons) ok((await p.request.get(url + i.src)).ok(), `ícone ausente: ${i.src}`)
    const cdp = await t.ctx.newCDPSession(p)
    const bad = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.filter(e => e.errorId !== 'in-incognito')
    ok(!bad.length, `não instalável: ${JSON.stringify(bad)}`)
    const head = await p.evaluate(() => ({ apple: !!document.querySelector('link[rel=apple-touch-icon]'), cap: document.querySelector('meta[name=apple-mobile-web-app-capable]')?.content, vp: document.querySelector('meta[name=viewport]')?.content, splash: document.querySelectorAll('link[rel=apple-touch-startup-image]').length }))
    ok(head.apple && head.cap === 'yes' && head.vp.includes('viewport-fit=cover') && head.splash === 30, `cabeçalho do iOS incompleto: ${JSON.stringify(head)}`)
    // prompt nativo só quando o navegador oferece
    await p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__asked = true }; e.userChoice = Promise.resolve({ outcome: 'dismissed', platform: 'web' }); window.dispatchEvent(e) })
    await p.click('[data-teste=menu-instalar]')
    await p.click('[data-teste=instalar-nativo]')
    ok(await p.evaluate(() => window.__asked === true), 'o prompt nativo não foi chamado')
    // offline de verdade: servidor próprio, desligado depois da primeira visita
    const own = await serve(OUT, 0)
    try {
      await p.goto(`http://localhost:${own.address().port}/?debug=1`)
      await menu(p)
      await light(p)
      await p.waitForFunction(async () => { const c = await caches.open('eb-midia'); return (await c.keys()).length > 150 }, null, { timeout: 40000 })
      own.closeAllConnections()
      await new Promise(done => own.close(done))
      await p.reload()
      await menu(p)
      await light(p)
      await begin(p)
      await skip(p, 5)
      ok(await p.evaluate(() => fetch('/audio/sfx/clique.mp3').then(r => r.ok)), 'os sons não estão disponíveis offline')
    } finally { own.close() }
    // sem servidor, só a pergunta pela versão pode falhar
    t.errors = t.errors.filter(e => !/ERR_CONNECTION_REFUSED/.test(e))
    return t
  },

  async 'guia do iPhone'(url) {
    const t = await boot(url, phone('iPhone 13'))
    const p = t.page
    await p.tap('[data-teste=menu-instalar]')
    ok((await p.$$('[data-teste=guia-ios] li')).length === 5, 'o guia do iOS não tem cinco passos')
    ok(!(await p.$('[data-teste=instalar-nativo]')), 'o iOS mostrou um prompt nativo que não existe')
    return t
  },

  async 'atualização sem interromper a batalha'(_url) {
    // cópia própria do site, para trocar a versão no meio do teste
    const dir = join(tmpdir(), `eb-atualizacao-${process.pid}`)
    cpSync(OUT, dir, { recursive: true })
    const s = await serve(dir, 0)
    const url = `http://localhost:${s.address().port}`
    try {
      const t = await boot(url, { serviceWorkers: 'allow' })
      const p = t.page
      await p.evaluate(() => navigator.serviceWorker.ready)
      await p.reload()
      await menu(p)
      await light(p)
      await begin(p)
      await p.evaluate(() => { window.__same = true })
      // versão nova com um arquivo que o navegador não consegue baixar (bloqueador, proteção contra robôs)
      const page = join(dir, 'index.html')
      const f = join(dir, 'sw.js')
      const release = (v) => {
        writeFileSync(page, readFileSync(page, 'utf8').replace(/version:"[^"]+"/, `version:"${v}"`))
        writeFileSync(f, `${readFileSync(f, 'utf8')}\n// ${v}\n`)
      }
      const version = () => p.evaluate(() => window.__NUXT__.config.public.version)
      rmSync(join(dir, 'img/artes/grito.webp'))
      release('nova-1')
      await p.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); document.dispatchEvent(new Event('visibilitychange')) })
      await p.waitForTimeout(4000)
      ok(await p.evaluate(() => window.__same === true), 'a página recarregou durante a batalha')
      ok(!(await p.$('[data-teste=atualizando]')), 'o aviso de atualização apareceu na batalha')
      // no computador a aba escondida não pausa: o menu de pausa abre pelo Esc
      await p.keyboard.press('Escape')
      await p.click('[data-teste=sair]')
      // no menu a versão nova entra sozinha
      await p.waitForFunction(() => !window.__same, null, { timeout: 30000 })
      await menu(p)
      await light(p)
      ok(await version() === 'nova-1', 'o menu recarregou na versão antiga')
      ok(await p.$('[data-teste=continuar]'), 'a partida sumiu depois da atualização')
      // quem só reabre o jogo recebe a versão nova de primeira, sem recarregar outra vez
      release('nova-2')
      let loads = 0
      p.on('load', () => loads++)
      await p.reload()
      await menu(p)
      await light(p)
      ok(await version() === 'nova-2', 'reabrir o jogo não trouxe a versão nova')
      await p.waitForTimeout(3000)
      ok(loads === 1, `a página ficou recarregando (${loads})`)
      return t
    } finally {
      s.closeAllConnections?.()
      s.close()
      rmSync(dir, { recursive: true, force: true })
    }
  },

  async 'progresso, exportação e fim de partida'(url) {
    const t = await boot(url)
    const p = t.page
    await begin(p)
    await world(p, (w) => { w.wave.n = 12; w.stats.kills = 640; w.stats.bosses = 2; w.stats.time = 900; w.castle.hp = 1; w.soldiers.length = 0 })
    await world(p, (w) => { __EB.damage(w, w.castle, 1e6, { type: 'fisico', team: 1 }) })
    await skip(p, 0)
    await until(p, w => w.over, 'castelo destruído')
    await p.waitForSelector('[data-teste=legado]')
    await p.waitForTimeout(1300)
    ok(parseInt((await p.textContent('[data-teste=legado]')).replace(/\D/g, '')) > 0, 'sem pontos de legado')
    await p.click('text=Gastar legado')
    const pts = async () => parseInt((await p.textContent('[data-teste=pontos]')).replace(/\D/g, ''))
    const a = await pts()
    await p.click('[data-teste=legado-vida]')
    await p.click('[data-teste=aprender]')
    ok(await pts() === a - 4, 'a compra na árvore não descontou os pontos')
    await p.click('[aria-label=Fechar]')
    await p.click('[data-teste=menu-ajustes]')
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-teste=exportar]')])
    const f = await dl.path()
    const data = readFileSync(f, 'utf8')
    ok(JSON.parse(data).account.stats.bestWave === 12, 'a exportação não levou o recorde')
    await p.click('text=Apagar progresso')
    await p.click('text=Confirmar: apagar tudo')
    await p.waitForSelector('text=foi apagado')
    await p.setInputFiles('[data-teste=importar]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(data.replace('"points":', '"points":9')) })
    await p.waitForSelector('text=foi alterado')
    await p.setInputFiles('[data-teste=importar]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(data) })
    await p.waitForSelector('text=Progresso importado')
    await p.click('[aria-label=Fechar]')
    ok((await p.textContent('main')).includes('Recorde: wave 12'), 'o recorde não voltou')
    for (const id of ['herois', 'exercito', 'inventario', 'legado', 'conquistas', 'ranking', 'salao', 'missoes']) {
      await p.click(`[data-teste=menu-${id}]`)
      await p.waitForTimeout(350)
      if (shots) await p.screenshot({ path: join(shots, `menu-${id}.png`) })
      await p.click('[aria-label=Fechar]')
    }
    return t
  },

  async 'modos, relatório e salão'(url) {
    const t = await boot(url)
    const p = t.page
    const snap = async (n) => { if (shots) await p.screenshot({ path: join(shots, `modos-${n}.png`) }) }
    // campanha: capítulo 1 com objetivos na tela
    await p.click('[data-teste=jogar]')
    await p.click('[data-teste=aba-modo]')
    await p.click('[data-teste=modo-campanha]')
    ok(await p.isDisabled('[data-teste=capitulo-2]'), 'o capítulo 2 abriu sem vencer o primeiro')
    await p.click('[data-teste=dif-pesadelo]')
    ok((await p.textContent('[data-teste=resumo]')).includes('Pesadelo'), 'o resumo não mostra a dificuldade')
    await p.click('[data-teste=comecar]')
    await until(p, (_w, e) => e.mode === 'jogo' && !e.paused, 'capítulo iniciado')
    ok(await world(p, w => w.rules.chapter?.n === 1 && w.rules.diff.id === 'pesadelo'), 'regras erradas')
    await p.waitForSelector('[data-teste=objetivos]')
    await p.click('[data-teste=modo]')
    ok(!(await p.locator('[data-teste=objetivos]').count()), 'os objetivos não recolhem')
    await skip(p, 50, { safe: true })
    await world(p, (w) => { w.pendingLevels = 0; w.cardChoices = null; w.hero.xp = -1e6; w.pois.forEach((q) => { q.claimed = true }); w.slain.brakk = 1 })
    await p.waitForSelector('[data-teste=relatorio]', { timeout: 15000 })
    ok((await p.textContent('[data-teste=fim-titulo]')).includes('Capítulo 1 vencido'), 'título de vitória')
    await p.waitForSelector('[data-teste=desfecho]')
    await snap('vitoria')
    const [png] = await Promise.all([p.waitForEvent('download'), p.click('[data-teste=compartilhar]')])
    const img = readFileSync(await png.path())
    ok(img.readUInt32BE(16) === 1080 && img.readUInt32BE(20) === 1350, 'imagem da partida com tamanho errado')
    // repetir mantém modo, dificuldade e capítulo
    await p.click('[data-teste=denovo]')
    await until(p, (w, e, s) => e.mode === 'jogo' && !s.result.value && !e.paused && w.wave.n === 0, 'partida repetida')
    ok(await world(p, w => w.rules.chapter?.n === 1 && w.rules.diff.id === 'pesadelo' && !w.over), 'a repetição perdeu a configuração')
    await world(p, (_w, _e, s) => s.openPanel('pausa'))
    await p.click('[data-teste=sair]')
    await until(p, (_w, _e, s) => s.screen.value === 'menu', 'menu')
    // campo de testes não mexe na partida guardada nem na conta
    const account = () => p.evaluate(() => new Promise((ok_) => { const q = indexedDB.open('eternal-bastion'); q.onsuccess = () => { const d = q.result; const n = [...d.objectStoreNames]; const x = d.transaction(n); const all = {}; let k = 0; for (const s of n) { const r = x.objectStore(s).getAll(); r.onsuccess = () => { all[s] = r.result; if (++k === n.length) { d.close(); ok_(JSON.stringify(all)) } } } } }))
    await p.waitForSelector('[data-teste=continuar]')
    const before = await account()
    await p.click('[data-teste=jogar]')
    await p.click('[data-teste=aba-modo]')
    await p.click('[data-teste=modo-sandbox]')
    await p.click('[data-teste=comecar]')
    await until(p, (_w, e) => e.mode === 'jogo' && !e.paused, 'campo de testes')
    await p.click('[data-teste=testes]')
    await p.click('[data-teste=teste-chefe]')
    await until(p, w => w.enemies.some(x => x.boss && x.alive), 'chefe chamado')
    ok(await world(p, w => w.res.gold > 9e5 && w.godMode), 'recursos infinitos ou proteção desligados')
    await snap('testes')
    // herói no nível 150: a barra do chefe mostra a faixa e as fases; abaixo do 100, não
    ok(await p.locator('[data-teste=pos100]').count() === 0, 'faixa pós-100 num chefe comum')
    await world(p, (w) => { w.enemies.length = 0; w.hero.level = 150 })
    await p.click('[data-teste=teste-chefe]')
    await until(p, w => w.enemies.some(x => x.boss?.late.band === 2), 'chefe pós-100')
    await p.waitForSelector('[data-teste=pos100]')
    ok(/Exaltado.*fase 1 de/.test((await p.textContent('[data-teste=pos100]')).replace(/\s+/g, ' ')), 'faixa errada na barra')
    await snap('chefe-pos-100')
    await p.waitForTimeout(600)
    await world(p, (_w, _e, s) => { void s.leave() })
    await until(p, (_w, _e, s) => s.screen.value === 'menu', 'menu')
    ok(await account() === before, 'o campo de testes mudou o que estava salvo')
    await p.waitForSelector('[data-teste=continuar]')
    // salão e missões
    await p.click('[data-teste=menu-salao]')
    for (const id of ['recordes', 'memorial', 'bestiario', 'colecoes', 'brasoes']) { await p.click(`[data-teste=salao-${id}]`); await p.waitForTimeout(120) }
    await p.click('[data-teste=brasao-vale]')
    ok(await p.getAttribute('[data-teste=brasao-vale]', 'aria-pressed') === 'true', 'o brasão não foi escolhido')
    await p.click('[aria-label=Fechar]')
    await p.click('[data-teste=menu-missoes]')
    ok(await p.locator('[data-teste^=missao-]').count() >= 6, 'missões faltando')
    await p.click('[data-teste=ir-desafio]')
    await p.click('[data-teste=aba-modo]')
    await p.waitForSelector('[data-teste=desafio]')
    await snap('desafio')
    return t
  },

  async 'jornada da partida'(url) {
    const t = await boot(url)
    const p = t.page
    const snap = async n => { if (shots) await p.screenshot({ path: join(shots, `jornada-${n}.png`) }) }
    await begin(p, 'guerreiro', true)
    // começo: quatro vantagens, a tecla escolhe e não vira ordem às tropas
    await p.waitForSelector('[data-teste=escolha-suprimentos]')
    const order = await world(p, w => w.command)
    await p.keyboard.press('Alt+Digit2')
    await until(p, w => w.era.boons.some(b => b.id === 'foco') && !w.journey.ask, 'vantagem inicial')
    ok(await world(p, w => w.command) === order, 'Alt e número mudou a ordem das tropas')
    await p.waitForSelector('[data-teste=cartao-evento]', { state: 'detached' })
    // encruzilhada, banca e compra pelo mouse
    const put = a => world(p, (w, e, _s, a) => { w.eventT = 1e9; w.wave.timer = 60; w.journey.ask = a; e.hooks.hud() }, a)
    await world(p, (w) => { w.res.gold = 400 })
    await put({ k: 'destino', w: 0, from: 'x', opts: ['elite', 'mercador', 'desafio:sede', 'seguir'] })
    await p.waitForSelector('[data-teste=escolha-seguir]')
    ok(/25%/.test(await p.textContent('[data-teste="escolha-desafio:sede"]')), 'o desafio não mostra a penalidade')
    await snap('destino')
    await p.click('[data-teste=escolha-mercador]')
    await p.waitForSelector('[data-teste=escolha-sair]')
    await put({ k: 'banca', w: 0, from: 'Mercador itinerante', opts: ['r:moeda', 'r:olho', 'cura', 'sair'], sold: [] })
    await p.click('[data-teste="escolha-r:moeda"]')
    await until(p, w => w.journey.relics.some(r => r.id === 'moeda') && w.res.gold < 400, 'compra da relíquia')
    ok(await p.isDisabled('[data-teste="escolha-r:moeda"]') && await p.isDisabled('[data-teste=escolha-cura]'), 'compra repetida ou inútil ainda clicável')
    await p.click('[data-teste=escolha-sair]')
    // carga cheia: troca com volta
    await world(p, (w) => { for (const id of ['casca', 'elmo', 'livro']) w.journey.relics.push({ id, from: 'Brakk', w: 1, n: 0 }); w.recalc() })
    await put({ k: 'butim', w: 0, from: 'Brakk', opts: ['r:olho', 'passar'] })
    await p.click('[data-teste="escolha-r:olho"]')
    await p.click('[data-teste=escolha-voltar]')
    await p.click('[data-teste="escolha-r:olho"]')
    await p.click('[data-teste="escolha-largar:livro"]')
    await until(p, w => w.journey.relics.length === 4 && w.journey.relics.some(r => r.id === 'olho') && !w.journey.relics.some(r => r.id === 'livro'), 'troca de relíquia')
    // pausa: origem, largar com confirmação e dispensar o objetivo
    await world(p, (w, e) => { w.journey.goal = { id: 'pares', base: 0, until: 99 }; e.hooks.hud() })
    await p.keyboard.press('Escape')
    await p.waitForSelector('[data-teste=jornada]')
    ok(/Brakk/.test(await p.textContent('[data-teste=jornada]')), 'a origem não aparece')
    await snap('pausa')
    await p.click('[data-teste=dispensar-objetivo]')
    const drop = p.locator('[data-teste=reliquia]').first().locator('button')
    await drop.click()
    ok(await world(p, w => w.journey.relics.length) === 4, 'largou sem confirmar')
    await drop.click()
    ok(await world(p, w => w.journey.relics.length === 3 && !w.journey.goal), 'não largou ou não dispensou')
    await p.click('[data-teste=retomar]')
    // sair e continuar: a mesa volta igual
    await put({ k: 'butim', w: 0, from: 'Brakk', opts: ['r:angular', 'apoio:defesa', 'passar'] })
    const was = await world(p, w => JSON.stringify(w.journey.relics))
    await p.keyboard.press('Escape')
    await p.click('[data-teste=sair]')
    await p.click('[data-teste=continuar]')
    await p.waitForSelector('[data-teste="escolha-r:angular"]', { timeout: 30000 })
    ok(await world(p, w => JSON.stringify(w.journey.relics)) === was, 'as relíquias mudaram ao continuar')
    return t
  },

  async 'placar online com o servidor local'(url) {
    const cloud = await localCloud()
    const log = []
    const t = await boot(url)
    const p = t.page
    await wire(p, cloud, log)
    await p.click('[data-teste=menu-ranking]')
    ok(!(await p.locator('[data-teste=placar-online]').count()), 'o placar online apareceu sem ser ligado')
    // a mesma página com a chave ligada, como ficará depois de o servidor ser atualizado
    await p.route(`${url}/?debug=1`, async (r) => { const a = await r.fetch(); const html = await a.text(); ok(/ranking:false/.test(html), 'a chave não está no HTML'); await r.fulfill({ response: a, body: html.replace('ranking:false', 'ranking:true') }) })
    await p.goto(`${url}/?debug=1`)
    await menu(p)
    await light(p)
    await p.click('[data-teste=menu-conta]')
    await p.click('[data-teste=modo-criar]')
    await p.fill('[data-teste=campo-apelido]', 'Sentinela')
    await p.fill('[data-teste=campo-senha]', 'muralha-forte')
    await p.click('[data-teste=enviar-conta]')
    await p.click('[data-teste=guardei]')
    await p.waitForFunction(() => document.querySelector('[data-teste=situacao]')?.textContent.includes('Tudo salvo'), null, { timeout: 15000 })
    await p.evaluate(() => { __EB.store.page.value = 'ranking' })
    await p.click('[data-teste=placar-online]')
    ok(!(await p.isChecked('[data-teste=aparecer]')), 'o envio começou ligado')
    await p.check('[data-teste=aparecer]')
    await p.click('[aria-label=Fechar]')
    await begin(p)
    for (let i = 0; i < 60 && !(await cloud.pg.query('select id from eternal_bastion.tickets')).rows.length; i++) await p.waitForTimeout(100)
    await cloud.pg.query(`update eternal_bastion.tickets set started_at = now() - interval '20 minutes'`)
    // duas waves simuladas de verdade
    await world(p, (w) => { for (let i = 0; i < 30 * 200 && w.wave.n < 3; i++) { w.hero.hp = w.hero.maxHp; w.castle.hp = w.castle.maxHp; w.pendingLevels = 0; w.cardChoices = null; if (i % 30 === 0) for (const x of w.enemies) if (!x.camp) __EB.damage(w, x, 9e9, { type: 'fisico' }); w.step(1 / 30); w.events.length = 0 } })
    await world(p, (w, e, s) => { w.pendingLevels = 0; w.cardChoices = null; s.openPanel('pausa') })
    await p.click('text=Encerrar partida')
    await p.click('text=Confirmar: encerrar agora')
    await p.waitForSelector('[data-teste=relatorio]')
    let rows = []
    for (let i = 0; i < 60 && !rows.length; i++) { await p.waitForTimeout(100); rows = (await cloud.pg.query('select * from eternal_bastion.scores')).rows }
    ok(rows[0]?.verified && rows[0].wave === 3, `resultado no servidor: ${JSON.stringify(rows)}`)
    await p.click('text=Menu principal')
    await until(p, (_w, _e, s) => s.screen.value === 'menu', 'menu')
    await p.click('[data-teste=menu-ranking]')
    await p.click('[data-teste=placar-online]')
    await p.waitForSelector('[data-teste=placar-lista] li')
    ok((await p.textContent('[data-teste=placar-lista]')).includes('Sentinela'), 'o apelido não está no placar')
    if (shots) await p.screenshot({ path: join(shots, 'placar.png') })
    await p.uncheck('[data-teste=aparecer]')
    await p.waitForSelector('[data-teste=placar-lista] li', { state: 'detached' })
    ok(!(await cloud.pg.query('select id from eternal_bastion.scores')).rows.length, 'desligar não apagou os resultados')
    return t
  },

  async 'waves aceleradas e perda de contexto'(url) {
    const t = await boot(url)
    const p = t.page
    await begin(p)
    // campanha acelerada até a wave 12, desenhando um quadro real entre os trechos
    await world(p, (w) => { Object.assign(w.res, { gold: 2e5, wood: 2e5, stone: 2e5, crystals: 900 }) ; w.hero.level = 25; w.specWait = 99; w.recalc() })
    for (let i = 0; i < 24; i++) {
      await world(p, (w, e) => {
        for (let k = 0; k < 900 && w.wave.n < 12; k++) {
          w.input.autoAttack = true
          w.hero.hp = w.hero.maxHp
          w.castle.hp = w.castle.maxHp
          for (const x of w.enemies) if (!x.camp && k % 30 === 0) __EB.damage(w, x, x.boss ? x.maxHp / 4 : x.maxHp * 9, { type: 'fisico', team: 0 })
          if (w.wave.phase === 'prep') w.wave.timer = 0
          w.pendingLevels = w.spoils.length = 0
          w.step(1 / 30)
          if (k < 890) w.events.length = 0
        }
        e.hooks.hud()
      })
      await p.waitForTimeout(120)
      if (await world(p, w => w.wave.n >= 12)) break
    }
    ok(await world(p, w => w.wave.n >= 12), `parou na wave ${await world(p, w => w.wave.n)}`)
    ok(await world(p, w => [w.hero.x, w.hero.z, w.hero.hp, ...w.enemies.flatMap(e => [e.x, e.z, e.hp])].every(Number.isFinite)), 'números inválidos na simulação')
    await world(p, (_w, e) => e.applySettings({ ...e.settings, look: 'pixel' }))
    const cheia = {}
    // recriar a cena com a resolução já reduzida ou ampliada: a imagem pequena cobre a tela inteira, nem falta nem sobra
    for (const [q, scale] of [['baixa', 1], ['baixa', 0.875], ['baixa', 0.6], ['media', 1], ['media', 0.75], ['baixa', 1]]) {
      const m = await world(p, (_w, e, _s, [q, scale]) => {
        e.scale = scale
        e.resize()
        e.setQuality(q)
        const c = e.renderer.domElement
        e.scale = scale
        e.resize()
        const n = e.scene.pixel.mat.uniforms.uBlock.value
        return { linhas: e.scene.composer.readBuffer.height, sobraX: e.scene.composer.readBuffer.width - c.width / n, sobraY: e.scene.composer.readBuffer.height - c.height / n }
      }, [q, scale])
      cheia[q] ??= m.linhas
      ok(m.linhas <= 385 && m.linhas >= 230 && (scale === 1 || m.linhas <= cheia[q]), `reduzir a resolução pesou mais: ${JSON.stringify(m)}`)
      ok(m.sobraX >= 1 && m.sobraX <= 3.5 && m.sobraY >= 1 && m.sobraY <= 3.5, `cena fora da tela em ${q} a ${scale}: ${JSON.stringify(m)}`)
    }
    // o navegador derruba o WebGL: a partida pausa, salva e volta
    await p.evaluate(() => { const g = document.querySelector('canvas').getContext('webgl2'); window.__x = g.getExtension('WEBGL_lose_context'); window.__x.loseContext() })
    await p.waitForSelector('text=interrompeu os gráficos')
    await p.waitForTimeout(400)
    await p.evaluate(() => window.__x.restoreContext())
    await p.waitForFunction(() => !document.body.textContent.includes('interrompeu os gráficos'))
    // conta quadros de verdade: `diag.calls` é uma amostra e pode cair sempre nos quadros que o teste não desenha
    const before = await world(p, (_w, e) => e.renderer.info.render.frame)
    await until(p, (_w, e, _s, n) => e.renderer.info.render.frame > n + 30 && !e.paused, 'a cena voltar a ser desenhada', 12000, before)
    if (shots) await p.screenshot({ path: join(shots, 'contexto.png') })
    t.errors = t.errors.filter(e => !/context (lost|restored)/i.test(e))
    return t
  },
}

const only = process.argv[2]
const names = Object.keys(scenarios).filter(n => !only || n.includes(only))
const server = await serve(OUT, 0)
const url = `http://localhost:${server.address().port}`
const queue = [...names]
let fails = 0
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 3) }, async () => {
  for (let n = queue.shift(); n; n = queue.shift()) {
    const t0 = Date.now()
    const mine = []
    try {
      const t = await open.run(mine, () => scenarios[n](url))
      const e = t.errors
      await t.browser.close()
      ok(!e.length, `erros no console:\n  ${[...new Set(e)].join('\n  ')}`)
      console.log(`ok    ${n} (${((Date.now() - t0) / 1000).toFixed(1)} s)`)
    } catch (e) {
      fails++
      console.log(`FALHA ${n}: ${e.message.split('\n').slice(0, 12).join('\n')}`)
    } finally {
      await Promise.all(mine.map(b => b.close().catch(() => {})))
    }
  }
}))
console.log(fails ? `${fails} de ${names.length} cenários falharam` : `${names.length} cenários passaram`)
process.exit(fails ? 1 : 0)
