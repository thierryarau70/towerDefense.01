import type { RunResult } from '~/game/core/records'
import { crestOf } from '~/game/data/crests'
import { HEROES } from '~/game/data/heroes'
import { MAPS } from '~/game/data/maps'
import { CHAPTERS, dayLabel, DIFFS, MODES } from '~/game/data/modes'
import type { Account } from '~/game/core/SaveManager'
import { causeText } from '~/game/systems/ModeSystem'
import { ICONS } from './icons'

const W = 1080
const H = 1350
const load = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src })

/** Cartaz da partida em PNG. Só números do jogo: nenhum dado da conta entra na imagem. */
export async function poster(r: RunResult, account: Account): Promise<Blob | null> {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')
  if (!x) return null
  await Promise.all([document.fonts.load('400 90px "Jersey 20"'), document.fonts.load('700 40px "Alegreya Sans"')]).catch(() => {})
  const [art, wood, cap] = await Promise.all([load(`/img/retratos/heroi-${r.cls}-${r.wave >= 40 ? 4 : 2}.webp`), load('/img/texturas/madeira.webp'), r.sum.captain ? load(`/img/retratos/${r.sum.captain.def}.webp`) : null])
  const crest = crestOf(account)
  const won = r.sum.won
  x.fillStyle = '#171a20'
  x.fillRect(0, 0, W, H)
  if (wood) { x.globalAlpha = 0.5; x.fillStyle = x.createPattern(wood, 'repeat')!; x.fillRect(0, 0, W, H); x.globalAlpha = 1 }
  const g = x.createRadialGradient(W / 2, 430, 40, W / 2, 430, 780)
  g.addColorStop(0, `${HEROES[r.cls].color}cc`)
  g.addColorStop(0.55, '#171a2099')
  g.addColorStop(1, '#0b0c10f2')
  x.fillStyle = g
  x.fillRect(0, 0, W, H)
  x.strokeStyle = '#c9a45c'
  x.lineWidth = 8
  x.strokeRect(28, 28, W - 56, H - 56)
  x.lineWidth = 2
  x.strokeRect(44, 44, W - 88, H - 88)

  const text = (s: string, px: number, py: number, size: number, color: string, o: { font?: string; align?: CanvasTextAlign; max?: number } = {}) => {
    x.textAlign = o.align ?? 'center'
    x.fillStyle = color
    const f = o.font ?? '700 @px "Alegreya Sans"'
    x.font = f.replace('@', String(size))
    // encolhe em vez de vazar
    while (o.max && x.measureText(s).width > o.max && size > 18) { size -= 2; x.font = f.replace('@', String(size)) }
    x.fillText(s, px, py)
  }
  const T = '400 @px "Jersey 20"'
  text('ETERNAL BASTION', W / 2, 118, 52, '#c9a45c', { font: T })
  if (art) { const k = Math.min(620 / art.width, 520 / art.height); x.drawImage(art, W / 2 - art.width * k / 2, 150 + 520 - art.height * k, art.width * k, art.height * k) }
  x.save()
  x.translate(92, 88)
  x.scale(0.19, 0.19)
  x.fillStyle = crest.color
  for (const [, d] of ICONS[crest.icon]!.matchAll(/ d="([^"]+)"/g)) x.fill(new Path2D(d))
  x.restore()
  const mode = r.chapter ? `Capítulo ${r.chapter}: ${CHAPTERS[r.chapter - 1]!.name}` : r.day !== undefined ? `${MODES[r.mode].name}, ${dayLabel(r.day)}` : MODES[r.mode].name
  text(won ? 'VITÓRIA' : `WAVE ${r.wave}`, W / 2, 770, 118, won ? '#ffe9a8' : '#f3e7c9', { font: T, max: 900 })
  text(`${HEROES[r.cls].name} nível ${r.level}, ${MAPS[r.map]?.name ?? ''}`, W / 2, 826, 42, '#f3e7c9', { max: 920 })
  text(`${mode}, ${DIFFS[r.diff].name}`, W / 2, 876, 36, '#cdb98c', { max: 920 })
  text(won ? `${causeText[r.sum.cause]}, na wave ${r.wave}` : causeText[r.sum.cause], W / 2, 922, 32, '#cdb98c', { max: 920 })

  const tiles: [string, string][] = [[fmt(r.kills), 'eliminações'], [String(r.bosses), r.bosses === 1 ? 'chefe' : 'chefes'], [fmt(r.sum.dmg), 'de dano'], [clock(r.time), 'de batalha']]
  tiles.forEach(([v, l], i) => { const px = 180 + i * 240; text(v, px, 1010, 54, '#ffffff', { max: 220 }); text(l, px, 1046, 30, '#cdb98c') })
  const rows = r.sum.dealt.filter(d => d.v > 0).sort((a, b) => b.v - a.v).slice(0, 4)
  rows.forEach((d, i) => {
    const y = 1098 + i * 40
    text(d.name, 92, y + 22, 30, '#f3e7c9', { align: 'left', max: 240 })
    x.fillStyle = '#c98500'
    x.beginPath()
    x.roundRect(345, y, Math.max(3, 280 * d.pct / rows[0]!.pct), 24, [0, 4, 4, 0])
    x.fill()
    text(`${Math.round(d.pct * 100)}%`, 355 + 280 * d.pct / rows[0]!.pct, y + 22, 30, '#ffffff', { align: 'left' })
  })
  if (r.sum.captain) {
    if (cap) x.drawImage(cap, 750, 1085, 96, 96)
    text('Capitão', 858, 1118, 28, '#cdb98c', { align: 'left' })
    text(r.sum.captain.name, 858, 1152, 34, '#f3e7c9', { align: 'left', max: 150 })
    text(`${r.sum.captain.kills} abates, ${r.sum.captain.waves} waves`, 750, 1216, 28, '#cdb98c', { align: 'left', max: 258 })
  }
  text('towerdefense01.vercel.app', W / 2, 1282, 28, '#c9a45c')
  return new Promise(ok => c.toBlob(ok, 'image/png'))
}

/** Abre a folha de compartilhar do aparelho; sem ela, baixa o arquivo. */
export async function sharePoster(b: Blob, name: string): Promise<'enviado' | 'baixado' | 'desistiu'> {
  const f = new File([b], name, { type: 'image/png' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return 'enviado' } catch (e) { if ((e as Error).name === 'AbortError') return 'desistiu' }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(b)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  return 'baixado'
}
