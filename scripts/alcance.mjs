// Até que wave o jogador automático chega, por semente.
// node scripts/alcance.mjs guerreiro,mago 1,2,3 20 [rótulo] [mapa]
import { createServer } from 'vite'
const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const { Bot, makeWorld } = await s.ssrLoadModule('/tests/helpers/bot.ts')
const [cls, seeds, max] = [process.argv[2].split(','), process.argv[3].split(',').map(Number), +process.argv[4]]
for (const c of cls) { const r = []; for (const seed of seeds) { const w = makeWorld({ cls: c, seed, ...(process.argv[6] && { map: process.argv[6] }) }); new Bot(w).run(max, 9000); r.push(w.wave.n + (w.over ? '' : '+')) } console.log(process.argv[5] ?? '', c, r.join(' ')) }
await s.close()
