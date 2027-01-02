/**
 * Falas gravadas pelo HeyGen. O serviço fala um personagem por vez; aqui a gravação é cortada em falas.
 *   node scripts/falas-heygen.mjs texto [personagem]   mostra o que pedir ao HeyGen (voz, tom, ritmo, texto)
 *   HEYGEN_API_KEY=... node scripts/falas-heygen.mjs gerar [personagem]   grava pela API o que falta (gasta crédito)
 *   node scripts/falas-heygen.mjs cortar [personagem]  corta scripts/falas/<personagem>_<parte>.mp3 em public/audio/fala
 * Só corta quem tem todas as partes: metade de um personagem com cada voz soaria como duas pessoas.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const at = f => new URL(f, import.meta.url).pathname
const cast = JSON.parse(readFileSync(at('./falas/elenco.json'), 'utf8'))
const falas = JSON.parse(readFileSync(at('../app/game/data/falas.json'), 'utf8'))
const [cmd = 'texto', only] = process.argv.slice(2)
const ROOM = 'aecho=0.9:0.5:38|71:0.16|0.1'
const HALL = 'aecho=0.85:0.6:90|170|260:0.3|0.2|0.12'
const FX = {
  sala: ROOM, salao: HALL, osso: `chorus=0.6:0.8:28|41:0.5|0.4:0.6|0.9:1.5|2,${ROOM}`, elmo: `aecho=0.9:0.7:9|17:0.35|0.25,${ROOM}`,
  dragao: `chorus=0.6:0.8:45|60:0.5|0.4:0.3|0.4:2|2.5,${HALL}`, coroa: `chorus=0.6:0.8:35:0.5:0.25:2,${HALL}`,
}
const SR = 44100

/** Acha os `n - 1` silêncios que melhor dividem a gravação, comparando o tempo de cada trecho com o tamanho do texto. */
function split(x, lines) {
  const hop = SR / 100
  const on = []
  for (let i = 0; i + hop <= x.length; i += hop) { let s = 0; for (let j = 0; j < hop; j++) s += x[i + j] ** 2; on.push(Math.sqrt(s / hop) > 0.012) }
  const runs = []
  on.forEach((v, i) => { if (!v) return; const r = runs.at(-1); if (r && i - r[1] < 12) r[1] = i; else runs.push([i, i]) })
  const talk = runs.reduce((a, r) => a + r[1] - r[0] + 1, 0)
  const size = lines.map(l => l.replace(/[^\p{L}]/gu, '').length)
  const per = talk / size.reduce((a, b) => a + b, 0)
  // best[i][k]: menor custo para as primeiras i falas usarem os primeiros k trechos
  const best = Array.from({ length: lines.length + 1 }, () => Array(runs.length + 1).fill(null))
  best[0][0] = { c: 0 }
  for (let i = 1; i <= lines.length; i++) for (let k = i; k <= runs.length; k++) for (let p = i - 1; p < k; p++) {
    const q = best[i - 1][p]
    if (!q) continue
    let said = 0
    for (let r = p; r < k; r++) said += runs[r][1] - runs[r][0] + 1
    const gap = p ? runs[p][0] - runs[p - 1][1] : 60
    const c = q.c + Math.log(said / (per * size[i - 1])) ** 2 - Math.min(gap, 60) / 60
    if (!best[i][k] || c < best[i][k].c) best[i][k] = { c, p }
  }
  const cuts = []
  for (let i = lines.length, k = runs.length; i > 0; i--) { const p = best[i][k].p; cuts.unshift([runs[p][0] / 100, runs[k - 1][1] / 100 + 0.01]); k = p }
  return cuts
}

