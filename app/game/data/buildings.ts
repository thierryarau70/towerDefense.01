import type { MatId } from './materials'
import type { BuildingId, Cost, ProjectileKind } from './types'

export interface BuildingDef {
  id: BuildingId
  name: string
  cat: 'defesa' | 'barreira' | 'militar' | 'economia'
  desc: string
  icon: string
  cost: Cost
  hp: number
  armor: number
  /** tamanho em células (largura x profundidade) */
  w: number
  d: number
  height: number
  maxLevel: number
  buildTime: number
  castle: number
  /** limite de unidades construídas (0 = ilimitado) */
  limit: number
  attack?: {
    range: number; dmg: number; interval: number; projectile: ProjectileKind; splash?: number
    effect?: 'fogo' | 'gelo' | 'raio' | 'veneno' | 'arcano'; siege?: number
  }
  walkable?: boolean
  gate?: boolean
  legacy?: string
  /** material raro cobrado uma vez; volta se a obra for vendida, cancelada ou destruída */
  mat?: MatId
}
const b = (d: BuildingDef) => d

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  castelo: b({ id: 'castelo', name: 'Castelo', cat: 'militar', desc: 'O coração do reino. Se cair, tudo acaba.', icon: 'castle', cost: {}, hp: 2200, armor: 10, w: 6, d: 6, height: 9, maxLevel: 99, buildTime: 0, castle: 1, limit: 1, attack: { range: 17, dmg: 18, interval: 1.1, projectile: 'flecha' } }),
  torre_arqueiros: b({ id: 'torre_arqueiros', name: 'Torre de Arqueiros', cat: 'defesa', desc: 'Rápida e confiável. Atinge alvos voadores.', icon: 'watchtower', cost: { gold: 90, wood: 50 }, hp: 320, armor: 6, w: 2, d: 2, height: 6.5, maxLevel: 10, buildTime: 3, castle: 1, limit: 0, attack: { range: 18, dmg: 14, interval: 0.75, projectile: 'flecha' } }),
  torre_canhao: b({ id: 'torre_canhao', name: 'Torre de Canhão', cat: 'defesa', desc: 'Lenta, mas explode grupos inteiros.', icon: 'cannon', cost: { gold: 170, wood: 40, stone: 60 }, hp: 420, armor: 12, w: 2, d: 2, height: 5, maxLevel: 10, buildTime: 4, castle: 2, limit: 0, attack: { range: 19, dmg: 46, interval: 2.3, projectile: 'bala', splash: 3.4 } }),
  torre_fogo: b({ id: 'torre_fogo', name: 'Torre de Fogo', cat: 'defesa', desc: 'Curto alcance. Incendeia tudo ao redor.', icon: 'flame-tunnel', cost: { gold: 150, wood: 60, stone: 30 }, hp: 360, armor: 8, w: 2, d: 2, height: 5.5, maxLevel: 10, buildTime: 4, castle: 2, limit: 0, attack: { range: 11, dmg: 9, interval: 0.4, projectile: 'fogo', splash: 1.8, effect: 'fogo' } }),
  torre_gelo: b({ id: 'torre_gelo', name: 'Torre de Gelo', cat: 'defesa', desc: 'Reduz a velocidade dos inimigos atingidos.', icon: 'frozen-ring', cost: { gold: 140, stone: 50 }, hp: 340, armor: 8, w: 2, d: 2, height: 6, maxLevel: 10, buildTime: 4, castle: 2, limit: 0, attack: { range: 15, dmg: 11, interval: 1.1, projectile: 'gelo', splash: 2.6, effect: 'gelo' } }),
  torre_eletrica: b({ id: 'torre_eletrica', name: 'Torre Elétrica', cat: 'defesa', desc: 'Raios que saltam entre até cinco alvos.', icon: 'lightning-arc', cost: { gold: 230, stone: 90, crystals: 1 }, hp: 380, armor: 10, w: 2, d: 2, height: 6.5, maxLevel: 10, buildTime: 5, castle: 3, limit: 0, attack: { range: 15, dmg: 26, interval: 1.5, projectile: 'raio', effect: 'raio' } }),
  torre_veneno: b({ id: 'torre_veneno', name: 'Torre de Veneno', cat: 'defesa', desc: 'Veneno acumulativo que ignora armadura.', icon: 'poison-bottle', cost: { gold: 180, wood: 80, stone: 40 }, hp: 340, armor: 8, w: 2, d: 2, height: 5.5, maxLevel: 10, buildTime: 4, castle: 3, limit: 0, attack: { range: 16, dmg: 12, interval: 1.6, projectile: 'veneno', splash: 3, effect: 'veneno' } }),
  torre_magica: b({ id: 'torre_magica', name: 'Torre Mágica', cat: 'defesa', desc: 'Orbes teleguiados de alto dano. Libera Magos de Batalha.', icon: 'crystal-shine', cost: { gold: 340, stone: 140, crystals: 3 }, hp: 460, armor: 14, w: 2, d: 2, height: 7.5, maxLevel: 10, buildTime: 6, castle: 4, limit: 0, attack: { range: 21, dmg: 80, interval: 2, projectile: 'arcano', splash: 2, effect: 'arcano' } }),
  muralha: b({ id: 'muralha', name: 'Muralha', cat: 'barreira', desc: 'Bloqueia o avanço inimigo. Evolui de paliçada a pedra real.', icon: 'stone-wall', cost: { wood: 12, stone: 4 }, hp: 260, armor: 14, w: 1, d: 1, height: 3, maxLevel: 10, buildTime: 1.2, castle: 1, limit: 0 }),
  portao: b({ id: 'portao', name: 'Portão', cat: 'barreira', desc: 'Aliados passam, inimigos precisam derrubar.', icon: 'gate', cost: { gold: 30, wood: 60, stone: 20 }, hp: 620, armor: 18, w: 4, d: 1, height: 4, maxLevel: 10, buildTime: 3, castle: 1, limit: 0, gate: true }),
  espinhos: b({ id: 'espinhos', name: 'Espinhos', cat: 'barreira', desc: 'Fere e retarda quem pisa. Desgasta com o uso.', icon: 'spikes', cost: { gold: 20, wood: 25 }, hp: 160, armor: 0, w: 2, d: 2, height: 0.7, maxLevel: 10, buildTime: 1.5, castle: 1, limit: 0, walkable: true }),
  barricada: b({ id: 'barricada', name: 'Barricada', cat: 'barreira', desc: 'Obstáculo barato que devolve parte do dano corpo a corpo.', icon: 'barricade', cost: { wood: 28 }, hp: 240, armor: 6, w: 2, d: 1, height: 1.6, maxLevel: 10, buildTime: 1.2, castle: 1, limit: 0 }),
  braseiro: b({ id: 'braseiro', name: 'Braseiro', cat: 'defesa', desc: 'Luz na escuridão: torres por perto mantêm o alcance à noite e as criaturas noturnas ficam lentas.', icon: 'campfire', cost: { gold: 35, wood: 45, stone: 20 }, hp: 260, armor: 10, w: 1, d: 1, height: 2.6, maxLevel: 5, buildTime: 2, castle: 1, limit: 0 }),
  quartel: b({ id: 'quartel', name: 'Quartel', cat: 'militar', desc: 'Libera tropas melhores e aumenta o limite do exército em 3 por nível.', icon: 'barracks', cost: { gold: 120, wood: 100 }, hp: 600, armor: 10, w: 3, d: 3, height: 5, maxLevel: 15, buildTime: 5, castle: 1, limit: 2 }),
  hospital: b({ id: 'hospital', name: 'Hospital', cat: 'militar', desc: 'Cura continuamente o herói e as tropas próximas.', icon: 'health-increase', cost: { gold: 150, wood: 90, stone: 30 }, hp: 460, armor: 8, w: 3, d: 3, height: 4.5, maxLevel: 6, buildTime: 5, castle: 2, limit: 2 }),
  ferreiro: b({ id: 'ferreiro', name: 'Ferreiro', cat: 'militar', desc: 'Permite aprimorar equipamentos. +6% de dano e +2 de armadura ao exército por nível.', icon: 'anvil', cost: { gold: 160, wood: 80, stone: 60 }, hp: 480, armor: 10, w: 3, d: 2, height: 4, maxLevel: 6, buildTime: 5, castle: 2, limit: 1 }),
  estabulo: b({ id: 'estabulo', name: 'Estábulo', cat: 'militar', desc: 'Libera cavalaria. +4% de velocidade ao herói e às tropas por nível.', icon: 'stable', cost: { gold: 260, wood: 180, stone: 40 }, hp: 520, armor: 8, w: 3, d: 3, height: 4.5, maxLevel: 5, buildTime: 6, castle: 3, limit: 1 }),
  mina: b({ id: 'mina', name: 'Mina de Ouro', cat: 'economia', desc: 'Produz ouro e pedra. Rende o dobro ao lado de um veio.', icon: 'gold-mine', cost: { gold: 100, wood: 80 }, hp: 320, armor: 8, w: 2, d: 2, height: 3.5, maxLevel: 8, buildTime: 4, castle: 1, limit: 4 }),
  fazenda: b({ id: 'fazenda', name: 'Fazenda', cat: 'economia', desc: 'Produz madeira e alimento: +2 no limite do exército por nível.', icon: 'wheat', cost: { gold: 80, wood: 60 }, hp: 260, armor: 4, w: 3, d: 3, height: 4, maxLevel: 10, buildTime: 4, castle: 1, limit: 3 }),
  mercado: b({ id: 'mercado', name: 'Mercado', cat: 'economia', desc: 'Troca de recursos e venda de itens. +8% de ouro recebido por nível.', icon: 'shop', cost: { gold: 200, wood: 120, stone: 40 }, hp: 380, armor: 6, w: 3, d: 3, height: 4, maxLevel: 5, buildTime: 5, castle: 3, limit: 1 }),
  templo: b({ id: 'templo', name: 'Templo', cat: 'militar', desc: 'Libera Curandeiros, acelera mana e o renascimento do herói.', icon: 'greek-temple', cost: { gold: 260, stone: 160, crystals: 1 }, hp: 520, armor: 12, w: 3, d: 3, height: 6, maxLevel: 5, buildTime: 6, castle: 3, limit: 1 }),
  torre_draconica: b({ id: 'torre_draconica', name: 'Torre Dracônica', cat: 'defesa', desc: 'O coração de Ignarys cospe fogo sobre uma área enorme e deixa o chão em brasa.', icon: 'dragon-spiral', cost: { gold: 2600, wood: 400, stone: 1400, crystals: 16 }, mat: 'coracao', hp: 1400, armor: 24, w: 3, d: 3, height: 9, maxLevel: 10, buildTime: 12, castle: 5, limit: 1, attack: { range: 27, dmg: 190, interval: 2.6, projectile: 'fogo', splash: 5, effect: 'fogo' } }),
  academia: b({ id: 'academia', name: 'Academia Militar', cat: 'militar', desc: 'Tropas ganham 15% a mais de experiência por nível, e os novos recrutas chegam mais treinados.', icon: 'sword-brandish', cost: { gold: 320, wood: 200, stone: 80 }, hp: 520, armor: 10, w: 3, d: 3, height: 4.5, maxLevel: 5, buildTime: 6, castle: 3, limit: 1 }),
  quartel_elite: b({ id: 'quartel_elite', name: 'Quartel de Elite', cat: 'militar', desc: 'Recrutas já chegam como Soldados e, no nível 4, como Veteranos. +2 no limite do exército por nível.', icon: 'laurels', cost: { gold: 1500, wood: 700, stone: 700, crystals: 6 }, hp: 900, armor: 16, w: 3, d: 3, height: 5.5, maxLevel: 8, buildTime: 9, castle: 6, limit: 1 }),
  posto: b({ id: 'posto', name: 'Posto Avançado', cat: 'militar', desc: 'Pode ser erguido fora do domínio e abre espaço para construir ao redor. Ilumina e cura quem descansa ali.', icon: 'hill-fort', cost: { gold: 380, wood: 320, stone: 160, crystals: 1 }, hp: 900, armor: 14, w: 2, d: 2, height: 6, maxLevel: 5, buildTime: 7, castle: 3, limit: 3 }),
  oficina: b({ id: 'oficina', name: 'Oficina', cat: 'militar', desc: 'Por nível: construtores 15% mais rápidos, torres disparam 3% mais depressa e espinhos gastam menos.', icon: 'gears', cost: { gold: 300, wood: 240, stone: 90 }, hp: 480, armor: 10, w: 3, d: 2, height: 4, maxLevel: 5, buildTime: 6, castle: 3, limit: 1 }),
  observatorio: b({ id: 'observatorio', name: 'Observatório', cat: 'militar', desc: 'Torres enxergam 3% mais longe por nível e os lugares escondidos aparecem no mapa.', icon: 'telescope', cost: { gold: 420, wood: 160, stone: 260, crystals: 2 }, hp: 460, armor: 10, w: 2, d: 2, height: 7, maxLevel: 5, buildTime: 7, castle: 4, limit: 1 }),
  biblioteca: b({ id: 'biblioteca', name: 'Biblioteca', cat: 'militar', desc: 'Herói ganha 6% de experiência e 3% de poder das habilidades por nível. No nível 3, uma troca de cartas a mais.', icon: 'bookshelf', cost: { gold: 420, wood: 300, stone: 140, crystals: 2 }, hp: 460, armor: 8, w: 3, d: 2, height: 5, maxLevel: 5, buildTime: 7, castle: 4, limit: 1 }),
  altar_runas: b({ id: 'altar_runas', name: 'Altar de Runas', cat: 'economia', desc: 'Rende pó rúnico a cada wave vencida e, de tempos em tempos, grava uma runa pronta.', icon: 'rune-stone', cost: { gold: 900, stone: 700, crystals: 6 }, hp: 520, armor: 14, w: 2, d: 2, height: 4, maxLevel: 5, buildTime: 8, castle: 5, limit: 1 }),
  monumento: b({ id: 'monumento', name: 'Monumento', cat: 'economia', desc: 'A moral do exército nunca cai abaixo de 30, mais 5 por nível, e a partida rende 3% a mais de legado por nível.', icon: 'obelisk', cost: { gold: 1200, wood: 200, stone: 1200, crystals: 5 }, hp: 900, armor: 18, w: 2, d: 2, height: 7, maxLevel: 5, buildTime: 8, castle: 5, limit: 1 }),
}
export const BUILDABLE = (Object.keys(BUILDINGS) as BuildingId[]).filter(id => id !== 'castelo')
