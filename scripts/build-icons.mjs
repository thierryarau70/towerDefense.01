/** Extrai do pacote game-icons (CC BY 3.0) somente os ícones citados no código e gera app/utils/icons.ts. */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
const root = new URL('..', import.meta.url).pathname
const set = JSON.parse(readFileSync(join(root, 'node_modules/@iconify-json/game-icons/icons.json'), 'utf8')).icons
const used = new Set()
const missing = new Set()
const walk = (d) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name)
    if (e.isDirectory()) walk(p)
    else if (/\.(ts|vue)$/.test(e.name) && e.name !== 'icons.ts') {
      const t = readFileSync(p, 'utf8')
      for (const m of t.matchAll(/['"`]([a-z][a-z0-9-]+)['"`]/g)) if (set[m[1]]) used.add(m[1])
      for (const m of t.matchAll(/\b(?:icon|name)(?::\s*|=)['"]([a-z][a-z0-9]*-[a-z0-9-]+|[a-z]{3,})['"]/g)) if (!set[m[1]] && m[0].startsWith('icon')) missing.add(`${m[1]} (${e.name})`)
    }
  }
}
walk(join(root, 'app'))
const body = [...used].sort().map(n => `  '${n}': ${JSON.stringify(set[n].body.replace(/ fill="currentColor"/g, ''))},`)
mkdirSync(join(root, 'app/utils'), { recursive: true })
writeFileSync(join(root, 'app/utils/icons.ts'), `// Gerado por scripts/build-icons.mjs. Ícones de https://game-icons.net (CC BY 3.0).\nexport const ICONS: Record<string, string> = {\n${body.join('\n')}\n}\n`)
console.log(`${used.size} ícones`, missing.size ? `AUSENTES: ${[...missing].join(', ')}` : '')