for (const [who, c] of Object.entries(cast)) {
  if (only && who !== only) continue
  const lines = Object.entries(falas).filter(f => f[1].who === who).flatMap(([id, q]) => q.lines.map((text, i) => ({ name: `${id}_${i + 1}`, text })))
  if (lines.length !== c.tags.length) throw new Error(`${who}: ${lines.length} falas e ${c.tags.length} emoções`)
  const step = c.part ?? lines.length
  const parts = []
  for (let i = 0; i < lines.length; i += step) parts.push(lines.slice(i, i + step))
  const file = i => at(`./falas/${who}_${i + 1}.mp3`)
  if (cmd !== 'cortar') {
    for (const [i, p] of parts.entries()) {
      if (existsSync(file(i))) continue
      const text = p.map(l => { const t = c.tags[lines.indexOf(l)]; return `${t ? `[${t}] ` : ''}${l.text}` }).join('\n[pause] [pause] [pause]\n')
      if (cmd === 'texto') { console.log(`\n# ${who}_${i + 1}: voz ${c.name} ${c.voice}, tom ${c.pitch ?? 0}, melodia ${c.variance ?? 1}, ritmo ${c.speed ?? 1}\n${text}`); continue }
      // uma tentativa só: repetir depois de erro pode cobrar duas vezes
      const r = await fetch('https://api.heygen.com/v3/models/audio/tts', {
        method: 'POST', headers: { 'X-Api-Key': process.env.HEYGEN_API_KEY ?? '', 'Content-Type': 'application/json' },
        body: JSON.stringify({ voice_id: c.voice, text, language: 'pt', pitch_shift: c.pitch ?? 0, pitch_variance: c.variance ?? 1, speed: c.speed ?? 1, output_format: { encoding: 'mp3', sample_rate_hertz: SR, bitrate_bps: 192000 } }),
      })
      const q = await r.json()
      if (!r.ok) throw new Error(`${who}_${i + 1}: ${r.status} ${JSON.stringify(q.error ?? q)}`)
      console.log(`${who}_${i + 1}: ${q.data.duration.toFixed(1)} s`)
      const a = await fetch(q.data.audio_url)
      if (!a.ok) throw new Error(`${who}_${i + 1}: gravada, mas o arquivo não baixou (${a.status}): ${q.data.audio_url}`)
      writeFileSync(file(i), Buffer.from(await a.arrayBuffer()))
    }
    continue
  }
  const missing = parts.filter((_, i) => !existsSync(file(i))).length
  if (missing) { console.log(`${who}: faltam ${missing} de ${parts.length} partes, fica a voz anterior`); continue }
  parts.forEach((p, i) => {
    const b = execFileSync('ffmpeg', ['-v', 'error', '-i', file(i), '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 })
    split(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), p.map(l => l.text)).forEach(([a, z], k) => {
      const from = Math.max(0, a - 0.02)
      const af = [`atrim=${from}:${z + 0.06}`, 'asetpts=PTS-STARTPTS', 'afade=t=in:d=0.01', 'highpass=f=70', 'acompressor=threshold=-20dB:ratio=3:attack=5:release=90', 'apad=pad_dur=0.35', FX[c.fx ?? 'sala'], 'loudnorm=I=-17:TP=-1.5:LRA=7']
      let src = file(i)
      if (c.grave) {
        // melodia da fala refeita antes do eco: python3 com praat-parselmouth
        src = join(mkdtempSync(join(tmpdir(), 'fala-')), 'f.wav')
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file(i), '-af', af.shift() + ',' + af.shift(), '-ac', '1', '-ar', String(SR), src])
        execFileSync(process.env.PYTHON ?? 'python3', ['-I', at('./falas/gravidade.py'), src])
      }
      const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-af', af.join(','), '-ac', '1', '-ar', String(SR), '-c:a', 'libmp3lame', '-b:a', '56k', at(`../public/audio/fala/${p[k].name}.mp3`)])
      if (r.status) throw new Error(String(r.stderr))
      console.log(`${p[k].name.padEnd(20)} ${a.toFixed(2)} a ${z.toFixed(2)} s  ${(p[k].text.replace(/[^\p{L}]/gu, '').length / (z - a)).toFixed(0)} letras/s  ${p[k].text}`)
    })
  })
}
