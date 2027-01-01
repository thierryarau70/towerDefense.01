import { BRANCHES, LEGACY, type LegacyBranch, type LegacyNode } from '~/game/data/legacy'

export interface TreeNode { n: LegacyNode; x: number; y: number; color: string }
/** distância do primeiro anel ao centro e entre um anel e o seguinte, em pixels do desenho */
export const FIRST = 292
const STEP = 128
const GAP = 98

/** Posição de cada melhoria: um galho por setor do círculo, um anel por nível de profundidade. */
export function layout() {
  const nodes: TreeNode[] = []
  const arc = (Math.PI * 2) / BRANCHES.length
  const mid = (i: number) => i * arc - Math.PI / 2
  BRANCHES.forEach((b, i) => {
    const list = LEGACY.filter(n => n.branch === b.id)
    for (const row of new Set(list.map(n => n.row))) {
      const l = list.filter(n => n.row === row)
      const r = FIRST + row * STEP
      // afastados o bastante para o nome caber, sem invadir o galho vizinho
      const a = Math.min((arc * 0.94) / l.length, (GAP * 1.35) / r)
      l.forEach((n, k) => { const t = mid(i) + (k - (l.length - 1) / 2) * a; nodes.push({ n, x: Math.cos(t) * r, y: Math.sin(t) * r, color: b.color }) })
    }
  })
  const at = Object.fromEntries(nodes.map(q => [q.n.id, q])) as Record<string, TreeNode>
  const links = nodes.filter(q => q.n.needs).map(q => ({ a: at[q.n.needs!]!, b: q, near: at[q.n.needs!]!.n.branch === q.n.branch }))
  const deep = Object.fromEntries(BRANCHES.map(b => [b.id, Math.max(...LEGACY.filter(n => n.branch === b.id).map(n => n.row))])) as Record<LegacyBranch, number>
  const titles = BRANCHES.map((b, i) => ({ b, x: Math.cos(mid(i)) * 178, y: Math.sin(mid(i)) * 178, mid: FIRST + deep[b.id] * STEP * 0.5, dx: Math.cos(mid(i)), dy: Math.sin(mid(i)), a0: mid(i) - arc / 2, a1: mid(i) + arc / 2 }))
  return { nodes, at, links, titles, size: FIRST + Math.max(...Object.values(deep)) * STEP + 190 }
}
